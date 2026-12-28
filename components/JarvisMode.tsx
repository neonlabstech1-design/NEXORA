'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, X } from 'lucide-react';
import { NeuralCore, type CoreMode } from './NeuralCore';
import { isEcho, isStopCommand, sentenceEnd, speakable } from '../lib/speech';
import type { Message } from '../lib/types';

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; abort(): void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const labels: Record<CoreMode, string> = { idle: 'Microfone desligado', listening: 'Ouvindo você', thinking: 'Processando', speaking: 'Falando' };

export function JarvisMode({ name, language, rate, volume, reply, generating, onAsk, onStop, onClose }: {
  name: string; language: string; rate: number; volume: number; reply?: Message; generating: boolean;
  onAsk: (text: string) => void; onStop: () => void; onClose: () => void;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [mic, setMic] = useState(true);
  const [heard, setHeard] = useState('');
  const [said, setSaid] = useState('');
  const [error, setError] = useState('');
  const [latency, setLatency] = useState<number | null>(null);
  const level = useRef(0);
  const spoken = useRef('');          // o que está saindo no alto-falante agora
  const pending = useRef(0);
  const run = useRef(0);              // muda a cada interrupção
  const tracking = useRef<{ skip?: string; offset: number; asked: number } | null>(null);
  const interrupted = useRef(false);
  const props = useRef({ reply, generating, onAsk, onStop, onClose });
  props.current = { reply, generating, onAsk, onStop, onClose };
  const lang = language === 'en' ? 'en-US' : 'pt-BR';
  const mode: CoreMode = speaking ? 'speaking' : generating ? 'thinking' : mic ? 'listening' : 'idle';

  function say(text: string) {
    const clean = speakable(text);
    if (!clean || !window.speechSynthesis) return;
    const mine = run.current;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang; u.rate = rate || 1; u.volume = volume ?? 1;
    u.voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === lang) || null;
    pending.current++;
    u.onstart = () => { if (mine === run.current) { spoken.current = (spoken.current + ' ' + clean).slice(-600); setSaid(clean); setSpeaking(true); } };
    u.onboundary = () => { level.current = .75; };
    u.onend = u.onerror = () => {
      if (mine !== run.current) return;
      if (--pending.current <= 0) { pending.current = 0; setSpeaking(false); setTimeout(() => { if (!pending.current) spoken.current = ''; }, 900); }
    };
    speechSynthesis.speak(u);
  }
  function interrupt() {
    run.current++; pending.current = 0; spoken.current = ''; tracking.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    if (props.current.generating) props.current.onStop();
  }
  function ask(text: string) {
    interrupt();
    setError(''); setHeard(text); setSaid('');
    tracking.current = { skip: props.current.reply?.id, offset: 0, asked: performance.now() };
    props.current.onAsk(text);
  }

  // Fala a resposta frase por frase, enquanto ela chega.
  useEffect(() => {
    const t = tracking.current;
    if (!t || !reply || reply.id === t.skip || !reply.content) return;
    if (!t.offset && t.asked) { setLatency((performance.now() - t.asked) / 1000); t.asked = 0; }
    const rest = reply.content.slice(t.offset);
    const end = generating ? sentenceEnd(rest) : rest.length;
    if (end > 0) { t.offset += end; say(rest.slice(0, end)); }
    if (!generating) tracking.current = null;
  }, [reply?.id, reply?.content, generating]);

  // Escuta contínua.
  useEffect(() => {
    if (!mic) return;
    const w = window as SpeechWindow, Constructor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Constructor) { setError('Este navegador não reconhece voz. Use o Chrome ou o Edge.'); setMic(false); return; }
    let active = true, restart: ReturnType<typeof setTimeout>;
    const recognition = new Constructor();
    recognition.lang = lang; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = e => {
      let interim = '', final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (final += e.results[i][0].transcript) : (interim += e.results[i][0].transcript));
      const text = (final || interim).trim();
      if (!text) return;
      const busy = pending.current > 0 || !!spoken.current;
      if (busy && isEcho(text, spoken.current)) return;
      level.current = 1;
      // A pessoa começou a falar: a Nexora se cala na hora.
      if (pending.current > 0 || props.current.generating) { interrupt(); interrupted.current = true; }
      setHeard(text);
      if (!final) return;
      if (isStopCommand(text)) { interrupt(); setSaid('Certo, estou ouvindo.'); }
      else if (!(interrupted.current && text.length < 2)) ask(text);
      interrupted.current = false;
    };
    recognition.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      setError(e.error === 'not-allowed' ? 'Permita o uso do microfone no navegador.' : e.error === 'network' ? 'O reconhecimento de voz precisa de internet.' : 'Não consegui usar o microfone.');
      active = false; setMic(false);
    };
    recognition.onend = () => { if (active) restart = setTimeout(() => { try { recognition.start(); } catch {} }, 250); };
    try { recognition.start(); } catch { setError('Não consegui iniciar o microfone.'); }
    return () => { active = false; clearTimeout(restart); recognition.abort(); };
  }, [mic, lang]);

  // Volume do microfone para animar a rede. No Android isso disputa o microfone com o reconhecimento.
  useEffect(() => {
    if (!mic || /android/i.test(navigator.userAgent) || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | undefined, context: AudioContext | undefined, frame = 0, cancelled = false;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(s => {
      if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; context = new AudioContext();
      const analyser = context.createAnalyser(); analyser.fftSize = 512;
      context.createMediaStreamSource(s).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const read = () => {
        analyser.getByteTimeDomainData(data);
        const rms = Math.sqrt(data.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / data.length);
        if (!pending.current) level.current = Math.max(level.current, Math.min(1, rms * 5));
        frame = requestAnimationFrame(read);
      };
      read();
    }).catch(() => {});
    return () => { cancelled = true; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()); void context?.close(); };
  }, [mic]);

  useEffect(() => {
    const decay = setInterval(() => { level.current *= .82; }, 60);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') props.current.onClose(); };
    window.addEventListener('keydown', key);
    say(name ? 'Olá, ' + name + '. Pode falar.' : 'Olá. Pode falar.');
    return () => { clearInterval(decay); window.removeEventListener('keydown', key); run.current++; pending.current = 0; window.speechSynthesis?.cancel(); };
  }, []);

  return <div className={'jarvis ' + mode} role="dialog" aria-modal="true" aria-label="Modo de voz da Nexora">
    <header>
      <span className="jarvis-title">NEXORA<small>modo de voz</small></span>
      <dl className="jarvis-hud">
        <div><dt>Estado</dt><dd>{labels[mode]}</dd></div>
        <div><dt>Modelo</dt><dd>{reply?.modelUsed?.split('/').pop() || 'automático'}</dd></div>
        <div><dt>Resposta</dt><dd>{latency === null ? '—' : latency.toFixed(1).replace('.', ',') + ' s'}</dd></div>
      </dl>
      <button className="jarvis-button" aria-label="Sair do modo de voz" title="Sair (Esc)" onClick={onClose}><X size={20}/></button>
    </header>
    <button className="jarvis-core" aria-label="Interromper a fala" onClick={interrupt}><NeuralCore mode={mode} level={level}/></button>
    <div className="jarvis-text" aria-live="polite">
      <p className="jarvis-state">{labels[mode]}</p>
      {heard && <p className="jarvis-heard">“{heard}”</p>}
      {said && <p className="jarvis-said">{said}</p>}
      {error ? <p className="jarvis-error" role="alert">{error}</p> : !heard && <p className="jarvis-hint">Fale naturalmente. Se eu estiver falando, é só falar por cima ou tocar na rede.</p>}
    </div>
    <footer>
      <button className="jarvis-button big" aria-pressed={mic} title={mic ? 'Desligar microfone' : 'Ligar microfone'} aria-label={mic ? 'Desligar microfone' : 'Ligar microfone'} onClick={() => { setError(''); setMic(v => !v); }}>{mic ? <Mic size={22}/> : <MicOff size={22}/>}</button>
      {(speaking || generating) && <button className="jarvis-button big" title="Interromper" aria-label="Interromper" onClick={interrupt}><Square size={18} fill="currentColor"/></button>}
      <small>O reconhecimento de voz é feito pelo serviço do seu navegador.</small>
    </footer>
  </div>;
}
