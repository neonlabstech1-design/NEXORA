import http from 'node:http';
import { spawn } from 'node:child_process';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

export const PROJECT = 'nexora-teste';
const { privateKey, publicKey } = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };

export function token(uid, { expired = false, project = PROJECT, forged = false, authAge = 7200 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - authAge }).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject(uid).setIssuer('https://securetoken.google.com/' + project).setAudience(project)
    .setIssuedAt(now - 7200).setExpirationTime(expired ? now - 3600 : now + 3600).sign(forged ? other.privateKey : privateKey);
}
const read = async req => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c).toString(); };
const listen = server => new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)));

/** ElevenLabs, provedor de IA e chaves do Google, todos falsos e locais. */
export async function upstream() {
  const state = { tts: 0, stt: 0, chat: [], delay: 0 };
  const server = http.createServer(async (req, res) => {
    const body = await read(req);
    if (req.url === '/jwks') return res.end(JSON.stringify({ keys: [jwk] }));
    if (req.url === '/v1/models') return res.end(JSON.stringify({ data: [{ id: 'm', architecture: { input_modalities: ['text', 'image'] } }] }));
    if (req.url.startsWith('/v1/voices/')) return res.end(JSON.stringify({ name: 'Voz de teste' }));
    await new Promise(r => setTimeout(r, state.delay));
    if (req.url.startsWith('/v1/text-to-speech/')) { state.tts++; return res.end('mp3'); }
    if (req.url === '/v1/speech-to-text') { state.stt++; return res.end(JSON.stringify({ text: 'oi' })); }
    if (req.url === '/v1/chat/completions') {
      state.chat.push(JSON.parse(body));
      return res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":4}}\n\ndata: [DONE]\n\n');
    }
    res.writeHead(404).end();
  });
  const port = await listen(server);
  return { state, url: 'http://127.0.0.1:' + port, close: () => { server.closeAllConnections(); server.close(); } };
}

export async function app(mock, env = {}, port = 3111) {
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, VERCEL: '', FIREBASE_PROJECT_ID: PROJECT, NEXORA_TEST_JWKS_URL: mock.url + '/jwks',
      OPENROUTER_API_KEY: '', OPENAI_API_KEY: 'fake', OPENAI_MODELS: 'm', OPENAI_BASE_URL: mock.url + '/v1',
      ELEVENLABS_API_KEY: 'fake', ELEVENLABS_VOICE_ID: 'voz12345', ELEVENLABS_VOICE_IDS: '', ELEVENLABS_BASE_URL: mock.url,
      UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', NEXORA_ALLOW_LOCAL_STORE: '', ...env },
  });
  let logs = '';
  for (const out of [child.stdout, child.stderr]) out.on('data', d => { logs += d; });
  const url = 'http://127.0.0.1:' + port;
  for (let i = 0; ; i++) {
    try { await fetch(url + '/api/transcribe'); break; }
    catch (e) { if (i > 80) throw e; await new Promise(r => setTimeout(r, 250)); }
  }
  const call = async (path, { uid, raw, headers = {}, method = 'POST', body, type = 'application/json' } = {}) => {
    const auth = raw ?? (uid ? await token(uid) : '');
    const r = await fetch(url + path, { method, body, headers: { 'Content-Type': type, ...(auth ? { Authorization: 'Bearer ' + auth } : {}), ...headers } });
    return { status: r.status, headers: r.headers, text: await r.text() };
  };
  return {
    url, call, logs: () => logs,
    voice: (uid, o = {}) => call('/api/voice', { uid, body: JSON.stringify({ text: 'oi' }), ...o }),
    chat: (uid, extra = {}, o = {}) => call('/api/chat', { uid, body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'Olá' }], ...extra }), ...o }),
    stt: (uid, o = {}) => call('/api/transcribe', { uid, type: 'audio/webm', body: new Uint8Array(1000), ...o }),
    stop: () => new Promise(r => { child.once('exit', r); child.kill(); }),
  };
}
