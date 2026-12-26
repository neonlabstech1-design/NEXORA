import { NextRequest } from 'next/server';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  const url = process.env.NEXORA_TTS_URL?.replace(/\/+$/, '');
  if (!url) return Response.json({ error: 'A voz neural ainda não está configurada pelo proprietário.' }, { status: 503 });
  try {
    const body = await request.json();
    if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000)
      return Response.json({ error: 'O trecho deve ter até 4.000 caracteres.' }, { status: 400 });
    const voices = ['pf_dora', 'pm_alex', 'pm_santa', 'af_heart', 'am_adam'];
    const upstream = await fetch(url + '/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body.text, voice: voices.includes(body.voice) ? body.voice : 'pf_dora', speed: Math.max(.5, Math.min(2, Number(body.speed) || 1)) }),
      signal: request.signal, cache: 'no-store',
    });
    if (!upstream.ok || !upstream.body) throw new Error();
    return new Response(upstream.body, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'A voz neural está indisponível. Tente novamente.' }, { status: 503 });
  }
}
