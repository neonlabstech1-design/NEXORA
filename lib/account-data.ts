/** Exportação e exclusão dos dados da conta, feitas com a própria sessão do usuário. */
import { collection, doc, getDocs, writeBatch, type Firestore } from 'firebase/firestore';
import { deleteConversation, loadConversations, loadPreferences, loadTombstones, loadWorkspaces } from './firestore-data';
import { neonPaths } from './firestore-schema';

const ofNexora = () => Object.keys(localStorage).filter(k => k.startsWith('nexora'));
export function localData() {
  return Object.fromEntries(ofNexora().map(k => { const raw = localStorage.getItem(k)!; try { return [k, JSON.parse(raw)]; } catch { return [k, raw]; } }));
}
export async function cloudData(db: Firestore, uid: string) {
  return { conversations: await loadConversations(db, uid), workspaces: await loadWorkspaces(db, uid), preferences: await loadPreferences(db, uid), deletions: await loadTombstones(db, uid) };
}
export async function wipeCloud(db: Firestore, uid: string) {
  const paths = neonPaths(uid);
  const list = async (name: string) => (await getDocs(collection(db, paths.user + '/' + name))).docs;
  const local = localData() as Record<string, unknown>;
  // Inclui ids conhecidos pelo navegador, para alcançar mensagens de uma gravação interrompida.
  const ids = new Set<string>([
    ...(await list('conversations')).map(d => d.id), ...(await list('tombstones')).map(d => d.id),
    ...((local['nexora.conversations.v1.' + uid] as { id: string }[] | undefined) || []).map(c => c.id),
  ]);
  for (const id of ids) await deleteConversation(db, uid, id);
  for (const name of ['workspaces', 'preferences', 'tombstones']) {
    const docs = await list(name);
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + 400)) batch.delete(doc(db, d.ref.path));
      await batch.commit();
    }
  }
}
export function wipeLocal() { for (const k of ofNexora()) localStorage.removeItem(k); }
