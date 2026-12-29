'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronsLeft, CircleHelp, Code2, FileText, Lightbulb, AudioLines, LogIn, LogOut, MessageSquare, MoreHorizontal, PanelLeft, Paperclip, PenLine, Pin, Plus, RotateCcw, Search, Settings2, Sparkles, Square, Trash2, X, Pencil, ListChecks, LoaderCircle, PanelsTopLeft, Command, ThumbsUp, ThumbsDown } from 'lucide-react';
import { BrandMark } from './Brand';
import { Markdown, CopyButton } from './Markdown';
import { Modal } from './Modal';
import { Settings } from './Settings';
import { Canvas, type CanvasSeed } from './Canvas';
import { responseInstructions } from '../lib/preferences';
import { AUTO_MODEL, modelRole } from '../lib/model-roles';
import { visualFrames } from '../lib/visual-attachments';
import { Microphone, ReadAloud } from './Voice';
import { defaults, type Attachment, type Conversation, type Message, type Preferences, type Workspace } from '../lib/types';
import { authFetch } from '../lib/api';
import { fitContext } from '../lib/context';
import { translate } from '../lib/i18n';
import { useCloudSync } from './useCloudSync';
import { Intro } from './Intro';
import { JarvisMode } from './JarvisMode';
import { NeuralCore } from './NeuralCore';
import { unlockAudio } from '../lib/speaker';

const suggestions = [
  { title: 'Escrita criativa', desc: 'Crie uma história ou texto', prompt: 'Escreva um texto criativo sobre ', icon: PenLine, color: 'violet' },
  { title: 'Explicar um assunto', desc: 'Simplifique uma ideia complexa', prompt: 'Explique de forma simples o seguinte assunto: ', icon: Lightbulb, color: 'blue' },
  { title: 'Ajudar a estudar', desc: 'Prepare-se para uma prova', prompt: 'Ajude-me a estudar para uma prova sobre ', icon: BookOpen, color: 'amber' },
  { title: 'Criar um plano', desc: 'Organize seus próximos passos', prompt: 'Crie um planejamento para ', icon: ListChecks, color: 'green' },
  { title: 'Explorar código', desc: 'Entenda um trecho de código', prompt: 'Explique este trecho de código:\n', icon: Code2, color: 'cyan' },
  { title: 'Revisar um texto', desc: 'Melhore clareza e estilo', prompt: 'Revise o seguinte texto e melhore sua clareza e estilo:\n', icon: FileText, color: 'rose' },
];
const uid = () => crypto.randomUUID();
const storageKey = 'nexora.conversations.v1';
const prefKey = 'nexora.preferences.v1';
const allowed = /\.(txt|md|csv|json|ts|tsx|js|jsx|py|html|css|xml|yaml|yml|sql)$/i;
function formatSize(n: number) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB'; }
function period(time: number) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = today.getTime() - time;
  return diff <= 0 ? 'Hoje' : diff <= 86400000 ? 'Ontem' : diff <= 6 * 86400000 ? 'Últimos 7 dias' : 'Mais antigas';
}

