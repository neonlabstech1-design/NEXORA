import { NextRequest } from 'next/server';
import { requireUser } from '../../../lib/server/auth';
import { takeQuota } from '../../../lib/server/quota';
import { readLimited } from '../../../lib/server/body';
export const runtime = 'nodejs';
export const maxDuration = 60;

function config() {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  const ids = [...new Set([process.env.ELEVENLABS_VOICE_ID || '', ...(process.env.ELEVENLABS_VOICE_IDS || '').split(',')]
    .map(s => s.trim()).filter(s => /^[A-Za-z0-9_-]{5,80}$/.test(s)))];
  const base = (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
  return { key, ids, base };
}
export async function GET(request: NextRequest) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { key, ids, base } = config();
  if (!key || !ids.length) return Response.json({ configured: false, voices: [], defaultVoice: '' });
  try {
    const voices = await Promise.all(ids.map(async id => {
      const r = await fetch(base + '/v1/voices/' + encodeURIComponent(id), {
        headers: { 'xi-api-key': key }, cache: 'no-store', signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) throw new Error();
      const v = await r.json();
      return { id, name: typeof v.name === 'string' ? v.name : id };
    }));
    return Response.json({ configured: true, voices, defaultVoice: ids[0] });
  } catch {
    return Response.json({ configured: true, voices: [], defaultVoice: '', unavailable: true });
  }
}
export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { key, ids, base } = config();
  if (!key || !ids.length) return Response.json({ error: 'A voz ElevenLabs aguarda configuração do proprietário.' }, { status: 503 });
  try {
    const raw = await readLimited(request, 20_000);
    if (!raw) return Response.json({ error: 'Pedido grande demais.' }, { status: 413 });
    const body = JSON.parse(new TextDecoder().decode(raw));
    if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000)
      return Response.json({ error: 'O trecho deve ter até 4.000 caracteres.' }, { status: 400 });
    const voice = body.voice || ids[0];
    if (!ids.includes(voice)) return Response.json({ error: 'Voz indisponível.' }, { status: 400 });
    const quota = await takeQuota('tts', user.uid, body.text.length);
    if (quota instanceof Response) return quota;
    const speed = Math.max(.7, Math.min(1.2, Number(body.speed) || 1));
    try {
    const r = await fetch(base + '/v1/text-to-speech/' + encodeURIComponent(voice) + '/stream?output_format=mp3_44100_128', {
      method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: body.text, model_id: 'eleven_multilingual_v2', voice_settings: { speed } }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]), cache: 'no-store',
    });
    if (!r.ok || !r.body) return Response.json({ error: 'A voz ElevenLabs está indisponível ou sem créditos. Tente novamente mais tarde.' }, { status: r.status === 429 ? 429 : 503 });
    // A vaga é liberada quando o ElevenLabs termina de enviar o áudio.
    const audio = await r.arrayBuffer();
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
    } finally { await quota.release(); }
  } catch {
    return Response.json({ error: 'A voz ElevenLabs está indisponível. Tente novamente.' }, { status: 503 });
  }
}
