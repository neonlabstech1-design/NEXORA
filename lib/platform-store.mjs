import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { limits } from './limits.mjs';

/** @typedef {{name:string, dailyLimit:number}} Plan */
/** @typedef {{input:number, output:number}} Price */
/** @typedef {{defaultModel:string, plans:Plan[], prices:Record<string, Price>}} PlatformSettings */
const prefix = 'nexora:v1:';
const initial = () => ({
  settings: { defaultModel: '', plans: [{ name: 'Padrão', dailyLimit: 100 }], prices: {} },
  assignments: {}, daily: {}, totals: { messages: 0, requests: 0, input: 0, output: 0, cost: 0, unpriced: 0 }, models: {},
});
const localPath = () => join(process.env.NEXORA_DATA_DIR || join(process.cwd(), '.nexora-data'), 'platform.json');
function readLocal() {
  return existsSync(localPath()) ? JSON.parse(readFileSync(localPath(), 'utf8')) : initial();
}
function writeLocal(data) {
  mkdirSync(dirname(localPath()), { recursive: true });
  writeFileSync(localPath(), JSON.stringify(data, null, 2));
}
function remote() { return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN); }
// Em produção só vale armazenamento persistente. NEXORA_ALLOW_LOCAL_STORE=1 serve a servidor próprio, nunca à Vercel.
export function storageMode() {
  if (remote()) return 'redis';
  if (process.env.VERCEL || (process.env.NODE_ENV === 'production' && process.env.NEXORA_ALLOW_LOCAL_STORE !== '1')) return 'unconfigured';
  return 'local';
}
async function redis(command) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL, {
    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), cache: 'no-store', signal: AbortSignal.timeout(5000),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error('Storage unavailable');
  return result.result;
}
function ensureStorage() { if (storageMode() === 'unconfigured') throw new Error('Storage not configured'); }
/** @returns {Promise<PlatformSettings>} */
export async function getSettings() {
  ensureStorage();
  if (!remote()) return readLocal().settings;
  const value = await redis(['GET', prefix + 'settings']);
  return value ? JSON.parse(value) : initial().settings;
}
/** @param {PlatformSettings} settings */
export async function saveSettings(settings) {
  ensureStorage();
  if (remote()) { await redis(['SET', prefix + 'settings', JSON.stringify(settings)]); return; }
  const data = readLocal(); data.settings = settings; writeLocal(data);
}
export async function assignPlan(client, plan) {
  ensureStorage();
  if (remote()) { await redis(['HSET', prefix + 'plans', client, plan]); return; }
  const data = readLocal(); data.assignments[client] = plan; writeLocal(data);
}
/**
 * Confere e desconta todas as cotas de uma vez. Lança erro se não houver armazenamento (nada é liberado).
 * @param {'chat'|'tts'|'stt'} kind @param {string} uid UID verificado no servidor @param {number} units
 * @returns {Promise<{ok:true, release:() => Promise<void>} | {ok:false, reason:'daily'|'rate'|'parallel'|'global'}>}
 */
