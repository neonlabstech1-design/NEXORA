/** Microfone para celulares: grava cada fala e transcreve no servidor. */
import { authFetch, signedIn } from './api';
export const isAndroid = () => /android/i.test(navigator.userAgent);

export async function canRecord() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return false;
  if (!await signedIn()) return false;
  try { return !!(await (await fetch('/api/transcribe', { cache: 'no-store' })).json()).configured; } catch { return false; }
}

export function microphoneError(error: unknown) {
  const name = (error as { name?: string })?.name || String(error);
  if (name === 'NotAllowedError' || name === 'not-allowed') return 'Microfone bloqueado. Toque no cadeado ao lado do endereço, abra Permissões e libere o microfone.';
  if (name === 'NotFoundError' || name === 'audio-capture') return 'Nenhum microfone disponível. Feche outros apps que estejam usando o microfone.';
  if (name === 'NotReadableError') return 'Outro app está usando o microfone. Feche-o e tente de novo.';
  if (name === 'service-not-allowed') return 'O reconhecimento de voz do Google está desativado neste celular.';
  if (name === 'network') return 'O reconhecimento de voz precisa de internet.';
  return 'Não consegui usar o microfone (' + name + ').';
}

/** Pede a permissão antes: no Android o reconhecimento às vezes falha sem perguntar. */
export async function askMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop());
}

export async function transcribe(audio: Blob, language: string) {
  const r = await authFetch('/api/transcribe?lang=' + language, { method: 'POST', headers: { 'Content-Type': audio.type || 'audio/webm' }, body: audio });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Não foi possível transcrever.');
  return String(data.text || '').replace(/\([^)]*\)/g, '').trim();
}

/** Detecta o começo e o fim de cada fala pelo volume. Retorna a função que desliga tudo. */
export async function recordUtterances(options: {
  speakingNow: () => boolean; onStart: () => void; onUtterance: (audio: Blob) => void; onDiscard: () => void; onLevel: (level: number) => void;
}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext();
  void context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  let recorder: MediaRecorder, chunks: Blob[] = [], startedAt = 0, loud = 0, quiet = 0, talking = false, floor = .01, closed = false, voiced = 0;
  function begin() {
    chunks = []; startedAt = performance.now();
    const mine = chunks;
    recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    recorder.ondataavailable = e => { if (e.data.size) mine.push(e.data); };
    recorder.start(200);
  }
  function end(keep: boolean) {
    const old = recorder, mine = chunks;
    old.onstop = () => { if (keep && !closed) options.onUtterance(new Blob(mine, { type: old.mimeType || type || 'audio/webm' })); };
    old.stop();
  }
  begin();
  const timer = setInterval(() => {
    analyser.getByteTimeDomainData(data);
    const rms = Math.sqrt(data.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / data.length);
    const busy = options.speakingNow();
    // Enquanto a Nexora fala, exige voz mais forte para não ouvir a si mesma.
    const threshold = Math.max(busy ? .07 : .025, floor * (busy ? 4 : 3));
    options.onLevel(Math.min(1, rms * 6));
    const over = rms > threshold;
    loud = over ? loud + 40 : Math.max(0, loud - 40);
    if (!talking) {
      if (!over) floor = floor * .95 + Math.min(rms, .05) * .05;
      if (loud >= (busy ? 280 : 160)) { talking = true; quiet = 0; voiced = loud; options.onStart(); }
      else if (!loud && performance.now() - startedAt > 2500) { end(false); begin(); }
      return;
    }
    if (over) { quiet = 0; voiced += 40; } else quiet += 40;
    if (quiet >= 1000 || performance.now() - startedAt > 30000) {
      const keep = voiced >= 320;
      talking = false; loud = 0;
      end(keep); begin();
      if (!keep) options.onDiscard();
    }
  }, 40);
  return () => {
    if (closed) return;
    closed = true; clearInterval(timer);
    if (recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach(t => t.stop());
    void context.close();
  };
}
