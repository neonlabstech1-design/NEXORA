import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { upstream, app, token } from './helpers.mjs';
import { redis } from './redis-rest.mjs';

let mock, db, server;
const settings = limit => db.cmd('SET', 'nexora:v1:settings', JSON.stringify({ defaultModel: 'm', plans: [{ name: 'Teste', dailyLimit: limit }], prices: {} }));
const restart = async (env = {}) => { await server?.stop(); server = await app(mock, { ...db.env, ...env }); };
const reset = async (limit = 100) => { await db.cmd('FLUSHALL'); await settings(limit); mock.state.tts = mock.state.stt = 0; mock.state.chat.length = 0; mock.state.delay = 0; };
const paid = () => mock.state.tts + mock.state.stt + mock.state.chat.length;

before(async () => { mock = await upstream(); db = await redis(); await restart(); });
after(async () => { await server.stop(); db.close(); mock.close(); });

test('sem autenticação: 401 e nenhuma chamada paga', async () => {
  await reset();
  for (const r of [await server.voice(), await server.chat(), await server.stt(), await server.call('/api/voice', { method: 'GET' })]) assert.equal(r.status, 401);
  assert.equal(paid(), 0);
});
test('token inválido, forjado, de outro projeto ou expirado: 401', async () => {
  await reset();
  for (const raw of ['abc', 'a.b.c', await token('u', { forged: true }), await token('u', { project: 'outro' }), await token('u', { expired: true })])
    for (const r of [await server.voice(null, { raw }), await server.chat(null, {}, { raw }), await server.stt(null, { raw })]) assert.equal(r.status, 401);
  assert.equal(paid(), 0);
});
test('cookies inventados não dão acesso nem cota nova', async () => {
  await reset(2);
  for (let i = 0; i < 10; i++) assert.equal((await server.voice(null, { headers: { Cookie: 'nexora-client=falso' + i } })).status, 401);
  const got = [];
  for (let i = 0; i < 5; i++) got.push((await server.voice('ana', { headers: { Cookie: 'nexora-client=outro' + i } })).status);
  assert.deepEqual(got, [200, 200, 429, 429, 429]);
  assert.equal((await server.voice('ana', { raw: await token('ana') })).status, 429, 'novo token, mesma cota');
  assert.equal((await server.call('/api/config', { method: 'GET' })).headers.get('set-cookie'), null);
});
test('dois usuários têm cotas separadas; campos de plano vindos do cliente são ignorados', async () => {
  await reset(1);
  const cheat = { plan: 'Ultra', dailyLimit: 9999, credits: 9999, uid: 'bia' };
  assert.equal((await server.chat('ana', cheat)).status, 200);
  assert.equal((await server.chat('ana', cheat)).status, 429);
  assert.equal((await server.chat('bia')).status, 200);
});
test('consumo simultâneo não ultrapassa a cota', async () => {
  await reset(5); await restart({ LIMIT_TTS_PARALLEL: '50', LIMIT_TTS_PER_MINUTE: '100' });
  const got = await Promise.all(Array.from({ length: 30 }, () => server.voice('ana')));
  assert.equal(got.filter(r => r.status === 200).length, 5);
  assert.equal(mock.state.tts, 5);
});
test('limite de pedidos simultâneos, com liberação ao terminar', async () => {
  await reset(); await restart(); mock.state.delay = 500;
  const got = await Promise.all(Array.from({ length: 6 }, () => server.stt('ana')));
  assert.equal(got.filter(r => r.status === 200).length, 2);
  mock.state.delay = 0;
  assert.equal((await server.stt('ana')).status, 200);
  for (let i = 0; i < 4; i++) assert.equal((await server.chat('ana')).status, 200, 'o chat também libera a vaga');
});
test('limite por minuto, por unidades e global', async () => {
  await reset(); await restart({ LIMIT_TTS_PER_MINUTE: '3' });
  while (new Date().getSeconds() > 50) await new Promise(r => setTimeout(r, 500));
  const got = []; for (let i = 0; i < 5; i++) got.push((await server.voice('ana')).status);
  assert.deepEqual(got, [200, 200, 200, 429, 429]);
  await reset(); await restart({ LIMIT_TTS_DAILY_CHARS: '5' });
  assert.equal((await server.voice('ana')).status, 200); assert.equal((await server.voice('ana')).status, 200);
  assert.equal((await server.voice('ana')).status, 429);
  await reset(); await restart({ LIMIT_TTS_GLOBAL_REQUESTS: '2' });
  assert.deepEqual([(await server.voice('a')).status, (await server.voice('b')).status, (await server.voice('c')).status], [200, 200, 429]);
});
test('a cota persiste depois de reiniciar o servidor', async () => {
  await reset(1); await restart();
  assert.equal((await server.chat('ana')).status, 200);
  await restart();
  assert.equal((await server.chat('ana')).status, 429);
});
test('tokens: saída limitada, conversa longa recortada e tamanhos recusados', async () => {
  await reset(); await restart();
  const messages = Array.from({ length: 301 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'm' + i }));
  const r = await server.chat('ana', { messages });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-nexora-omitted'), '181');
  assert.equal(mock.state.chat[0].max_tokens, 2048);
  assert.equal(mock.state.chat[0].messages.at(-1).content, 'm300');
  assert.equal((await server.chat('ana', { messages: [{ role: 'user', content: 'x'.repeat(600_000) }] })).status, 413);
  assert.equal((await server.chat('ana', { messages: [{ role: 'user', content: 'x'.repeat(4_100_000) }] })).status, 413);
  assert.equal((await server.stt('ana', { body: new Uint8Array(3_000_001) })).status, 413);
  assert.equal((await server.voice('ana', { body: JSON.stringify({ text: 'x'.repeat(4001) }) })).status, 400);
  assert.equal(paid(), 1);
});
test('cabeçalhos de segurança', async () => {
  const h = (await server.call('/api/config', { method: 'GET' })).headers;
  assert.match(h.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(h.get('x-content-type-options'), 'nosniff');
});
test('produção sem armazenamento persistente bloqueia, na Vercel também', async () => {
  await reset();
  for (const env of [{ UPSTASH_REDIS_REST_URL: '' }, { UPSTASH_REDIS_REST_URL: '', VERCEL: '1', NEXORA_ALLOW_LOCAL_STORE: '1' }]) {
    await restart(env);
    if (env.VERCEL) continue; // na Vercel as chaves de teste são ignoradas, então o token falso nem passa
    for (const r of [await server.voice('ana'), await server.stt('ana'), await server.chat('ana')]) assert.equal(r.status, 503);
  }
  assert.equal((await server.voice('ana')).status, 401, 'chaves de teste não valem na Vercel');
  assert.equal(paid(), 0);
});
test('excluir conta no servidor: exige login recente e apaga só o próprio registro', async () => {
  await reset(); await restart();
  await db.cmd('HSET', 'nexora:v1:plans', 'ana', 'Teste'); await db.cmd('HSET', 'nexora:v1:plans', 'bia', 'Teste');
  await db.cmd('SADD', 'nexora:v1:clients', 'ana', 'bia');
  const del = o => server.call('/api/account', { method: 'DELETE', ...o });
  assert.equal((await del({})).status, 401);
  assert.equal((await del({ uid: 'ana' })).status, 401, 'login antigo');
  assert.equal((await del({ raw: await token('ana', { authAge: 10 }), body: JSON.stringify({ uid: 'bia' }) })).status, 200);
  assert.deepEqual(await db.cmd('SMEMBERS', 'nexora:v1:clients'), ['bia']);
  assert.equal(await db.cmd('HGET', 'nexora:v1:plans', 'ana'), null);
  assert.equal(await db.cmd('HGET', 'nexora:v1:plans', 'bia'), 'Teste');
});
test('registro de segurança não expõe UID, token nem conteúdo', async () => {
  await reset(0); await restart();
  const raw = await token('usuario-secreto');
  await server.chat(null, { messages: [{ role: 'user', content: 'conteudo-privado' }] }, { raw });
  await server.voice();
  await new Promise(r => setTimeout(r, 300));
  assert.match(server.logs(), /"security":"quota_blocked"/);
  assert.match(server.logs(), /"security":"auth_rejected"/);
  for (const secret of ['usuario-secreto', 'conteudo-privado', raw]) assert.ok(!server.logs().includes(secret));
});
test('páginas institucionais respondem e ficam como minuta sem dados confirmados', async () => {
  for (const path of ['/security', '/privacy', '/terms', '/cookies', '/data-rights', '/contact', '/privacy-center']) {
    const r = await server.call(path, { method: 'GET' });
    assert.equal(r.status, 200, path);
    assert.match(r.text, /Minuta em revisão/, path);
    assert.match(r.text, /noindex/, path);
  }
});
test('banco fora do ar: 503 e nenhuma chamada paga', async () => {
  await reset(); await restart();
  await db.kill();
  for (const r of [await server.voice('ana'), await server.stt('ana'), await server.chat('ana')]) assert.equal(r.status, 503);
  assert.equal(paid(), 0);
});
