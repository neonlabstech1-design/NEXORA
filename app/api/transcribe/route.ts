import { NextRequest } from 'next/server';
import { requireUser } from '../../../lib/server/auth';
import { takeQuota } from '../../../lib/server/quota';
import { readLimited } from '../../../lib/server/body';
export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const key = () => process.env.ELEVENLABS_API_KEY?.trim();
const base = () => (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');

export async function GET() {
  return Response.json({ configured: !!key() });
}
export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!key()) return Response.json({ error: 'A transcrição aguarda configuração do proprietário.' }, { status: 503 });
  let release = async () => {};
  try {
    const type = request.headers.get('content-type') || '';
    if (!/^audio\/(webm|mp4|ogg|wav)/.test(type)) return Response.json({ error: 'Formato de áudio não aceito.' }, { status: 400 });
    const audio = await readLimited(request, 3_000_000);
    if (!audio?.byteLength) return Response.json({ error: 'Áudio inválido ou longo demais.' }, { status: 413 });
    const quota = await takeQuota('stt', user.uid, audio.byteLength);
    if (quota instanceof Response) return quota;
    release = quota.release;
    const form = new FormData();
    form.set('model_id', 'scribe_v2');
    form.set('language_code', request.nextUrl.searchParams.get('lang') === 'en' ? 'eng' : 'por');
    form.set('tag_audio_events', 'false');
    form.set('file', new Blob([audio as Uint8Array<ArrayBuffer>], { type }), 'fala.' + type.slice(6).split(';')[0]);
    const r = await fetch(base() + '/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key()! }, body: form, signal: AbortSignal.any([request.signal, AbortSignal.timeout(45000)]), cache: 'no-store' });
    if (!r.ok) {
      console.warn(JSON.stringify({ event: 'stt_upstream_failed', status: r.status }));
      return Response.json({ error: 'A transcrição do ElevenLabs está indisponível ou sem créditos.' }, { status: 503 });
    }
    const data = await r.json();
    return Response.json({ text: typeof data.text === 'string' ? data.text.trim() : '' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'A transcrição está indisponível. Tente novamente.' }, { status: 503 });
  } finally { await release(); }
}
