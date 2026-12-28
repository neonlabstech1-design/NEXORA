'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { BrandMark } from './Brand';
import { quotes } from '../lib/quotes';
import type { Preferences } from '../lib/types';

const greetings = ['Olá', 'Hello', 'Hola', 'Bonjour', 'Ciao', 'こんにちは', 'Hallo', '안녕하세요'];
const themes = [['dark', 'Escuro'], ['light', 'Claro'], ['system', 'Automático']] as const;
const welcomedKey = 'nexora.welcomed.v1';
const splashKey = 'nexora.splash.v1';
type Stage = 'splash' | 'hello' | 'name' | 'theme' | 'done';

function has(store: 'localStorage' | 'sessionStorage', key: string) {
  try { return !!window[store].getItem(key); } catch { return false; }
}
function remember(store: 'localStorage' | 'sessionStorage', key: string) {
  try { window[store].setItem(key, '1'); } catch { /* sem armazenamento */ }
}

export function Intro({ replay, theme, onChange, onActive }: {
  replay: number; theme: Preferences['theme']; onChange: (p: Partial<Preferences>) => void; onActive: (active: boolean) => void;
}) {
  const [stage, setStage] = useState<Stage>('splash');
  const [quote, setQuote] = useState<(typeof quotes)[number] | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [greeting, setGreeting] = useState(0);
  const [name, setName] = useState('');
  const newUser = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function endSplash() {
    timers.current.forEach(clearTimeout);
    remember('sessionStorage', splashKey);
    setLeaving(true);
    timers.current = [setTimeout(() => { setLeaving(false); setStage(newUser.current ? 'hello' : 'done'); }, 420)];
  }
  useEffect(() => {
    // Roda antes de a tela principal gravar qualquer coisa.
    newUser.current = !has('localStorage', welcomedKey) && !has('localStorage', 'nexora.conversations.v1');
    if (has('sessionStorage', splashKey)) { setStage(newUser.current ? 'hello' : 'done'); return; }
    setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
    timers.current = [setTimeout(endSplash, 2800)];
    return () => timers.current.forEach(clearTimeout);
  }, []);
  useEffect(() => { if (replay) { setName(''); setStage('hello'); } }, [replay]);
  useEffect(() => { onActive(stage !== 'done'); }, [stage, onActive]);
  useEffect(() => {
    if (stage !== 'hello') return;
    const timer = setInterval(() => setGreeting(g => (g + 1) % greetings.length), 1900);
    return () => clearInterval(timer);
  }, [stage]);

  function finish() {
    if (name.trim()) onChange({ name: name.trim() });
    remember('localStorage', welcomedKey);
    setLeaving(true);
    timers.current = [setTimeout(() => { setLeaving(false); setStage('done'); }, 420)];
  }
  if (stage === 'done') return null;
  return <div className={'intro' + (leaving ? ' leaving' : '')} role="dialog" aria-modal="true" aria-label={stage === 'splash' ? 'Carregando Nexora' : 'Boas-vindas à Nexora'}>
    <div className="aurora" aria-hidden="true"><i/><i/><i/></div>
    {stage === 'splash' ? <div className="intro-panel" onClick={endSplash}>
      <div className="pill-stage" aria-hidden="true"><div className="pill"><b/><b/></div><div className="pill-shadow"/></div>
      <div className="intro-quote">{quote && <figure><blockquote>“{quote.text}”</blockquote><figcaption>{quote.author} · {quote.source} · tradução</figcaption></figure>}</div>
      <button className="intro-skip" onClick={endSplash}>Pular</button>
    </div> : stage === 'hello' ? <div className="intro-panel" key="hello">
      <div className="intro-mark"><BrandMark/></div>
      <h2 className="greeting" key={greeting} aria-hidden="true">{greetings[greeting]}</h2>
      <p>Boas-vindas à Nexora AI, da NeonLabs.</p>
      <button className="intro-start" autoFocus onClick={() => setStage('name')}>Começar <ArrowRight size={18}/></button>
      <button className="intro-skip" onClick={finish}>Pular</button>
    </div> : stage === 'name' ? <form className="intro-panel" key="name" onSubmit={e => { e.preventDefault(); setStage('theme'); }}>
      <h2>Como devo te chamar?</h2>
      <input autoFocus value={name} maxLength={40} placeholder="Seu nome (opcional)" aria-label="Seu nome" onChange={e => setName(e.target.value)}/>
      <button className="intro-start" type="submit">Continuar <ArrowRight size={18}/></button>
    </form> : <div className="intro-panel" key="theme">
      <h2>Escolha seu visual</h2>
      <div className="intro-themes">{themes.map(([value, label]) => <button key={value} aria-pressed={theme === value} onClick={() => onChange({ theme: value })}><span className={'swatch ' + value}/>{label}</button>)}</div>
      <button className="intro-start" autoFocus onClick={finish}>Entrar na Nexora <Check size={18}/></button>
    </div>}
  </div>;
}
