/** Fila de fala: ElevenLabs, com a voz do navegador como reserva. */
import { authFetch } from './api';
let shared: AudioContext | undefined;

/** Chame dentro de um toque/clique: celulares só liberam áudio assim. */
export function unlockAudio() {
  try { shared ||= new AudioContext(); void shared.resume(); } catch { /* sem Web Audio */ }
  window.speechSynthesis?.resume();
}

export type SpeakerOptions = {
  natural: boolean; voice?: string; lang: string; rate: number; volume: number;
  onState: (speaking: boolean, text: string) => void; onLevel: (level: number) => void; onFallback: (reason: string) => void;
};

export function createSpeaker(options: SpeakerOptions) {
  let run = 0, pending = 0, natural = options.natural;
  let chain = Promise.resolve();
  let abort = new AbortController();
  let source: AudioBufferSourceNode | null = null;

  async function fetchAudio(text: string, signal: AbortSignal) {
    const r = await authFetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({ text, voice: options.voice || undefined, speed: options.rate }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ElevenLabs indisponível.');
    return shared!.decodeAudioData(await r.arrayBuffer());
  }
  function play(buffer: AudioBuffer, text: string) {
    return new Promise<void>(resolve => {
      const context = shared!, gain = context.createGain(), analyser = context.createAnalyser(), data = new Uint8Array(256);
      analyser.fftSize = 256; gain.gain.value = options.volume;
      const node = context.createBufferSource(); source = node; node.buffer = buffer;
      node.connect(analyser).connect(gain).connect(context.destination);
      const meter = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        options.onLevel(Math.min(1, Math.sqrt(data.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / data.length) * 4));
      }, 50);
      node.onended = () => { clearInterval(meter); resolve(); };
      options.onState(true, text);
      void context.resume();
      node.start();
    });
  }
  function browser(text: string, mine: number) {
    return new Promise<void>(resolve => {
      if (!window.speechSynthesis || mine !== run) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = options.lang; u.rate = options.rate; u.volume = options.volume;
      u.voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === options.lang) || null;
      u.onstart = () => { if (mine === run) options.onState(true, text); };
      u.onboundary = () => options.onLevel(.75);
      u.onend = u.onerror = () => resolve();
      speechSynthesis.speak(u);
    });
  }
  return {
    get busy() { return pending > 0; },
    say(text: string) {
      const mine = run, signal = abort.signal;
      pending++;
      // O download começa já; a reprodução respeita a ordem.
      const audio = natural && shared ? fetchAudio(text, signal).catch((error: Error) => {
        if (mine === run && natural) { natural = false; options.onFallback(error.message); }
        return null;
      }) : Promise.resolve(null);
      chain = chain.then(async () => {
        const buffer = await audio;
        if (mine !== run) return;
        if (buffer) await play(buffer, text); else await browser(text, mine);
        if (mine === run && --pending === 0) options.onState(false, '');
      });
    },
    pause() { void shared?.suspend(); window.speechSynthesis?.pause(); },
    resume() { void shared?.resume(); window.speechSynthesis?.resume(); },
    cancel() {
      run++; pending = 0; chain = Promise.resolve();
      abort.abort(); abort = new AbortController();
      try { source?.stop(); } catch {}
      source = null;
      void shared?.resume();
      window.speechSynthesis?.resume(); window.speechSynthesis?.cancel();
      options.onState(false, '');
    },
  };
}
