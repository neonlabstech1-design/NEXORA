import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** @typedef {{name:string, dailyLimit:number}} Plan */
/** @typedef {{input:number, output:number}} Price */
/** @typedef {{defaultModel:string, plans:Plan[], prices:Record<string, Price>}} PlatformSettings */
const prefix = 'nexora:v1:';
const initial = () => ({
  settings: { defaultModel: '', plans: [{ name: 'Padrão', dailyLimit: 100 }], prices: {} },
  assignments: {}, daily: {}, totals: { messages: 0, requests: 0, input: 0, output: 0, cost: 0, unpriced: 0 }, models: {},
});
const localPath = () => join(process.env.NEXORA_DATA_DIR || join(process.cwd(), '.nexora-data'), 'platform.json');
let temporaryState;
function readLocal() {
  if (process.env.VERCEL) return temporaryState ||= initial();
  return existsSync(localPath()) ? JSON.parse(readFileSync(localPath(), 'utf8')) : initial();
}
function writeLocal(data) {
  if (process.env.VERCEL) { temporaryState = data; return; }
  mkdirSync(dirname(localPath()), { recursive: true });
  writeFileSync(localPath(), JSON.stringify(data, null, 2));
}
function remote() { return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN); }
export function storageMode() { return remote() ? 'redis' : process.env.VERCEL ? 'temporary' : 'local'; }
async function redis(command) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL, {
    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), cache: 'no-store',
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
export async function reserveMessage(client, model) {
  ensureStorage();
  const day = new Date().toISOString().slice(0, 10);
  if (remote()) {
    const script = `
      local settings = cjson.decode(redis.call('GET', KEYS[1]) or ARGV[4])
      local plan = redis.call('HGET', KEYS[2], ARGV[1]) or settings.plans[1].name
      local limit = settings.plans[1].dailyLimit
      for _, p in ipairs(settings.plans) do if p.name == plan then limit = p.dailyLimit end end
      local count = tonumber(redis.call('GET', KEYS[3]) or '0')
      if count >= limit then return 0 end
      redis.call('INCR', KEYS[3]); redis.call('EXPIRE', KEYS[3], 172800)
      redis.call('HINCRBY', KEYS[4], 'requests', 1)
      redis.call('HINCRBY', KEYS[4], 'messages', 1)
      redis.call('SADD', KEYS[5], ARGV[1])
      return 1`;
    return !!(await redis(['EVAL', script, '5', prefix+'settings', prefix+'plans', prefix+'day:'+day+':'+client, prefix+'totals', prefix+'clients', client, model, day, JSON.stringify(initial().settings)]));
  }
  const data = readLocal();
  const plan = data.settings.plans.find(p => p.name === data.assignments[client]) || data.settings.plans[0];
  const bucket = day + ':' + client;
  if ((data.daily[bucket] || 0) >= plan.dailyLimit) return false;
  data.daily[bucket] = (data.daily[bucket] || 0) + 1;
  data.totals.requests++; data.totals.messages++; writeLocal(data); return true;
}
export async function reserveVoice(client) {
  ensureStorage();
  const day = new Date().toISOString().slice(0, 10);
  if (remote()) {
    const script = `
      local settings = cjson.decode(redis.call('GET', KEYS[1]) or ARGV[2])
      local plan = redis.call('HGET', KEYS[2], ARGV[1]) or settings.plans[1].name
      local limit = settings.plans[1].dailyLimit
      for _, p in ipairs(settings.plans) do if p.name == plan then limit = p.dailyLimit end end
      if tonumber(redis.call('GET', KEYS[3]) or '0') >= limit then return 0 end
      redis.call('INCR', KEYS[3]); redis.call('EXPIRE', KEYS[3], 172800); return 1`;
    return !!(await redis(['EVAL', script, '3', prefix+'settings', prefix+'plans', prefix+'voice-day:'+day+':'+client, client, JSON.stringify(initial().settings)]));
  }
  const data = readLocal();
  const plan = data.settings.plans.find(p => p.name === data.assignments[client]) || data.settings.plans[0];
  data.voiceDaily ||= {};
  const bucket = day + ':' + client;
  if ((data.voiceDaily[bucket] || 0) >= plan.dailyLimit) return false;
  data.voiceDaily[bucket] = (data.voiceDaily[bucket] || 0) + 1;
  writeLocal(data); return true;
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