export async function reserve(kind, uid, units) {
  ensureStorage();
  const l = limits(kind), id = randomUUID(), now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10), minute = Math.floor(now / 60000);
  const base = prefix + 'q:' + kind + ':';
  // O chat mantém a chave diária anterior; voz e transcrição contam separadas.
  const userDay = base + 'day:' + day + ':' + uid;
  const keys = [prefix + 'settings', prefix + 'plans', userDay, base + 'units:' + day + ':' + uid, base + 'min:' + minute + ':' + uid,
    base + 'run:' + uid, base + 'all:' + day, base + 'allunits:' + day, prefix + 'totals', prefix + 'clients'];
  let code;
  if (remote()) {
    const script = `
      local settings = cjson.decode(redis.call('GET', KEYS[1]) or ARGV[10])
      local plan = redis.call('HGET', KEYS[2], ARGV[1]) or settings.plans[1].name
      local daily = settings.plans[1].dailyLimit
      for _, p in ipairs(settings.plans) do if p.name == plan then daily = p.dailyLimit end end
      local function n(k) return tonumber(redis.call('GET', k) or '0') end
      local units = tonumber(ARGV[2])
      local now = tonumber(ARGV[3])
      redis.call('ZREMRANGEBYSCORE', KEYS[6], '-inf', now)
      if n(KEYS[3]) >= daily or n(KEYS[4]) + units > tonumber(ARGV[4]) then return 'daily' end
      if n(KEYS[5]) >= tonumber(ARGV[5]) then return 'rate' end
      if redis.call('ZCARD', KEYS[6]) >= tonumber(ARGV[6]) then return 'parallel' end
      if n(KEYS[7]) >= tonumber(ARGV[7]) or n(KEYS[8]) + units > tonumber(ARGV[8]) then return 'global' end
      redis.call('INCR', KEYS[3]); redis.call('INCRBY', KEYS[4], units); redis.call('INCR', KEYS[5])
      redis.call('INCR', KEYS[7]); redis.call('INCRBY', KEYS[8], units)
      for _, i in ipairs({3, 4, 7, 8}) do redis.call('EXPIRE', KEYS[i], 172800) end
      redis.call('EXPIRE', KEYS[5], 120)
      redis.call('ZADD', KEYS[6], now + 90000, ARGV[9]); redis.call('PEXPIRE', KEYS[6], 90000)
      if ARGV[11] == 'chat' then
        redis.call('HINCRBY', KEYS[9], 'requests', 1); redis.call('HINCRBY', KEYS[9], 'messages', 1)
      end
      redis.call('SADD', KEYS[10], ARGV[1])
      return 'ok'`;
    code = await redis(['EVAL', script, String(keys.length), ...keys, uid, String(units), String(now), String(l.userUnits),
      String(l.perMinute), String(l.parallel), String(l.globalRequests), String(l.globalUnits), id, JSON.stringify(initial().settings), kind]);
  } else {
    // Modo local: um processo só, sem await entre ler e gravar.
    const data = readLocal(), q = data.quota ||= {};
    const plan = data.settings.plans.find(p => p.name === data.assignments[uid]) || data.settings.plans[0];
    const [, , dayKey, unitKey, minuteKey, runKey, allKey, allUnitKey] = keys;
    const n = k => q[k] || 0;
    const running = (q[runKey] || []).filter(x => x.until > now);
    code = n(dayKey) >= plan.dailyLimit || n(unitKey) + units > l.userUnits ? 'daily'
      : n(minuteKey) >= l.perMinute ? 'rate' : running.length >= l.parallel ? 'parallel'
      : n(allKey) >= l.globalRequests || n(allUnitKey) + units > l.globalUnits ? 'global' : 'ok';
    if (code === 'ok') {
      for (const k of [dayKey, minuteKey, allKey]) q[k] = n(k) + 1;
      for (const k of [unitKey, allUnitKey]) q[k] = n(k) + units;
      q[runKey] = [...running, { id, until: now + 90000 }];
      data.daily[day + ':' + uid] ||= 0;
      if (kind === 'chat') { data.daily[day + ':' + uid]++; data.totals.requests++; data.totals.messages++; }
      writeLocal(data);
    }
  }
  if (code !== 'ok') return { ok: false, reason: code };
  return { ok: true, release: async () => {
    try {
      if (remote()) { await redis(['ZREM', keys[5], id]); return; }
      const data = readLocal(), q = data.quota || {};
      q[keys[5]] = (q[keys[5]] || []).filter(x => x.id !== id); writeLocal(data);
    } catch { /* a vaga expira sozinha em 90 s */ }
  } };
}
/** @param {string} model @param {{input:number,output:number}|null} usage @param {Price|undefined} price @param {boolean} completed @param {number|undefined} [reportedCost] */
export async function recordUsage(model, usage, price, completed, reportedCost = undefined) {
  ensureStorage();
  const cost = reportedCost ?? (usage && price ? (usage.input * price.input + usage.output * price.output) / 1000000 : 0);
  const unknown = reportedCost === undefined && (!usage || !price) ? 1 : 0;
  const values = { input: usage?.input || 0, output: usage?.output || 0, cost, unpriced: unknown, messages: completed ? 1 : 0 };
  if (remote()) {
    const script = `for i=1,#ARGV,2 do
      redis.call('HINCRBYFLOAT', KEYS[1], ARGV[i], ARGV[i+1])
      redis.call('HINCRBYFLOAT', KEYS[2], ARGV[i], ARGV[i+1])
    end return 1`;
    const args = Object.entries(values).flatMap(([k,v]) => [k, String(v)]);
    await redis(['EVAL', script, '2', prefix+'totals', prefix+'model:'+model, ...args]);
    await redis(['SADD', prefix+'models', model]); return;
  }
  const data = readLocal();
  const empty = () => ({ input: 0, output: 0, cost: 0, unpriced: 0, messages: 0 });
  const bucket = data.models[model] || (data.models[model] = empty());
  for (const [key, value] of Object.entries(values)) { data.totals[key] += value; bucket[key] += value; }
  writeLocal(data);
}
export async function getDashboard() {
  ensureStorage();
  if (!remote()) {
    const data = readLocal();
    return { settings: data.settings, totals: data.totals, models: data.models, assignments: data.assignments, clients: [...new Set([...Object.keys(data.assignments), ...Object.keys(data.daily).map(k => k.slice(11))])] };
  }
  const [settings, totals, names, clients, assignments] = await Promise.all([
    getSettings(), redis(['HGETALL', prefix+'totals']), redis(['SMEMBERS', prefix+'models']),
    redis(['SMEMBERS', prefix+'clients']), redis(['HGETALL', prefix+'plans']),
  ]);
  const pairs = list => Object.fromEntries(Array.from({ length: (list || []).length / 2 }, (_, i) => [list[i*2], list[i*2+1]]));
  const numeric = list => Object.fromEntries(Object.entries(pairs(list)).map(([k,v]) => [k, Number(v)]));
  const models = {};
  for (const name of names || []) models[name] = numeric(await redis(['HGETALL', prefix+'model:'+name]));
  return { settings, totals: numeric(totals), models, clients: clients || [], assignments: pairs(assignments) };
}

/** Contadores de cota não são apagados aqui: expiram sozinhos em cerca de 48 horas. */
export async function forgetUser(uid) {
  ensureStorage();
  if (remote()) { await redis(['HDEL', prefix + 'plans', uid]); await redis(['SREM', prefix + 'clients', uid]); return; }
  const data = readLocal();
  delete data.assignments[uid];
  for (const key of Object.keys(data.daily)) if (key.slice(11) === uid) delete data.daily[key];
  writeLocal(data);
}