export default function Nexora() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Preferences>(defaults);
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [visionModels, setVisionModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [canvas, setCanvas] = useState<{ scope: string; seed?: CanvasSeed; instance: number } | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(46);
  const [coreState, setCoreState] = useState<'idle' | 'received' | 'generating' | 'complete' | 'stopped' | 'error'>('idle');
  const [selection, setSelection] = useState<{ text: string; message: string } | null>(null);
  const [commands, setCommands] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [commandIndex, setCommandIndex] = useState(0);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState<string | null>(null);
  const [workspaceDialog, setWorkspaceDialog] = useState<'create' | 'edit' | 'move' | null>(null);
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceDesc, setWorkspaceDesc] = useState('');
  const [workspaceColor, setWorkspaceColor] = useState('#8b5cf6');
  const [moveTarget, setMoveTarget] = useState<string | null>(null);
  const [deleteWorkspace, setDeleteWorkspace] = useState(false);
  const [archivedView, setArchivedView] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [generating, setGenerating] = useState(false);
  const [autoAnswer, setAutoAnswer] = useState<string | null>(null);
  const activeRef = useRef(active);
  const prefsRef = useRef(prefs);
  activeRef.current = active;
  prefsRef.current = prefs;
  const [settings, setSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState('Aparência');
  const [menu, setMenu] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: 'rename' | 'delete' | 'clear' | 'edit'; id?: string; messageId?: string } | null>(null);
  const [dialogValue, setDialogValue] = useState('');
  const [notice, setNotice] = useState('');
  const [intro, setIntro] = useState(true);
  const [voiceMode, setVoiceMode] = useState(false);
  const [replayIntro, setReplayIntro] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = useCallback((s: string) => translate(prefs.language, s), [prefs.language]);
  const openSettings = (tab = 'Aparência') => { setSettingsTab(tab); setSettings(true); setMobileMenu(false); };
  const current = conversations.find(c => c.id === active);
  const account = useCloudSync({ ready, generating, conversations, workspaces, setConversations, setWorkspaces, onNotice: setNotice,
    onSwitch: () => { stop(); setActive(null); setDraft(''); setFiles([]); setCanvas(null); setSelection(null); setWorkspace(null); setTemporary(false); setCoreState('idle'); } });
  const refreshConfig = useCallback(async () => {
    const response = await fetch('/api/config', { cache: 'no-store' });
    if (!response.ok) throw new Error('Serviço temporariamente indisponível.');
    const d = await response.json();
    setConfigured(d.configured); setUnavailable(!!d.unavailable); setModels(d.models || []); setVisionModels(d.visionModels || []);
    setDefaultModel(AUTO_MODEL); setModel(m => m === AUTO_MODEL || d.models?.includes(m) ? m : d.models?.length ? AUTO_MODEL : '');
    return d as { configured: boolean; unavailable: boolean; models: string[]; defaultModel: string };
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setConversations(saved);
      const p = JSON.parse(localStorage.getItem(prefKey) || '{}');
      setPrefs({ ...defaults, ...p, ...(p.voiceProvider !== 'elevenlabs' ? { voice: '', autoSpeak: false, voiceProvider: 'elevenlabs' } : {}) });
      const spaces = JSON.parse(localStorage.getItem('nexora.workspaces.v1') || '[]');
      if (Array.isArray(spaces)) setWorkspaces(spaces);
    } catch { /* Ignore unreadable local data */ }
    setReady(true);
    void refreshConfig().catch(() => { setConfigured(false); setUnavailable(true); });
  }, [refreshConfig]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey + account.suffix, JSON.stringify(conversations.filter(c => !c.temporary))); localStorage.setItem(prefKey, JSON.stringify(prefs)); localStorage.setItem('nexora.workspaces.v1' + account.suffix, JSON.stringify(workspaces)); }
    catch { setNotice('Não foi possível salvar o histórico neste navegador. Exporte suas conversas.'); }
  }, [conversations, prefs, workspaces, ready, account.suffix]);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = prefs.theme === 'system' ? (mq.matches ? 'dark' : 'light') : prefs.theme; };
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);
  useEffect(() => { document.documentElement.lang = prefs.language === 'pt' ? 'pt-BR' : 'en'; }, [prefs.language]);
  useEffect(() => { if (inputRef.current) { inputRef.current.style.height = 'auto'; inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 180) + 'px'; } }, [draft]);
  useEffect(() => { if (atBottom && prefs.autoScroll !== false && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [current?.messages, generating, atBottom, prefs.autoScroll]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('click', close); return () => window.removeEventListener('click', close);
  }, [menu]);
  const update = (id: string, fn: (c: Conversation) => Conversation) => setConversations(prev => prev.map(c => c.id === id ? fn(c) : c));
  const stop = () => { if (controller.current) { controller.current.abort(); setCoreState('stopped'); } controller.current = null; setGenerating(false); };
  function openCanvas(content?: string, messageId?: string) {
    const scope = (active || 'draft') + (messageId ? '.' + messageId : '');
    setCanvas({ scope, seed: content === undefined ? undefined : { content }, instance: Date.now() }); setSelection(null);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCommands(true); setCommandQuery(''); }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); newChat(); }
      if (e.key === 'Escape') { setCommands(false); setSelection(null); setMenu(null); setMobileMenu(false); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  const newChat = () => {
    if (temporary && active) setConversations(p => p.filter(c => c.id !== active));
    stop(); setActive(null); setDraft(''); setFiles([]); setFileError(''); setMobileMenu(false); setMenu(null); setAtBottom(true); setCanvas(null); setSelection(null); setModel(defaultModel); setCoreState('idle'); setTemporary(false);
    if (!matchMedia('(max-width: 760px)').matches) setTimeout(() => inputRef.current?.focus(), 20);
  };
  const openChat = (id: string) => {
    if (id !== active) {
      if (temporary && active) setConversations(p => p.filter(c => c.id !== active));
      setTemporary(false);
      stop(); setActive(id); setDraft(''); setFiles([]); setFileError(''); setAtBottom(true); setCanvas(null); setSelection(null);
      const savedModel = conversations.find(c => c.id === id)?.model;
      if (savedModel && (savedModel === AUTO_MODEL || models.includes(savedModel))) setModel(savedModel);
    }
    setMobileMenu(false); setMenu(null);
  };
  async function generate(id: string, messages: Message[], chosen: string, prior?: Message, spoken = false) {
    setAutoAnswer(null);
    const answerId = prior?.id || uid();
    const previousVersions = prior && !prior.error && prior.content ? prior.versions || [prior.content] : prior?.versions || [];
    const abort = new AbortController(); controller.current = abort; setGenerating(true); setAtBottom(true); setCoreState('generating');
    update(id, c => ({ ...c, messages: [...messages, { id: answerId, role: 'assistant', content: '', versions: previousVersions }], updatedAt: Date.now(), model: chosen }));
    const append = (part: string) => update(id, c => ({ ...c, messages: c.messages.map(m => m.id === answerId ? { ...m, content: m.content + part } : m) }));
    try {
      const status = !configured || unavailable ? await refreshConfig() : { configured, unavailable, models, defaultModel };
      if (!status.configured) throw new Error('O serviço de IA está aguardando configuração do proprietário. Tente novamente mais tarde.');
      if (status.unavailable) throw new Error('O serviço de IA está temporariamente indisponível. Tente novamente mais tarde.');
      chosen = chosen === AUTO_MODEL || status.models.includes(chosen) ? chosen : AUTO_MODEL;
      update(id, c => ({ ...c, model: chosen }));
      let visualBudget = 8;
      const visualsByMessage = new Map<string, string[]>();
      for (const m of [...messages].reverse()) {
        const frames = (m.attachments || []).flatMap(f => f.visuals || []).slice(0, visualBudget);
        visualsByMessage.set(m.id, frames); visualBudget -= frames.length;
      }
      const payload = messages.filter(m => !m.error && (m.content || m.attachments?.length)).map(m => ({
        role: m.role, content: m.content + (m.attachments || []).map(f => '\n\n--- ' + f.name + ' ---\n' + f.content).join(''),
        visuals: visualsByMessage.get(m.id) || [],
      }));
      const fitted = fitContext(payload, m => m.content.length);
      if (fitted.tooBig) throw new Error('A mensagem é grande demais para ser processada. Divida o conteúdo.');
      const response = await authFetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: fitted.kept, model: chosen, detail: prefs.detail, instructions: responseInstructions(prefs) + (spoken ? '\nModo de voz: você está conversando em voz alta. Responda em poucas frases, em linguagem falada, sem listas, tabelas, código ou emojis, a menos que peçam.' : '') }), signal: abort.signal });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Falha na conexão com o provedor. Tente novamente.'); }
      const omitted = fitted.omitted + Number(response.headers.get('X-Nexora-Omitted') || 0);
      if (omitted) setNotice(omitted + ' mensagens antigas não foram enviadas ao modelo nesta resposta. O histórico completo continua salvo.');
      const usedModel = response.headers.get('X-Nexora-Model');
      if (usedModel) update(id, c => ({ ...c, messages: c.messages.map(m => m.id === answerId ? { ...m, modelUsed: usedModel } : m) }));
      if (!response.body) throw new Error('O provedor retornou uma resposta vazia.');
        const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '', receivedText = false;
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n'); buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim(); if (!data || data === '[DONE]') continue;
          try {
            const chunk = JSON.parse(data); const part = chunk.choices?.[0]?.delta?.content;
            if (chunk.error || chunk.choices?.[0]?.error) { await reader.cancel(); throw new Error('O modelo ficou indisponível. Tente novamente ou escolha outro modelo.'); }
            if (typeof part === 'string' && part) { receivedText = true; append(part); }
            if (Number.isFinite(chunk.usage?.prompt_tokens) && Number.isFinite(chunk.usage?.completion_tokens))
              update(id, c => ({ ...c, messages: c.messages.map(m => m.id === answerId ? { ...m, usage: { input: chunk.usage.prompt_tokens, output: chunk.usage.completion_tokens } } : m) }));
          } catch (error) { if (error instanceof SyntaxError) continue; throw error; }
        }
      }
      if (!receivedText) throw new Error('O modelo não retornou texto. Tente novamente ou escolha outro modelo.');
      if (!abort.signal.aborted && !spoken && prefsRef.current.autoSpeak && activeRef.current === id) setAutoAnswer(answerId);
    } catch (err) {
      if (!abort.signal.aborted) { setCoreState('error'); update(id, c => ({ ...c, messages: c.messages.map(m => m.id === answerId ? { ...m, error: true, content: err instanceof Error ? err.message : 'Falha na conexão.' } : m) })); }
    } finally {
      if (!abort.signal.aborted) update(id, c => ({ ...c, messages: c.messages.map(m => {
        if (m.id !== answerId || m.error || !m.content) return m;
        const versions = [...previousVersions, m.content];
        return { ...m, versions, versionIndex: versions.length - 1 };
      }) }));
      if (controller.current === abort) { controller.current = null; setGenerating(false); setCoreState(s => s === 'generating' ? 'complete' : s); }
    }
  }
  function send() {
    if ((!draft.trim() && !files.length) || generating || processing) return;
    const msg: Message = { id: uid(), role: 'user', content: draft.trim(), ...(files.length ? { attachments: files } : {}) };
    const id = active || uid(); const now = Date.now();
    const previous = current?.messages || [];
    if (!active) {
      setConversations(prev => [{ id, title: (draft.trim() || files[0]?.name || 'Nova conversa').slice(0, 48), createdAt: now, updatedAt: now, messages: [msg], pinned: false, model, temporary, ...(workspace ? { workspaceId: workspace } : {}) }, ...prev]);
      setActive(id);
    }
    setDraft(''); setFiles([]); setFileError(''); setAtBottom(true); setCoreState('received'); setSelection(null);
    void generate(id, [...previous, msg], model);
  }
  // Envio pelo modo de voz: interrompe a resposta anterior e segue na mesma conversa.
  function ask(text: string) {
    stop();
    const msg: Message = { id: uid(), role: 'user', content: text };
    const id = active || uid(); const now = Date.now();
    const previous = current?.messages || [];
    if (!active) {
      setConversations(prev => [{ id, title: text.slice(0, 48), createdAt: now, updatedAt: now, messages: [msg], pinned: false, model, temporary, ...(workspace ? { workspaceId: workspace } : {}) }, ...prev]);
      setActive(id);
    }
    setAtBottom(true); setSelection(null);
    void generate(id, [...previous, msg], model, undefined, true);
  }
  async function addFiles(list: FileList | File[]) {
    setFileError(''); setProcessing(true);
    const added: Attachment[] = [];
    for (const f of Array.from(list)) {
      if (f.type.startsWith('image/') || f.type.startsWith('video/')) {
        if (f.size > 50 * 1024 * 1024) { setFileError('A mídia excede o limite de 50 MB.'); continue; }
        if (files.length + added.length >= 5) { setFileError('É possível anexar até 5 arquivos.'); break; }
        try {
          const visuals = await visualFrames(f);
          added.push({ id: uid(), name: f.name, type: f.type, size: f.size, visuals, content: f.type.startsWith('video/') ? 'Vídeo: quatro quadros amostrados, sem áudio.' : 'Imagem anexada.' });
        } catch { setFileError('Não foi possível ler a mídia ' + f.name + '.'); }
        continue;
      }
      if (!allowed.test(f.name)) { setFileError('Formato incompatível: ' + f.name + '. Use arquivos de texto ou código.'); continue; }
      if (f.size > 100000) { setFileError('O arquivo ' + f.name + ' excede o limite de 100 KB.'); continue; }
      if (files.length + added.length >= 5) { setFileError('É possível anexar até 5 arquivos.'); break; }
      try { added.push({ id: uid(), name: f.name, type: f.type || 'texto', size: f.size, content: await f.text() }); }
      catch { setFileError('Não foi possível ler ' + f.name + '.'); }
    }
    setFiles(prev => [...prev, ...added]); setProcessing(false);
  }
  function action(kind: 'rename' | 'delete', id: string) {
    setMenu(null); setDialogValue(conversations.find(c => c.id === id)?.title || ''); setDialog({ kind, id });
  }
  function pin(id: string) { update(id, c => ({ ...c, pinned: !c.pinned })); setMenu(null); }
  function confirmDialog() {
    if (!dialog) return;
    if (dialog.kind === 'rename' && dialog.id && dialogValue.trim()) update(dialog.id, c => ({ ...c, title: dialogValue.trim().slice(0, 80), updatedAt: Date.now() }));
    if (dialog.kind === 'delete') {
      if (active === dialog.id) newChat();
      if (dialog.id) { clearCanvasData(dialog.id); account.forget([dialog.id], 'chat'); }
      setConversations(prev => prev.filter(c => c.id !== dialog.id));
    }
    if (dialog.kind === 'clear') { conversations.forEach(c => clearCanvasData(c.id)); account.forget(conversations.map(c => c.id), 'chat'); newChat(); setConversations([]); setSettings(false); }
    if (dialog.kind === 'edit' && current && dialogValue.trim()) {
      const index = current.messages.findIndex(m => m.id === dialog.messageId);
      if (index >= 0) {
        const messages = current.messages.slice(0, index + 1).map((m, i) => i === index ? { ...m, content: dialogValue.trim() } : m);
        void generate(current.id, messages, current.model || model);
      }
    }
    setDialog(null);
  }
  function clearCanvasData(id: string) {
    const prefix = 'nexora.canvas.v1.' + id;
    try { for (let i = localStorage.length - 1; i >= 0; i--) { const key = localStorage.key(i); if (key === prefix || key?.startsWith(prefix + '.')) localStorage.removeItem(key); } } catch {}
  }
  function regenerate(messageId: string) {
    if (!current || generating) return;
    const index = current.messages.findIndex(m => m.id === messageId);
    if (index >= 0) void generate(current.id, current.messages.slice(0, index), current.model || model, current.messages[index]);
  }
  function exportHistory(id?: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(conversations.filter(c => !c.temporary && (!id || c.id === id)), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'nexora-conversas.json'; a.click(); URL.revokeObjectURL(url);
  }
  async function importHistory(file?: File) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data) || data.some(c => !c || typeof c.id !== 'string' || typeof c.title !== 'string' || !Array.isArray(c.messages) || c.messages.some((m: Message) => !m || !['user','assistant'].includes(m.role) || typeof m.content !== 'string'))) throw new Error();
      setConversations(prev => [...prev, ...data.map(c => account.isDeleted(c.id) ? { ...c, id: uid() } : c).filter(c => !prev.some(p => p.id === c.id)).map(c => ({ ...c, createdAt: c.createdAt || Date.now(), updatedAt: c.updatedAt || Date.now(), pinned: !!c.pinned }))]);
      setNotice('Conversas importadas. Conversas existentes foram preservadas.');
    } catch { setNotice('Arquivo incompatível. Selecione uma exportação JSON da Nexora.'); }
  }
  const filtered = useMemo(() => conversations.filter(c => !c.temporary && !!c.archived === archivedView && (!workspace || c.workspaceId === workspace) && c.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())).sort((a,b) => b.updatedAt - a.updatedAt), [conversations, query, workspace, archivedView]);
  function editWorkspace(mode: 'create' | 'edit') {
    const w = mode === 'edit' ? workspaces.find(x => x.id === workspace) : undefined;
    setWorkspaceName(w?.name || ''); setWorkspaceDesc(w?.description || ''); setWorkspaceColor(w?.color || '#8b5cf6');
    setDeleteWorkspace(false); setWorkspaceDialog(mode);
  }
  function saveWorkspace() {
    if (workspaceDialog === 'move' && current) { update(current.id, c => ({ ...c, workspaceId: moveTarget || undefined })); setWorkspaceDialog(null); return; }
    if (!workspaceName.trim()) return;
    if (workspaceDialog === 'edit' && workspace) setWorkspaces(p => p.map(w => w.id === workspace ? { ...w, name: workspaceName.trim(), description: workspaceDesc, color: workspaceColor } : w));
    else { const id = uid(); setWorkspaces(p => [...p, { id, name: workspaceName.trim(), description: workspaceDesc, color: workspaceColor }]); setWorkspace(id); setArchivedView(false); }
    setWorkspaceDialog(null);
  }
  const groups = [
    { name: 'Fixadas', items: filtered.filter(c => c.pinned) },
    ...['Hoje', 'Ontem', 'Últimos 7 dias', 'Mais antigas'].map(name => ({ name, items: filtered.filter(c => !c.pinned && period(c.updatedAt) === name) }))
  ];
  function toggleSidebar() { if (matchMedia('(max-width: 760px)').matches) setMobileMenu(v => !v); else setCollapsed(v => !v); }

  const composer = <div className={'composer-wrap' + (dragging ? ' dragging' : '')}
    onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
    onDrop={e => { e.preventDefault(); setDragging(false); void addFiles(e.dataTransfer.files); }}>
    <div className="composer">
      {!!files.length && <div className="attachments">{files.map(f => <div className="attachment" key={f.id}><FileText size={16}/><span><strong>{f.name}</strong><small>{f.type} · {formatSize(f.size)}</small></span><button title="Remover" aria-label="Remover arquivo" onClick={() => setFiles(p => p.filter(x => x.id !== f.id))}><X size={15}/></button></div>)}</div>}
      <textarea ref={inputRef} value={draft} rows={1} placeholder={t('Pergunte qualquer coisa à Nexora...')} aria-label={t('Pergunte qualquer coisa à Nexora...')}
        onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && prefs.enterSend !== false) { e.preventDefault(); send(); } }}/>
      <div className="composer-tools">
        <div className="composer-left"><button className="attach-button" title={t('Anexar arquivo')} aria-label={t('Anexar arquivo')} onClick={() => fileRef.current?.click()}><Paperclip size={19}/></button>
          <Microphone language={prefs.language} onText={text => setDraft(d => (d + ' ' + text).trim())} onNotice={setNotice}/>
          <input ref={fileRef} type="file" multiple hidden accept="image/*,video/*,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.py,.html,.css,.xml,.yaml,.yml,.sql" onChange={e => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }}/>
          {processing && <span className="processing"><LoaderCircle size={14} className="spin"/> Processando…</span>}
        </div>
        <button className="voice-mode-button" title="Conversar por voz" onClick={() => { unlockAudio(); setVoiceMode(true); }}><AudioLines size={17}/> Voz</button>
        {generating ? <button className="send-button" title={t('Parar geração')} aria-label={t('Parar geração')} onClick={stop}><Square size={16} fill="currentColor"/></button>
          : <button className="send-button" title={t('Enviar mensagem')} aria-label={t('Enviar mensagem')} disabled={(!draft.trim() && !files.length) || processing} onClick={send}><ArrowUp size={20}/></button>}
      </div>
    </div>
    {fileError && <p className="file-error" role="alert">{fileError} <button onClick={() => setFileError('')}>Fechar</button></p>}
  </div>;

  const commandItems = [
    { label: 'Nova conversa', run: newChat },
    { label: 'Modo de voz (Jarvis)', run: () => { unlockAudio(); setVoiceMode(true); } },
    { label: 'Ver boas-vindas', run: () => setReplayIntro(n => n + 1) },
    { label: 'Buscar conversas', run: () => { setCollapsed(false); if (matchMedia('(max-width: 760px)').matches) setMobileMenu(true); setTimeout(() => searchRef.current?.focus(), 30); } },
    { label: 'Configurações', run: () => openSettings() },
    { label: 'Abrir Canvas', run: () => openCanvas() },
    { label: 'Novo espaço de trabalho', run: () => editWorkspace('create') },
    { label: 'Conversa temporária', run: () => { newChat(); setTemporary(true); } },
    { label: focusMode ? 'Sair do modo Focus' : 'Modo Focus', run: () => setFocusMode(v => !v) },
    ...suggestions.map(s => ({ label: 'Studio · ' + s.title, run: () => { newChat(); setDraft(t(s.prompt)); } })),
    ...conversations.filter(c => !c.temporary).map(c => ({ label: 'Conversa · ' + c.title, run: () => openChat(c.id) })),
    ...(current ? [{ label: current.pinned ? 'Desafixar conversa' : 'Fixar conversa', run: () => pin(current.id) }, { label: 'Exportar conversa', run: () => exportHistory(current.id) }] : []),
    { label: 'Alternar tema', run: () => setPrefs(p => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' })) },
  ].filter(c => c.label.toLocaleLowerCase().includes(commandQuery.toLocaleLowerCase()));
  return <div className={'app-shell' + (collapsed ? ' sidebar-collapsed' : '') + (canvas ? ' canvas-open' : '') + (focusMode ? ' focus-mode' : '') + (!prefs.animations || prefs.effects === false ? ' no-motion' : '') + (prefs.compact ? ' compact-messages' : '') + (prefs.contrast ? ' high-contrast' : '')} data-core={coreState}
    style={{ '--reading-font': (prefs.fontSize || 15) + 'px', ...(prefs.accent ? { '--accent-strong': prefs.accent, '--accent': prefs.accent } : {}) } as React.CSSProperties}>
    <Intro replay={replayIntro} theme={prefs.theme} onChange={p => setPrefs(old => ({ ...old, ...p }))} onActive={setIntro}/>
    {voiceMode && <JarvisMode name={prefs.name || ''} language={prefs.language} rate={prefs.rate || 1} volume={prefs.volume ?? 1} natural={prefs.jarvisVoice !== 'browser'} voice={prefs.voice} generating={generating}
      reply={current?.messages.at(-1)?.role === 'assistant' ? current.messages.at(-1) : undefined}
      onAsk={ask} onStop={stop} onClose={() => setVoiceMode(false)}/>}
    {mobileMenu && <button className="mobile-scrim" aria-label="Fechar menu" onClick={() => setMobileMenu(false)}/>}
    <aside inert={intro || voiceMode} className={'sidebar' + (mobileMenu ? ' mobile-open' : '')} aria-label="Barra lateral">
      <div className="side-brand"><div className="brand-icon"><BrandMark/></div><span className="side-label wordmark">Nexora<span> AI</span></span>
        <button className="icon-button side-collapse" title="Recolher barra lateral" aria-label="Recolher barra lateral" onClick={toggleSidebar}><ChevronsLeft size={17}/></button>
      </div>
      <div className="side-actions">
        <button className="new-button" onClick={newChat} title={t('Nova conversa')}><Plus size={20}/><span className="side-label">{t('Nova conversa')}</span></button>
        <div className="search-box side-label"><Search size={17}/><input ref={searchRef} placeholder={t('Buscar conversas')} aria-label={t('Buscar conversas')} value={query} onChange={e => setQuery(e.target.value)}/>{query && <button aria-label="Limpar busca" onClick={() => setQuery('')}><X size={14}/></button>}</div>
      </div>
      <div className="workspace-list side-label"><div className="workspace-heading"><span>Espaços</span><button title="Criar espaço" aria-label="Criar espaço" onClick={() => editWorkspace('create')}><Plus size={16}/></button></div>
        <button className={!workspace ? 'selected' : ''} onClick={() => { setWorkspace(null); setArchivedView(false); }}>Todos os espaços</button>
        {workspaces.map(w => <button key={w.id} className={workspace === w.id ? 'selected' : ''} onClick={() => { setWorkspace(w.id); setArchivedView(false); }}><i style={{ background:w.color }}/><span>{w.name}</span></button>)}
        {workspace && <button className="workspace-edit" onClick={() => editWorkspace('edit')}>Editar espaço</button>}
      </div>
      <div className="history side-label">
        <div className="history-heading"><div className="history-title">{archivedView ? 'Arquivadas' : t('Conversas')}</div><button onClick={() => setArchivedView(v => !v)}>{archivedView ? 'Ativas' : 'Arquivo'}</button></div>
        {!filtered.length ? <div className="empty-history"><div className="empty-history-icon"><MessageSquare size={19}/></div><strong>{t(query ? 'Nenhum resultado' : 'Nenhuma conversa ainda')}</strong>{!query && <span>{t('Suas conversas aparecerão aqui.')}</span>}</div>
          : groups.filter(g => g.items.length).map(g => <div className="history-group" key={g.name}><div className="group-title">{t(g.name)}</div>
            {g.items.map(c => <div className={'history-row' + (active === c.id ? ' active' : '')} key={c.id}>
              <button className="history-link" onClick={() => openChat(c.id)}>{c.pinned ? <Pin size={15}/> : <MessageSquare size={15}/>}<span>{c.title}</span></button>
              <div className="menu-anchor"><button className="row-more" aria-label={t('Opções da conversa')} onClick={e => { e.stopPropagation(); setMenu(menu === c.id ? null : c.id); }}><MoreHorizontal size={17}/></button>
                {menu === c.id && <div className="dropdown" onClick={e => e.stopPropagation()}>
                  <button onClick={() => action('rename', c.id)}><Pencil size={15}/>{t('Renomear')}</button>
                  <button onClick={() => pin(c.id)}><Pin size={15}/>{t(c.pinned ? 'Desafixar' : 'Fixar')}</button>
                  <button className="danger" onClick={() => action('delete', c.id)}><Trash2 size={15}/>{t('Excluir')}</button>
                </div>}
              </div>
            </div>)}</div>)}
      </div>
      <div className="side-bottom">
        <p className="side-label legal-links"><a href="/privacy">Privacidade</a> · <a href="/terms">Termos</a></p>
        <button className="google-login" disabled={account.busy} title={account.email ? 'Sair da conta ' + account.email : 'Entrar com Google'} onClick={() => { void (account.email ? account.signOut() : account.signIn()); }}>
          {account.email ? <LogOut size={17}/> : <LogIn size={17}/>}<span className="side-label">{account.email ? 'Sair da conta' : 'Entrar com Google'}</span>
        </button>
        <button className="profile" onClick={() => openSettings()} title={t('Configurações')}>
        <div className="profile-avatar">{account.photo ? <img src={account.photo} alt="" referrerPolicy="no-referrer"/> : <BrandMark/>}</div><span className="profile-text side-label"><strong>{account.name || t('Espaço pessoal')}</strong><small>{account.email ? account.status : t('Armazenamento local')}</small></span><Settings2 className="side-label" size={18}/>
      </button></div>
    </aside>
    <main inert={intro || voiceMode} className="main-area" style={{ '--split': canvasWidth + '%' } as React.CSSProperties}>
      <section className="chat-column">
      <header className="topbar"><div className="top-left"><button className="icon-button sidebar-toggle" title={t('Abrir ou fechar barra lateral')} aria-label={t('Abrir ou fechar barra lateral')} onClick={toggleSidebar}><PanelLeft size={19}/></button>
        <span className="header-divider"/><span className="header-name">Nexora AI</span></div>
        <div className="top-right">
          {focusMode && <button className="secondary-button" onClick={() => setFocusMode(false)}>Sair do Focus</button>}
          {temporary && <span className="temporary-label">Temporária</span>}
          <button className="icon-button" title="Central de comandos (Ctrl+K)" aria-label="Central de comandos" onClick={() => { setCommands(true); setCommandQuery(''); }}><Command size={18}/></button>
          <button className="icon-button" title="Nexora Canvas" aria-label="Abrir Canvas" onClick={() => openCanvas()}><PanelsTopLeft size={18}/></button>
          {models.length ? <div className="model-select"><Sparkles size={15}/><select aria-label={t('Selecionar modelo')} value={model} onChange={e => setModel(e.target.value)} disabled={generating}>
            <option value={AUTO_MODEL}>Nexora Automático</option>
            {models.map(m => <option key={m} value={m}>{m} · {modelRole(m, visionModels.includes(m))}</option>)}
          </select><ChevronDown size={14}/></div> : <button className="model-select" onClick={() => openSettings('Provedor')} title={t('Provedor')}><Sparkles size={15}/><span>{t('Modelo padrão')}</span><ChevronDown size={14}/></button>}
          {current && <div className="menu-anchor"><button className="icon-button" aria-label={t('Opções da conversa')} onClick={e => { e.stopPropagation(); setMenu(menu === 'header' ? null : 'header'); }}><MoreHorizontal size={20}/></button>
            {menu === 'header' && <div className="dropdown right" onClick={e => e.stopPropagation()}>
              <button onClick={() => action('rename', current.id)}><Pencil size={15}/>{t('Renomear')}</button>
              <button onClick={() => pin(current.id)}><Pin size={15}/>{t(current.pinned ? 'Desafixar' : 'Fixar')}</button>
              <button onClick={() => { update(current.id, c => ({ ...c, archived: !c.archived })); newChat(); }}>{current.archived ? 'Restaurar' : 'Arquivar'}</button>
              <button onClick={() => { setMoveTarget(current.workspaceId || null); setWorkspaceDialog('move'); }}>Mover para espaço</button>
              <button className="danger" onClick={() => action('delete', current.id)}><Trash2 size={15}/>{t('Excluir')}</button>
            </div>}</div>}
        </div>
      </header>
      {!current ? <div className="welcome-scroll"><div className="welcome">
        <div className="hero-neural"><NeuralCore mode="idle" nodes={90} still={!prefs.animations || prefs.effects === false}/></div><h1>{prefs.name ? (prefs.language === 'en' ? 'How can I help, ' : 'Como posso ajudar, ') + prefs.name + '?' : t('Como posso ajudar você hoje?')}</h1>
        <p className="welcome-sub">{t('Seu assistente para criar, aprender e explorar.')}</p>
        <div className="welcome-content">{composer}
          {!!workspaces.length && <div className="welcome-spaces">{workspaces.map(w => <button key={w.id} onClick={() => { setWorkspace(w.id); setArchivedView(false); if (matchMedia('(max-width: 760px)').matches) setMobileMenu(true); }}><i style={{ background:w.color }}/>{w.name}</button>)}</div>}
          <div className="suggestion-heading">{t('Sugestões para começar')}</div>
          <div className="suggestion-grid">{suggestions.map(s => <button className="suggestion-card" key={s.title} onClick={() => { setDraft(t(s.prompt)); inputRef.current?.focus(); }}>
            <span className={'suggestion-icon ' + s.color}><s.icon size={19} strokeWidth={1.7}/></span><span className="suggestion-text"><strong>{t(s.title)}</strong><small>{t(s.desc)}</small></span><ArrowUpRight className="card-arrow" size={15}/>
          </button>)}</div>
          <p className="disclaimer">{t('Nexora pode cometer erros. Confira informações importantes.')}</p>
        </div>
      </div></div> : <>
        <div className="message-scroll" ref={scrollRef} onScroll={e => { const el = e.currentTarget; setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80); }}>
          <div className="messages" aria-live="polite">{current.messages.map(m => <article className={'message ' + m.role} key={m.id} onMouseUp={() => {
            if (m.role !== 'assistant' || m.error) return;
            const s = window.getSelection()?.toString().trim(); setSelection(s ? { text: s, message: m.id } : null);
          }}>
            {m.role === 'assistant' && prefs.avatars !== false && <div className={'assistant-avatar' + (generating && m.id === current.messages.at(-1)?.id ? ' generating' : '')}><BrandMark/></div>}
            <div className="message-body">{m.role === 'assistant' && <div className="assistant-name" title={m.modelUsed}>Nexora AI</div>}
              {m.error ? <div className="response-error" role="alert"><CircleHelp size={18}/><span>{t(m.content)}</span><button onClick={() => regenerate(m.id)}>Tentar novamente</button></div>
                : m.content ? (m.role === 'assistant' ? <Markdown content={m.content}/> : <div className="user-text">{m.content}</div>) : generating ? <div className="typing" aria-label="Gerando resposta"><i/><i/><i/></div> : null}
              {!!m.attachments?.length && <div className="attachments">{m.attachments.map(f => <details className="attachment" key={f.id}><summary><FileText size={15}/> {f.name}</summary><pre>{f.content}</pre>{f.visuals?.map((src, i) => <img key={i} src={src} alt={'Quadro ' + (i + 1)} style={{ width: 100, borderRadius: 6, margin: 3 }}/>)}</details>)}</div>}
              {m.usage && <small className="usage-label">{m.usage.input} tokens de entrada · {m.usage.output} de saída</small>}
              {m.modelUsed && <small className="usage-label">Modelo · {m.modelUsed}</small>}
              {!generating && <div className="message-actions">{m.role === 'assistant' ? <>
                {!!m.versions && m.versions.length > 1 && <span className="version-controls">
                  <button aria-label="Versão anterior" disabled={!m.versionIndex} onClick={() => update(current.id, c => ({ ...c, messages: c.messages.map(x => x.id === m.id ? { ...x, versionIndex: (x.versionIndex || 0)-1, content: x.versions![(x.versionIndex || 0)-1] } : x) }))}>‹</button>
                  {Number(m.versionIndex || 0)+1}/{m.versions.length}
                  <button aria-label="Próxima versão" disabled={(m.versionIndex || 0) >= m.versions.length-1} onClick={() => update(current.id, c => ({ ...c, messages: c.messages.map(x => x.id === m.id ? { ...x, versionIndex: (x.versionIndex || 0)+1, content: x.versions![(x.versionIndex || 0)+1] } : x) }))}>›</button>
                </span>}
                  {!m.error && <><CopyButton value={m.content}/><ReadAloud text={m.content} prefs={prefs} onNotice={setNotice} autoPlay={!!prefs.autoSpeak && autoAnswer === m.id}/><button title="Abrir no Canvas" aria-label="Abrir no Canvas" onClick={() => openCanvas(m.content, m.id)}><PanelsTopLeft size={15}/></button>
                  <button title="Útil" aria-label="Resposta útil" onClick={() => update(current.id, c => ({ ...c, messages: c.messages.map(x => x.id === m.id ? { ...x, rating: 1 } : x) }))}><ThumbsUp size={15} fill={m.rating === 1 ? 'currentColor' : 'none'}/></button>
                  <button title="Pouco útil" aria-label="Resposta pouco útil" onClick={() => update(current.id, c => ({ ...c, messages: c.messages.map(x => x.id === m.id ? { ...x, rating: -1 } : x) }))}><ThumbsDown size={15} fill={m.rating === -1 ? 'currentColor' : 'none'}/></button></>}
                <button title={t('Gerar novamente')} aria-label={t('Gerar novamente')} onClick={() => regenerate(m.id)}><RotateCcw size={15}/></button>
              </> : <button title={t('Editar')} aria-label={t('Editar')} onClick={() => { setDialogValue(m.content); setDialog({ kind: 'edit', messageId: m.id }); }}><Pencil size={15}/></button>}</div>}
              {selection?.message === m.id && <div className="selection-actions">
                <button onClick={() => { void navigator.clipboard.writeText(selection.text); setSelection(null); }}>Copiar trecho</button>
                {['Explique', 'Resuma', 'Reescreva'].map(v => <button key={v} onClick={() => { setDraft(v + ' o seguinte trecho:\n' + selection.text); setSelection(null); inputRef.current?.focus(); }}>{v}</button>)}
                <button onClick={() => openCanvas(selection.text, m.id + '-trecho')}>Canvas</button>
              </div>}
            </div>
          </article>)}</div>
        </div>
        {!atBottom && <button className="jump-bottom" title="Ir ao final" aria-label="Ir ao final" onClick={() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; setAtBottom(true); }}><ArrowDown size={17}/></button>}
        <div className="chat-composer">{composer}<p className="disclaimer">{t('Nexora pode cometer erros. Confira informações importantes.')}</p></div>
      </>}
      </section>
      {canvas && <Canvas key={canvas.scope + ':' + canvas.instance} scope={canvas.scope} seed={canvas.seed} ephemeral={temporary || !!current?.temporary} onClose={() => setCanvas(null)} onWidth={setCanvasWidth} onSend={text => { setDraft('Trabalhe com este trecho:\n' + text); if (matchMedia('(max-width: 760px)').matches) setCanvas(null); inputRef.current?.focus(); }}/>}
    </main>
    {commands && <Modal title="Central de comandos" onClose={() => setCommands(false)}>
      <div className="command-list" onKeyDown={e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setCommandIndex(i => commandItems.length ? (i + (e.key === 'ArrowDown' ? 1 : -1) + commandItems.length) % commandItems.length : 0); }
        if (e.key === 'Enter' && commandItems[commandIndex]) { e.preventDefault(); setCommands(false); commandItems[commandIndex].run(); }
      }}><input autoFocus placeholder="Pesquisar ações..." value={commandQuery} onChange={e => { setCommandQuery(e.target.value); setCommandIndex(0); }}/>
        {commandItems.map((c,i) => <button key={c.label} className={i === commandIndex ? 'selected' : ''} onMouseEnter={() => setCommandIndex(i)} onClick={() => { setCommands(false); c.run(); }}><Command size={15}/>{c.label}</button>)}
        {!commandItems.length && <p>Nenhuma ação encontrada.</p>}</div>
    </Modal>}
    {workspaceDialog && <Modal title={workspaceDialog === 'move' ? 'Mover para espaço' : workspaceDialog === 'edit' ? 'Editar espaço' : 'Criar espaço'} onClose={() => setWorkspaceDialog(null)}>
      <div className="dialog-body">
        {workspaceDialog === 'move' ? <label>Espaço<select value={moveTarget || ''} onChange={e => setMoveTarget(e.target.value || null)}><option value="">Sem espaço</option>{workspaces.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label> : <>
          <label>Nome<input value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} maxLength={40}/></label>
          <label>Descrição<input value={workspaceDesc} onChange={e => setWorkspaceDesc(e.target.value)} maxLength={120}/></label>
          <label>Cor<input type="color" value={workspaceColor} onChange={e => setWorkspaceColor(e.target.value)}/></label>
          {workspaceDialog === 'edit' && <button className="danger" onClick={() => { if (!deleteWorkspace) { setDeleteWorkspace(true); return; } if (workspace) account.forget([workspace], 'space'); setWorkspaces(p => p.filter(w => w.id !== workspace)); setConversations(p => p.map(c => c.workspaceId === workspace ? { ...c, workspaceId: undefined } : c)); setWorkspace(null); setWorkspaceDialog(null); }}>{deleteWorkspace ? 'Confirmar exclusão do espaço' : 'Excluir espaço'}</button>}
        </>}
        <div className="dialog-actions"><button className="secondary-button" onClick={() => setWorkspaceDialog(null)}>Cancelar</button><button className="primary-button" onClick={saveWorkspace}>Salvar</button></div>
      </div>
    </Modal>}
    <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={e => { void importHistory(e.target.files?.[0]); e.target.value = ''; }}/>
    {settings && <Settings prefs={prefs} onChange={setPrefs} onClose={() => setSettings(false)} onExport={exportHistory} onImport={() => importRef.current?.click()} onClear={() => { setSettings(false); setDialog({ kind: 'clear' }); }} configured={configured && !unavailable} models={models} model={model} onModel={setModel} initialTab={settingsTab}/>}
    {dialog && <Modal title={dialog.kind === 'rename' ? t('Renomear') : dialog.kind === 'edit' ? t('Editar') : dialog.kind === 'clear' ? 'Excluir histórico' : t('Excluir conversa')} onClose={() => setDialog(null)}>
      <div className="dialog-body">{dialog.kind === 'rename' || dialog.kind === 'edit' ? <textarea value={dialogValue} onChange={e => setDialogValue(e.target.value)} rows={dialog.kind === 'edit' ? 5 : 2} aria-label={dialog.kind === 'edit' ? 'Mensagem' : 'Título'}/>
        : <p>{t(dialog.kind === 'clear' ? (account.email ? 'Excluir todas as conversas deste navegador e da sua conta? Esta ação não pode ser desfeita.' : 'Excluir todas as conversas deste navegador? Esta ação não pode ser desfeita.') : 'Excluir esta conversa? Esta ação não pode ser desfeita.')}</p>}
        <div className="dialog-actions"><button className="secondary-button" onClick={() => setDialog(null)}>{t('Cancelar')}</button>
          <button className={dialog.kind === 'delete' || dialog.kind === 'clear' ? 'danger-button' : 'primary-button'} onClick={confirmDialog}>{dialog.kind === 'delete' || dialog.kind === 'clear' ? t('Excluir') : t('Salvar')}</button></div>
      </div>
    </Modal>}
    {notice && <div className="toast" role="status"><Check size={16}/>{notice}</div>}
  </div>;
}
