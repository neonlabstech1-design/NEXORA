'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Pause, Play } from 'lucide-react';
import { authFetch } from '../lib/api';
import type { Preferences } from '../lib/types';
import { askMicrophone, canRecord, isAndroid, microphoneError, recordUtterances, transcribe } from '../lib/listen';
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event?: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
export function Microphone({ language, onText, onNotice }: { language: string; onText: (s: string) => void; onNotice: (s: string) => void }) {
  const [listening, setListening] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  const session = useRef(0);
  useEffect(() => () => { session.current++; stopRef.current(); }, []);
  function finish() { session.current++; stopRef.current(); stopRef.current = () => {}; setListening(false); }
  async function toggle() {
    if (listening) { finish(); return; }
    const w = window as SpeechWindow; const Constructor = w.SpeechRecognition || w.webkitSpeechRecognition;
    const mine = ++session.current;
    setListening(true);
    try {
      // Android (e navegadores sem reconhecimento): grava a fala e transcreve.
      if ((isAndroid() || !Constructor) && await canRecord()) {
        const stop = await recordUtterances({
          speakingNow: () => false, onLevel: () => {}, onStart: () => {}, onDiscard: () => {},
          onUtterance: async audio => {
            finish();
            const done = session.current;
            try { const text = await transcribe(audio, language); if (done === session.current && text) onText(text); }
            catch (e) { onNotice((e as Error).message); }
          },
        });
        if (mine !== session.current) { stop(); return; }
        stopRef.current = stop;
        onNotice('Pode falar. Paro de gravar quando você fizer uma pausa.');
        return;
      }
      if (!Constructor) { finish(); onNotice('A transcrição por voz não está disponível neste navegador.'); return; }
      await askMicrophone();
      if (mine !== session.current) return;
      const recognition = new Constructor();
      recognition.lang = language === 'en' ? 'en-US' : 'pt-BR'; recognition.continuous = false; recognition.interimResults = false;
      recognition.onresult = e => { let text = ''; for (let i=0;i<e.results.length;i++) text += e.results[i][0].transcript; onText(text); };
      recognition.onerror = e => { finish(); if (e?.error !== 'aborted' && e?.error !== 'no-speech') onNotice(microphoneError(e?.error)); };
      recognition.onend = () => setListening(false);
      recognition.start(); stopRef.current = () => recognition.stop();
    } catch (e) { finish(); onNotice(microphoneError(e)); }
  }
  return <button className="attach-button" title={listening ? 'Parar microfone' : 'Transcrever voz'} aria-label={listening ? 'Parar microfone' : 'Transcrever voz'} onClick={toggle}>{listening ? <MicOff size={18}/> : <Mic size={18}/>}</button>;
}
export function ReadAloud({ text, prefs, onNotice, label, autoPlay }: { text: string; prefs: Preferences; onNotice: (s: string) => void; label?: string; autoPlay?: boolean }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null);
  const abort = useRef<AbortController | null>(null);
  const url = useRef('');
  const autoStarted = useRef(false);
  const toggleRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => () => {
    abort.current?.abort(); audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current);
  }, []);
  async function toggle() {
    if (state === 'loading') return;
    if (state === 'playing') { audio.current?.pause(); setState('paused'); return; }
    if (state === 'paused' && audio.current) { try { await audio.current.play(); setState('playing'); } catch { setState('idle'); } return; }
    const controller = new AbortController(); abort.current = controller;
    const chunks: string[] = []; let remaining = text.trim();
    while (remaining.length > 1800) {
      const space = remaining.lastIndexOf(' ', 1700);
      const cut = space > 0 ? space : 1700;
      chunks.push(remaining.slice(0, cut)); remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
    if (!chunks.length) return;
    async function playChunk(index: number) {
      if (index >= chunks.length) { setState('idle'); return; }
      setState('loading');
      try {
        const response = await authFetch('/api/voice', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: chunks[index], voice: prefs.voice || undefined, speed: prefs.rate || 1 }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || 'ElevenLabs indisponível. Tente novamente.');
        }
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = URL.createObjectURL(blob);
        const player = new Audio(url.current); audio.current = player; player.volume = prefs.volume ?? 1;
        player.onended = () => { void playChunk(index + 1); };
        player.onerror = () => { setState('idle'); onNotice('Não foi possível reproduzir o áudio.'); };
        try { await player.play(); setState('playing'); }
        catch { setState('paused'); onNotice('Áudio pronto. Clique em reproduzir para ouvir.'); }
      } catch (error) {
        setState('idle');
        if (!controller.signal.aborted) onNotice(error instanceof Error ? error.message : 'Voz neural indisponível.');
      }
    }
    await playChunk(0);
  }
  toggleRef.current = toggle;
  useEffect(() => {
    if (!autoPlay || autoStarted.current) return;
    const timer = window.setTimeout(() => {
      autoStarted.current = true;
      void toggleRef.current();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [autoPlay]);
  return <button title={state === 'playing' ? 'Pausar leitura' : state === 'loading' ? 'Preparando voz neural' : 'Ler com voz neural'}
    aria-label={state === 'playing' ? 'Pausar leitura' : 'Ler com voz neural'} onClick={toggle} disabled={state === 'loading'}>
    {state === 'playing' ? <Pause size={15}/> : <Play size={15}/>} {label && (state === 'loading' ? 'Preparando...' : label)}</button>;
}
