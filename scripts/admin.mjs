import http from 'node:http';
import { readFileSync } from 'node:fs';
import nextEnv from '@next/env';
import { getDashboard, saveSettings, assignPlan, storageMode } from '../lib/platform-store.mjs';
nextEnv.loadEnvConfig(process.cwd());
const html = readFileSync(new URL('./admin.html', import.meta.url), 'utf8');
async function provider() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return { status: 'pending', models: [] };
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  try {
    const response = await fetch(base + '/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error();
    const data = await response.json();
    const configured = (process.env.OPENAI_MODELS || process.env.OPENAI_MODEL || 'gpt-4o-mini').split(',').map(s => s.trim());
    const models = configured.filter(id => data.data?.some(m => m.id === id));
    return { status: models.length ? 'available' : 'unavailable', models };
  } catch { return { status: 'unavailable', models: [] }; }
}
function json(res, status, data) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); }
http.createServer(async (req, res) => {
  if (req.url === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); return; }
  try {
    if (req.url === '/api/dashboard' && req.method === 'GET') {
      const [data, service] = await Promise.all([getDashboard(), provider()]);
      json(res, 200, { ...data, service, storage: storageMode() }); return;
    }
    if (req.url === '/api/settings' && req.method === 'POST') {
      let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 50000) throw new Error(); }
      const data = JSON.parse(raw);
      if (!Array.isArray(data.plans) || !data.plans.length || data.plans.length > 20 || data.plans.some(p => typeof p.name !== 'string' || !p.name.trim() || !Number.isInteger(p.dailyLimit) || p.dailyLimit < 0)) throw new Error();
      if (new Set(data.plans.map(p => p.name)).size !== data.plans.length) throw new Error();
      const prices = {};
      for (const [model, price] of Object.entries(data.prices || {})) {
        if (!price || !Number.isFinite(price.input) || !Number.isFinite(price.output) || price.input < 0 || price.output < 0) throw new Error();
        prices[model] = { input: price.input, output: price.output };
      }
      await saveSettings({ defaultModel: String(data.defaultModel || ''), plans: data.plans.map(p => ({ name: p.name.trim(), dailyLimit: p.dailyLimit })), prices });
      json(res, 200, { ok: true }); return;
    }
    if (req.url === '/api/assignment' && req.method === 'POST') {
      let raw = ''; for await (const chunk of req) raw += chunk;
      const { client, plan } = JSON.parse(raw); const data = await getDashboard();
      if (!data.clients.includes(client) || !data.settings.plans.some(p => p.name === plan)) throw new Error();
      await assignPlan(client, plan); json(res, 200, { ok: true }); return;
    }
    json(res, 404, { error: 'Página não encontrada.' });
  } catch { json(res, 400, { error: 'Não foi possível concluir. Confira os dados e a conexão de armazenamento.' }); }
}).listen(Number(process.env.ADMIN_PORT || 3001), '127.0.0.1', () => console.log('Painel do proprietário em http://127.0.0.1:' + (process.env.ADMIN_PORT || 3001)));
