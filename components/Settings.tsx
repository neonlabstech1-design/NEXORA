'use client';
import { authFetch } from '../lib/api';
import { useEffect, useState } from 'react';
import { ArrowLeft, AudioLines, BookOpen, Database, FileText, Keyboard, Monitor, Palette, Search, SlidersHorizontal, Sparkles, UserRound, Eye } from 'lucide-react';
import { Modal } from './Modal';
import { ReadAloud } from './Voice';
import { defaults, type Preferences } from '../lib/types';
import { profiles } from '../lib/preferences';
import { translate } from '../lib/i18n';
import { AUTO_MODEL, modelRole } from '../lib/model-roles';

const sections = [
  ['Aparência', Palette, 'Temas, fontes e apresentação'],
  ['Personalidade', UserRound, 'Perfis e instruções de resposta'],
  ['Modelos', Sparkles, 'Disponibilidade e modelo padrão'],
  ['Memória', Database, 'Preferências pessoais salvas'],
  ['Conversas', BookOpen, 'Histórico e envio'],
  ['Voz', AudioLines, 'Leitura e reprodução'],
  ['Arquivos', FileText, 'Formatos e limites'],
  ['Acessibilidade', Eye, 'Contraste e movimento'],
  ['Atalhos', Keyboard, 'Comandos de teclado'],
  ['Dados', Database, 'Exportar, importar e limpar'],
] as const;
const groups = [
  ['Geral', ['Aparência', 'Acessibilidade', 'Atalhos']],
  ['Inteligência artificial', ['Personalidade', 'Modelos', 'Memória']],
  ['Uso', ['Conversas', 'Voz', 'Arquivos']],
  ['Privacidade', ['Dados']],
] as const;
const swatches: Record<string, string> = { dark: '#14151c', light: '#f4f4f8', system: 'linear-gradient(115deg,#f4f4f8 50%,#14151c 50%)', eclipse: 'linear-gradient(135deg,#050507,#241b3d)', aurora: 'linear-gradient(135deg,#0d2b2e,#3b2a6b)', obsidian: 'linear-gradient(135deg,#0b0b0d,#26262c)' };
export function Settings({ prefs, onChange, onClose, onExport, onImport, onClear, configured, models, model, onModel, initialTab }: {
  prefs: Preferences; onChange: (p: Preferences) => void; onClose: () => void; onExport: () => void;
  onImport: () => void; onClear: () => void; configured: boolean | null; models: string[]; model: string; onModel: (m: string) => void; initialTab?: string;
}) {
  const [tab, setTab] = useState(initialTab === 'Provedor' ? 'Modelos' : initialTab || 'Aparência');
  const [search, setSearch] = useState('');
  const [mobilePage, setMobilePage] = useState(!!initialTab && initialTab !== 'Aparência');
  const [confirm, setConfirm] = useState(false);
  const [memory, setMemory] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [voiceConfig, setVoiceConfig] = useState<{ configured: boolean; voices: { id: string; name: string }[]; defaultVoice: string; unavailable?: boolean } | null>(null);
  useEffect(() => {
    if (tab !== 'Voz') return;
    const controller = new AbortController();
    authFetch('/api/voice', { signal: controller.signal, cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setVoiceConfig)
      .catch(() => { if (!controller.signal.aborted) setVoiceNotice('Não foi possível consultar a voz ElevenLabs.'); });
    return () => controller.abort();
  }, [tab]);
  const update = (p: Partial<Preferences>) => onChange({ ...prefs, ...p });
  const t = (s: string) => translate(prefs.language, s);
  const current = sections.find(s => s[0] === tab) || sections[0];
  const CurrentIcon = current[1];
  const found = sections.filter(([name,, desc]) => (name + ' ' + desc).toLowerCase().includes(search.toLowerCase()));
  const check = (label: string, value: boolean, set: (v: boolean) => void) => <label className="setting-row"><span>{label}</span><input type="checkbox" checked={value} onChange={e => set(e.target.checked)}/></label>;
  return <Modal title={t('Configurações')} onClose={onClose} wide>
    <div className={'settings-layout settings-v2' + (mobilePage ? ' detail-open' : '')}>
      <nav className="settings-nav"><div className="settings-search"><Search size={16}/><input placeholder="Pesquisar configurações" value={search} onChange={e => setSearch(e.target.value)}/></div>
        {groups.map(([group, names]) => {
          const items = found.filter(([name]) => (names as readonly string[]).includes(name));
          return !!items.length && <div key={group} style={{ display: 'contents' }}><span className="settings-group">{t(group)}</span>
            {items.map(([name, Icon]) => <button key={name} aria-current={tab === name ? 'page' : undefined} className={tab === name ? 'selected' : ''} onClick={() => { setTab(name); setMobilePage(true); setConfirm(false); }}><Icon size={17}/>{t(name)}</button>)}</div>;
        })}
        {!found.length && <p className="settings-group">Nada encontrado</p>}
      </nav>
      <div className="settings-panel">
        <button className="settings-back" onClick={() => setMobilePage(false)}><ArrowLeft size={16}/> Configurações</button>
        <header className="settings-head"><span><CurrentIcon size={21}/></span><div><h3>{t(tab)}</h3><p>{current[2]}</p></div></header>
        <div className="settings-content" key={tab}>
        {tab === 'Aparência' && <>
          <label>Nome para saudação<input value={prefs.name || ''} maxLength={40} placeholder="Opcional" onChange={e => update({ name:e.target.value })}/></label>
          <div className="theme-options">{([['dark','Escuro'],['light','Claro'],['system','Sistema'],['eclipse','Eclipse'],['aurora','Aurora'],['obsidian','Obsidiana']] as const).map(([v,label]) =>
            <button key={v} className={prefs.theme === v ? 'theme-option selected' : 'theme-option'} aria-pressed={prefs.theme === v} onClick={() => update({ theme: v })}><i style={{ '--swatch': swatches[v], background: swatches[v] } as React.CSSProperties}/>{t(label)}</button>)}</div>
          <label className="setting-row">Cor de destaque<input type="color" value={prefs.accent || '#8b5cf6'} onChange={e => update({ accent: e.target.value })}/></label>
          <label className="setting-row">Tamanho da fonte<input type="range" min="13" max="22" value={prefs.fontSize || 15} onChange={e => update({ fontSize: +e.target.value })}/></label>
          {check('Mensagens compactas', !!prefs.compact, v => update({ compact:v }))}
          {check('Mostrar avatares', prefs.avatars !== false, v => update({ avatars:v }))}
          {check('Animações', prefs.animations, v => update({ animations:v }))}
          {check('Efeitos decorativos', prefs.effects !== false, v => update({ effects:v }))}
        </>}
        {tab === 'Personalidade' && <>
          <label className="setting-row">Perfil<select value={prefs.profile || 'Equilibrado'} onChange={e => update({ profile:e.target.value })}>{Object.keys(profiles).map(p => <option key={p}>{p}</option>)}</select></label>
          <p className="profile-preview">{profiles[prefs.profile || 'Equilibrado'] || 'Defina suas instruções abaixo.'}</p>
          <label className="setting-row">Detalhe<select value={prefs.detail} onChange={e => update({ detail:e.target.value as Preferences['detail'] })}><option value="balanced">Equilibrado</option><option value="concise">Conciso</option><option value="detailed">Detalhado</option></select></label>
          {check('Formalidade', !!prefs.formal, v => update({ formal:v }))}
          {check('Usar exemplos', !!prefs.examples, v => update({ examples:v }))}
          {check('Explicações passo a passo', !!prefs.steps, v => update({ steps:v }))}
          <label>Idioma<select value={prefs.language} onChange={e => update({ language:e.target.value as Preferences['language'] })}><option value="pt">Português</option><option value="en">English</option></select></label>
          <label>Instruções pessoais<textarea value={prefs.instructions || ''} maxLength={3000} onChange={e => update({ instructions:e.target.value })}/></label>
        </>}
        {tab === 'Modelos' && <>
          <p>{configured ? (models.length ? 'Serviço disponível.' : 'Serviço temporariamente indisponível.') : 'O serviço aguarda configuração do proprietário.'}</p>
          {!!models.length && <label>Modelo desta conversa<select value={model} onChange={e => onModel(e.target.value)}><option value={AUTO_MODEL}>Nexora Automático</option>{models.map(m => <option key={m} value={m}>{m} · {modelRole(m, false)}</option>)}</select></label>}
          <p>Os modelos disponíveis são definidos pelo proprietário da plataforma.</p>
        </>}
        {tab === 'Memória' && <>
          <p>Somente as informações que você adicionar aqui serão armazenadas neste navegador. Quando ativa, a memória é enviada com as próximas mensagens.</p>
          {check('Ativar memória', !!prefs.memoryEnabled, v => update({ memoryEnabled:v }))}
          {(prefs.memories || []).map((m,i) => <div className="memory-row" key={i}><input value={m} aria-label={'Memória ' + (i+1)} onChange={e => update({ memories:(prefs.memories || []).map((x,j) => j === i ? e.target.value : x) })}/><button onClick={() => update({ memories:(prefs.memories || []).filter((_,j) => i !== j) })}>Excluir</button></div>)}
          <div className="memory-row"><input value={memory} placeholder="Nova preferência" onChange={e => setMemory(e.target.value)}/><button onClick={() => { if(memory.trim()) { update({ memories:[...(prefs.memories || []), memory.trim()] }); setMemory(''); } }}>Adicionar</button></div>
          {!!prefs.memories?.length && <button className="setting-action" onClick={() => { if(confirm) { update({ memories:[] }); setConfirm(false); } else setConfirm(true); }}>{confirm ? 'Confirmar limpeza das memórias' : 'Limpar memórias'}</button>}
        </>}
        {tab === 'Conversas' && <>
          {check('Enter envia mensagens', prefs.enterSend !== false, v => update({ enterSend:v }))}
          {check('Rolagem automática', prefs.autoScroll !== false, v => update({ autoScroll:v }))}
          <button className="setting-action" onClick={() => onExport()}>Exportar conversas</button>
          <button className="setting-action danger" onClick={onClear}>Excluir histórico</button>
        </>}
        {tab === 'Voz' && <>
          {check('Usar ElevenLabs no modo de voz (gasta créditos)', prefs.jarvisVoice !== 'browser', v => update({ jarvisVoice: v ? 'elevenlabs' : 'browser' }))}
          {check('Falar respostas automaticamente', !!prefs.autoSpeak, v => update({ autoSpeak: v }))}
          <small>A leitura automática usa créditos do ElevenLabs a cada resposta. O navegador pode pedir um clique para iniciar o áudio.</small>
          {voiceConfig?.configured && !voiceConfig.unavailable && <div className="setting-row"><ReadAloud text="Olá! Esta é a voz da Nexora AI." prefs={prefs} onNotice={setVoiceNotice} label="Ouvir exemplo"/></div>}
          {voiceConfig && !voiceConfig.configured && <p role="status">ElevenLabs aguarda configuração do proprietário.</p>}
          {voiceConfig?.unavailable && <p role="status">Não foi possível consultar as vozes do ElevenLabs.</p>}
          {voiceNotice && <p role="status">{voiceNotice}</p>}
          <p>A leitura usa ElevenLabs. O microfone para ditado continua usando a transcrição do navegador.</p>
          {voiceConfig && !!voiceConfig.voices.length && <label>Voz ElevenLabs<select value={voiceConfig.voices.some(v => v.id === prefs.voice) ? prefs.voice : voiceConfig.defaultVoice} onChange={e => update({ voice:e.target.value })}>{voiceConfig.voices.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
          <label>Velocidade<input type="range" min=".7" max="1.2" step=".1" value={prefs.rate || 1} onChange={e => update({ rate:+e.target.value })}/></label>
          <label>Volume<input type="range" min="0" max="1" step=".1" value={prefs.volume ?? 1} onChange={e => update({ volume:+e.target.value })}/></label>
        </>}
        {tab === 'Arquivos' && <><p>Texto e código, até 100 KB por arquivo e 5 arquivos por mensagem. Formatos aceitos incluem TXT, MD, CSV, JSON, JS, TS, Python, HTML e CSS.</p></>}
        {tab === 'Acessibilidade' && <>
          {check('Alto contraste', !!prefs.contrast, v => update({ contrast:v }))}
          {check('Reduzir movimento', !prefs.animations, v => update({ animations:!v }))}
          <label className="setting-row">Fonte ampliada<input type="range" min="13" max="22" value={prefs.fontSize || 15} onChange={e => update({ fontSize:+e.target.value })}/></label>
        </>}
        {tab === 'Atalhos' && <><p>Ctrl ou Cmd + K — central de comandos</p><p>Ctrl ou Cmd + Shift + O — nova conversa</p><p>Esc — fechar menus</p><p>Shift + Enter — nova linha</p></>}
        {tab === 'Dados' && <>
          <a className="setting-action" href="/privacy-center">Central de privacidade</a>
          <p><a href="/privacy">Privacidade</a> · <a href="/terms">Termos</a> · <a href="/security">Segurança</a> · <a href="/cookies">Cookies</a></p>
          <p>Preferências ficam neste navegador. Conversas e espaços também são salvos na sua conta quando você entra com Google.</p>
          <button className="setting-action" onClick={() => onExport()}>Exportar conversas</button><button className="setting-action" onClick={onImport}>Importar conversas</button>
          <button className="setting-action danger" onClick={onClear}>Excluir histórico</button>
          <button className="setting-action" onClick={() => { if(confirm) { onChange(defaults); setConfirm(false); } else setConfirm(true); }}>{confirm ? 'Confirmar restauração' : 'Restaurar preferências padrão'}</button>
        </>}
        </div>
      </div>
    </div>
  </Modal>;
}
