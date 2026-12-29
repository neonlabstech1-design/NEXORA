import http from 'node:http';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getDashboard, saveSettings } from '../lib/platform-store.mjs';
import './test-chat-provider.mjs';
import { token, upstream, PROJECT } from './helpers.mjs';
const keys = await upstream();
const dir = mkdtempSync(join(tmpdir(), 'nexora-test-'));
process.env.NEXORA_DATA_DIR = dir;
process.env.UPSTASH_REDIS_REST_URL = '';
process.env.UPSTASH_REDIS_REST_TOKEN = '';
process.env.VERCEL = '';
await saveSettings({ defaultModel: 'local-test-model', plans: [{ name: 'Teste', dailyLimit: 1 }], prices: { 'local-test-model': { input: 2, output: 4 } } });

const mock = http.createServer(async (req, res) => {
  if (req.url === '/v1/voices/testvoice123') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ name: 'Voz de teste' })); return;
  }
  if (req.url?.startsWith('/v1/text-to-speech/testvoice123/stream')) {
    let body = '';
    for await (const chunk of req) body += chunk;
    assert.equal(req.headers['xi-api-key'], 'test-key');
    assert.equal(JSON.parse(body).model_id, 'eleven_multilingual_v2');
    res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
    res.end(Buffer.from('test-mp3')); return;
  }
  if (req.url === '/v1/models') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ data: [{ id: 'local-test-model', architecture: { input_modalities: ['text', 'image'] } }] }));
    return;
  }
  if (req.url === '/v1/chat/completions') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    assert.equal(data.model, 'local-test-model');
    assert.equal(data.stream, true);
    assert.equal(data.messages[0].role, 'system');
    assert.ok(data.messages[0].content.includes('Nexora AI'));
    assert.ok(data.messages[0].content.includes('https://neonlabs.vercel.app/'));
    assert.ok(data.messages[0].content.includes('NeonShield'));
    assert.ok(data.messages[0].content.includes('Murillo Henrique'));
    assert.ok(data.messages[0].content.includes('Ketlyn Gabriely'));
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Olá, ' } }] }) + '\n\n');
    res.end('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Nexora!' } }] }) + '\n\ndata: ' + JSON.stringify({ choices: [], usage: { prompt_tokens: 12, completion_tokens: 4 } }) + '\n\ndata: [DONE]\n\n');
    return;
  }
  res.writeHead(404).end();
});
await new Promise(resolve => mock.listen(3102, '127.0.0.1', resolve));
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3101'], {
  env: { ...process.env, VERCEL: '', NEXORA_ALLOW_LOCAL_STORE: '1', FIREBASE_PROJECT_ID: PROJECT, NEXORA_TEST_JWKS_URL: keys.url + '/jwks', OPENROUTER_API_KEY: '', OPENAI_STREAM_USAGE: 'true', OPENAI_API_KEY: 'local-test', OPENAI_MODEL: 'local-test-model', OPENAI_MODELS: 'local-test-model', OPENAI_BASE_URL: 'http://127.0.0.1:3102/v1', ELEVENLABS_API_KEY: 'test-key', ELEVENLABS_VOICE_ID: 'testvoice123', ELEVENLABS_VOICE_IDS: '', ELEVENLABS_BASE_URL: 'http://127.0.0.1:3102' },
  stdio: 'inherit',
});
try {
  let config;
  const auth = async uid => ({ Authorization: 'Bearer ' + await token(uid) });
  const cookie = await auth('usuario-1');
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch('http://127.0.0.1:3101/api/config'); config = await r.json(); break; }
    catch { await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  assert.deepEqual(config.models, ['local-test-model']);
  assert.equal(config.configured, true);
  const response = await fetch('http://127.0.0.1:3101/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...cookie },
    body: JSON.stringify({ model: 'local-test-model', messages: [{ role: 'user', content: 'Olá' }] }),
  });
  assert.equal(response.status, 200);
  const stream = await response.text();
  assert.ok(stream.includes('Olá, '));
  assert.ok(stream.includes('Nexora!'));
  assert.ok(stream.includes('[DONE]'));
  const dashboard = await getDashboard();
  assert.equal(dashboard.totals.input, 12);
  assert.equal(dashboard.totals.output, 4);
  assert.equal(dashboard.totals.messages, 2);
  assert.equal(dashboard.totals.cost, 0.00004);
  const limited = await fetch('http://127.0.0.1:3101/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...cookie },
    body: JSON.stringify({ model: 'local-test-model', messages: [{ role: 'user', content: 'Teste' }] }),
  });
  assert.equal(limited.status, 429);
  const visualCookie = await auth('usuario-2');
  const visual = await fetch('http://127.0.0.1:3101/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...visualCookie },
    body: JSON.stringify({ model: 'nexora/auto', messages: [{ role: 'user', content: 'Descreva a imagem', visuals: ['data:image/jpeg;base64,YWJj'] }] }),
  });
  assert.equal(visual.status, 200);
  assert.equal(visual.headers.get('X-Nexora-Model'), 'local-test-model');
  await visual.text();
  const voices = await (await fetch('http://127.0.0.1:3101/api/voice', { headers: cookie })).json();
  assert.equal(voices.voices[0].name, 'Voz de teste');
  const voice = await fetch('http://127.0.0.1:3101/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json', ...cookie }, body: JSON.stringify({ text: 'Olá', voice: 'testvoice123' }) });
  assert.equal(voice.status, 200);
  assert.equal(voice.headers.get('content-type'), 'audio/mpeg');
  const voiceLimited = await fetch('http://127.0.0.1:3101/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json', ...cookie }, body: JSON.stringify({ text: 'Teste' }) });
  assert.equal(voiceLimited.status, 429);
  keys.close();
  console.log('Configuração e streaming locais verificados.');
} finally {
  app.kill();
  mock.close(); rmSync(dir, { recursive: true, force: true });
}
