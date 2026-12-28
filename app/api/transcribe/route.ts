import { NextRequest } from 'next/server';
import { reserveVoice } from '../../../lib/platform-store.mjs';
export const runtime = 'nodejs';
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const key = () => process.env.ELEVENLABS_API_KEY?.trim();
const base = () => (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');

export async function GET() {
  return Response.json({ configured: !!key() });
}
export async function POST(request: NextRequest) {
  if (!key()) return Response.json({ error: 'A transcrição aguarda configuração do proprietário.' }, { status: 503 });
  const client = request.cookies.get('nexora-client')?.value;
  if (!client) return Response.json({ error: 'Recarregue a página para iniciar uma sessão.' }, { status: 400 });
  try {
    const type = request.headers.get('content-type') || '';
    if (!/^audio\/(webm|mp4|ogg|wav)/.test(type)) return Response.json({ error: 'Formato de áudio não aceito.' }, { status: 400 });
    if (Number(request.headers.get('content-length')) > 3_000_000) return Response.json({ error: 'Áudio longo demais.' }, { status: 413 });
    const audio = await request.arrayBuffer();
    if (!audio.byteLength || audio.byteLength > 3_000_000) return Response.json({ error: 'Áudio inválido ou longo demais.' }, { status: 413 });
    if (!await reserveVoice('stt-' + client)) return Response.json({ error: 'Limite diário de voz atingido.' }, { status: 429 });
    const form = new FormData();
    form.set('model_id', 'scribe_v2');
    form.set('language_code', request.nextUrl.searchParams.get('lang') === 'en' ? 'eng' : 'por');
    form.set('tag_audio_events', 'false');
    form.set('file', new Blob([audio], { type }), 'fala.' + type.slice(6).split(';')[0]);
    const r = await fetch(base() + '/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key()! }, body: form, signal: request.signal, cache: 'no-store' });
    if (!r.ok) {
      console.warn(JSON.stringify({ event: 'stt_upstream_failed', status: r.status }));
      return Response.json({ error: 'A transcrição do ElevenLabs está indisponível ou sem créditos.' }, { status: 503 });
    }
    const data = await r.json();
    return Response.json({ text: typeof data.text === 'string' ? data.text.trim() : '' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'A transcrição está indisponível. Tente novamente.' }, { status: 503 });
  }
}
