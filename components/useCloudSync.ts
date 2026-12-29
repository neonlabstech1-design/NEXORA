'use client';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { User } from 'firebase/auth';
import { merge, signature, type Synced } from '../lib/sync-merge';
import type { Conversation, Workspace } from '../lib/types';

const chats = 'nexora.conversations.v1';
const spaces = 'nexora.workspaces.v1';
const marks = 'nexora.synced.v1';
const graves = 'nexora.deleted.v1';
type Graves = Record<string, { kind: 'chat' | 'space'; deletedAt: number; sent?: boolean }>;

// O Firebase só é baixado quando está configurado, para não pesar o primeiro carregamento.
const configured = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
async function loadCloud() {
  const [sdk, client, data] = await Promise.all([import('firebase/auth'), import('../lib/firestore-client'), import('../lib/firestore-data')]);
  return { sdk, auth: client.nexoraAuth(), db: client.nexoraFirestore(), data };
}
type Cloud = Awaited<ReturnType<typeof loadCloud>>;

function read<T>(key: string, empty: T): T {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? empty; } catch { return empty; }
}
function join<T extends { id: string }>(a: T[], b: T[]) {
  return [...a, ...b.filter(x => !a.some(y => y.id === x.id))];
}

export function useCloudSync({ ready, generating, conversations, workspaces, setConversations, setWorkspaces, onSwitch, onNotice }: {
  ready: boolean; generating: boolean; conversations: Conversation[]; workspaces: Workspace[];
  setConversations: Dispatch<SetStateAction<Conversation[]>>; setWorkspaces: Dispatch<SetStateAction<Workspace[]>>;
  onSwitch: () => void; onNotice: (text: string) => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  // Dono dos dados que estão na tela: null = visitante.
  const [owner, setOwner] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Carregando conta…');
  const [retry, setRetry] = useState(0);
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const latest = useRef({ conversations, workspaces, onSwitch, onNotice });
  latest.current = { conversations, workspaces, onSwitch, onNotice };
  const synced = useRef<{ chats: Synced; spaces: Synced }>({ chats: {}, spaces: {} });
  const queue = useRef(Promise.resolve());
  const [deletions, setDeletions] = useState(0);
  // Gravado na hora, antes de qualquer envio: sobrevive a recarregar e a ficar offline.
  function forget(ids: string[], kind: 'chat' | 'space') {
    if (!owner) return;
    const all = read<Graves>(graves + '.' + owner, {});
    for (const id of ids) all[id] = { kind, deletedAt: Date.now() };
    try { localStorage.setItem(graves + '.' + owner, JSON.stringify(all)); } catch { onNotice('Sem espaço no navegador para registrar a exclusão.'); }
    setDeletions(n => n + 1);
  }
  const isDeleted = (id: string) => !!owner && id in read<Graves>(graves + '.' + owner, {});
  // Junta as exclusões deste aparelho com as da nuvem e envia o que falta.
  async function syncGraves(c: Cloud, uid: string) {
    const db = c.db!;
    const local = read<Graves>(graves + '.' + uid, {});
    for (const t of await c.data.loadTombstones(db, uid)) local[t.id] = { kind: t.kind, deletedAt: t.deletedAt, sent: true };
    const keep = () => { try { localStorage.setItem(graves + '.' + uid, JSON.stringify({ ...read<Graves>(graves + '.' + uid, {}), ...local })); } catch {} };
    keep();
    for (const [id, g] of Object.entries(local)) {
      if (g.sent) continue;
      // Marca primeiro e apaga depois: se cair no meio, a conversa continua excluída.
      await c.data.saveTombstone(db, uid, { id, kind: g.kind, deletedAt: g.deletedAt });
      if (g.kind === 'chat') await c.data.deleteConversation(db, uid, id); else await c.data.deleteWorkspaceDocument(db, uid, id);
      g.sent = true; keep();
    }
    return new Set(Object.keys(local));
  }

  useEffect(() => {
    if (!configured) return;
    let stop: (() => void) | undefined, cancelled = false;
    loadCloud().then(c => {
      if (cancelled || !c.auth) return;
      setCloud(c);
      stop = c.sdk.onAuthStateChanged(c.auth, setUser);
    }).catch(error => console.error(error));
    const online = () => setRetry(r => r + 1);
    window.addEventListener('online', online);
    return () => { cancelled = true; stop?.(); window.removeEventListener('online', online); };
  }, []);

  // Troca os dados da tela quando a conta muda.
  useEffect(() => {
    if (!ready) return;
    const uid = user?.uid || null;
    if (uid === owner) return;
    latest.current.onSwitch();
    setLoaded(false);
    if (!uid) {
      setConversations(read(chats, []));
      setWorkspaces(read(spaces, []));
    } else {
      // Conversas feitas como visitante passam para a conta que entrou.
      const guest = owner === null;
      const mine = join<Conversation>(read(chats + '.' + uid, []), guest ? latest.current.conversations.filter(c => !c.temporary) : []);
      const mySpaces = join<Workspace>(read(spaces + '.' + uid, []), guest ? latest.current.workspaces : []);
      try {
        localStorage.setItem(chats + '.' + uid, JSON.stringify(mine));
        localStorage.setItem(spaces + '.' + uid, JSON.stringify(mySpaces));
        localStorage.removeItem(chats); localStorage.removeItem(spaces);
      } catch { /* sem espaço: os dados de visitante continuam salvos */ }
      synced.current = read(marks + '.' + uid, { chats: {}, spaces: {} });
      setConversations(mine);
      setWorkspaces(mySpaces);
    }
    setOwner(uid);
  }, [ready, user, owner, setConversations, setWorkspaces]);

  // Baixa o histórico da conta.
  useEffect(() => {
    const db = cloud?.db;
    if (!owner || !db) return;
    const { loadConversations, loadWorkspaces } = cloud.data;
    let cancelled = false;
    setStatus('Carregando histórico…');
    syncGraves(cloud, owner).then(async gone => [gone, await loadConversations(db, owner), await loadWorkspaces(db, owner)] as const).then(([gone, cloudChats, cloudSpaces]) => {
      if (cancelled) return;
      const a = merge(latest.current.conversations, cloudChats, synced.current.chats, gone);
      const b = merge(latest.current.workspaces, cloudSpaces, synced.current.spaces, gone);
      synced.current = { chats: a.synced, spaces: b.synced };
      setConversations(a.items);
      setWorkspaces(b.items);
      setLoaded(true);
      setStatus('Sincronizado');
    }).catch(error => {
      if (cancelled) return;
      console.error(error);
      setStatus('Sem sincronização');
      latest.current.onNotice('Não foi possível carregar seu histórico da nuvem. Suas conversas continuam neste navegador.');
    });
    return () => { cancelled = true; };
  }, [cloud, owner, retry, setConversations, setWorkspaces]);

  // Envia o que mudou. Espera a resposta terminar para não gravar a cada trecho.
  useEffect(() => {
    const db = cloud?.db;
    if (!owner || !db || !loaded || generating) return;
    const { saveConversation, saveWorkspace } = cloud.data;
    const uid = owner;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        const mine = synced.current;
        const keep = () => { try { localStorage.setItem(marks + '.' + uid, JSON.stringify(mine)); } catch {} };
        try {
          const gone = await syncGraves(cloud, uid);
          for (const id of gone) { delete mine.chats[id]; delete mine.spaces[id]; }
          keep();
          // Excluído em outro aparelho: sai da tela e não é regravado.
          if (conversations.some(c => gone.has(c.id))) setConversations(p => p.filter(c => !gone.has(c.id)));
          if (workspaces.some(w => gone.has(w.id))) setWorkspaces(p => p.filter(w => !gone.has(w.id)));
          for (const w of workspaces) {
            if (gone.has(w.id)) continue;
            const next = signature(w);
            if (mine.spaces[w.id] === next) continue;
            await saveWorkspace(db, uid, w); mine.spaces[w.id] = next; keep();
          }
          for (const c of conversations) {
            const next = signature(c);
            if (gone.has(c.id) || c.temporary || mine.chats[c.id] === next) continue;
            setStatus('Sincronizando…');
            await saveConversation(db, uid, c); mine.chats[c.id] = next; keep();
          }
          setStatus('Sincronizado');
        } catch (error) {
          console.error(error);
          setStatus('Falha ao sincronizar');
          latest.current.onNotice('Não foi possível salvar na nuvem. Tentaremos na próxima alteração.');
        }
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [cloud, owner, loaded, generating, conversations, workspaces, deletions, retry]);

  async function signIn() {
    // Sem esperas antes do popup, senão o navegador o bloqueia.
    if (!cloud?.auth) { onNotice(configured ? 'O login ainda está carregando. Tente de novo.' : 'O login ainda não foi configurado neste site.'); return; }
    setBusy(true);
    try { await cloud.sdk.signInWithPopup(cloud.auth, new cloud.sdk.GoogleAuthProvider()); }
    catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request')
        onNotice(code === 'auth/popup-blocked' ? 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.'
          : code === 'auth/unauthorized-domain' ? 'Este endereço ainda não está autorizado no Firebase.'
          : 'Não foi possível entrar com Google. Tente novamente.');
    } finally { setBusy(false); }
  }
  async function signOut() {
    if (cloud?.auth) await cloud.sdk.signOut(cloud.auth).catch(() => onNotice('Não foi possível sair. Tente novamente.'));
  }

  return { forget, isDeleted, suffix: owner ? '.' + owner : '', email: owner ? user?.email || '' : '', name: owner ? user?.displayName || '' : '', photo: owner ? user?.photoURL || '' : '', status, busy, signIn, signOut };
}
