/** Redis real (redis-server) atrás de uma ponte no formato REST do Upstash. */
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';

function parse(buf, at = 0) {
  const end = buf.indexOf('\r\n', at); if (end < 0) return null;
  const type = String.fromCharCode(buf[at]), line = buf.toString('utf8', at + 1, end), next = end + 2;
  if (type === '+') return [line, next];
  if (type === '-') return [{ error: line }, next];
  if (type === ':') return [Number(line), next];
  if (type === '$') { const n = Number(line); if (n < 0) return [null, next]; if (buf.length < next + n + 2) return null; return [buf.toString('utf8', next, next + n), next + n + 2]; }
  const items = []; let p = next;
  for (let i = 0; i < Number(line); i++) { const r = parse(buf, p); if (!r) return null; items.push(r[0]); p = r[1]; }
  return [items, p];
}
export function command(port, args) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1'); let buf = Buffer.alloc(0);
    socket.on('error', reject);
    socket.on('data', d => { buf = Buffer.concat([buf, d]); const r = parse(buf); if (r) { socket.end(); resolve(r[0]); } });
    socket.write('*' + args.length + '\r\n' + args.map(a => '$' + Buffer.byteLength(String(a)) + '\r\n' + a + '\r\n').join(''));
  });
}
export async function redis(port = 6399) {
  const child = spawn('redis-server', ['--port', String(port), '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
  for (let i = 0; ; i++) { try { await command(port, ['PING']); break; } catch (e) { if (i > 50) throw e; await new Promise(r => setTimeout(r, 100)); } }
  const server = http.createServer(async (req, res) => {
    const c = []; for await (const x of req) c.push(x);
    if (req.headers.authorization !== 'Bearer segredo') return res.writeHead(401).end('{"error":"auth"}');
    try {
      const result = await command(port, JSON.parse(Buffer.concat(c)));
      res.end(JSON.stringify(result?.error ? { error: result.error } : { result }));
    } catch { res.writeHead(500).end('{"error":"down"}'); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return {
    env: { UPSTASH_REDIS_REST_URL: 'http://127.0.0.1:' + server.address().port, UPSTASH_REDIS_REST_TOKEN: 'segredo' },
    cmd: (...args) => command(port, args),
    kill: () => new Promise(r => { child.once('exit', r); child.kill(); }),
    close: () => { server.closeAllConnections(); server.close(); child.kill(); },
  };
}
