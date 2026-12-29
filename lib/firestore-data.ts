import { collection, doc, getDoc, getDocs, writeBatch, type DocumentData, type Firestore } from 'firebase/firestore';
import { neonPaths } from './firestore-schema';
import type { Attachment, Conversation, Message, Preferences, Workspace } from './types';

type StoredMessage = Omit<Message, 'attachments'> & { position: number; attachmentIds: string[] };
type StoredConversation = Omit<Conversation, 'messages'> & { messageIds: string[] };
const clean = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export async function saveConversation(db: Firestore, userId: string, conversation: Conversation) {
  if (conversation.temporary) return;
  const paths = neonPaths(userId);
  const writes: { path: string; data: DocumentData }[] = [];
  for (const [position, message] of conversation.messages.entries()) {
    const { attachments = [], ...rest } = message;
    writes.push({ path: paths.message(conversation.id, message.id), data: clean({ ...rest, position, attachmentIds: attachments.map(a => a.id) } satisfies StoredMessage) });
    for (const attachment of attachments) {
      const { visuals = [], ...metadata } = attachment;
      const path = paths.attachment(conversation.id, message.id, attachment.id);
      writes.push({ path, data: clean({ ...metadata, frameCount: visuals.length }) });
      visuals.forEach((image, index) => writes.push({ path: path + '/frames/' + index, data: { index, image } }));
    }
  }
  let batch = writeBatch(db), count = 0, size = 0;
  for (const item of writes) {
    const bytes = new TextEncoder().encode(JSON.stringify(item.data)).length;
    if (count && (count >= 400 || size + bytes > 5_000_000)) {
      await batch.commit();
      batch = writeBatch(db); count = 0; size = 0;
    }
    batch.set(doc(db, item.path), item.data); count++; size += bytes;
  }
  if (count) await batch.commit();
  const { messages, ...metadata } = conversation;
  const index = writeBatch(db);
  index.set(doc(db, paths.conversation(conversation.id)), clean({ ...metadata, messageIds: messages.map(m => m.id) } satisfies StoredConversation));
  await index.commit();
}

export async function loadConversations(db: Firestore, userId: string): Promise<Conversation[]> {
  const paths = neonPaths(userId);
  const snapshots = await getDocs(collection(db, paths.user + '/conversations'));
  const conversations = await Promise.all(snapshots.docs.map(async snapshot => {
    const { messageIds = [], ...metadata } = snapshot.data() as StoredConversation;
    const messages = await Promise.all(messageIds.map(async id => {
      const msg = await getDoc(doc(db, paths.message(snapshot.id, id)));
      if (!msg.exists()) return null;
      const { position: _position, attachmentIds = [], ...data } = msg.data() as StoredMessage;
      const attachments = await Promise.all(attachmentIds.map(async attachmentId => {
        const path = paths.attachment(snapshot.id, id, attachmentId);
        const attachment = await getDoc(doc(db, path));
        if (!attachment.exists()) return null;
        const { frameCount = 0, ...a } = attachment.data() as Attachment & { frameCount?: number };
        const visuals = await Promise.all(Array.from({ length: frameCount }, async (_, index) => {
          const frame = await getDoc(doc(db, path + '/frames/' + index));
          return frame.exists() ? String(frame.data().image || '') : '';
        }));
        return { ...a, ...(visuals.length ? { visuals: visuals.filter(Boolean) } : {}) } as Attachment;
      }));
      return { ...data, ...(attachments.length ? { attachments: attachments.filter((a): a is Attachment => a !== null) } : {}) } as Message;
    }));
    return { ...metadata, id: snapshot.id, messages: messages.filter((m): m is Message => m !== null) } as Conversation;
  }));
  return conversations.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePreferences(db: Firestore, userId: string, value: Preferences) {
  const batch = writeBatch(db);
  batch.set(doc(db, neonPaths(userId).preferences), clean({ value, updatedAt: Date.now() }));
  await batch.commit();
}
export async function loadPreferences(db: Firestore, userId: string): Promise<Preferences | null> {
  const result = await getDoc(doc(db, neonPaths(userId).preferences));
  return result.exists() ? result.data().value as Preferences : null;
}
export async function saveWorkspace(db: Firestore, userId: string, workspace: Workspace) {
  const batch = writeBatch(db);
  batch.set(doc(db, neonPaths(userId).workspace(workspace.id)), clean(workspace));
  await batch.commit();
}

export async function loadWorkspaces(db: Firestore, userId: string): Promise<Workspace[]> {
  const result = await getDocs(collection(db, neonPaths(userId).user + '/workspaces'));
  return result.docs.map(d => ({ ...(d.data() as Workspace), id: d.id }));
}
export async function deleteWorkspaceDocument(db: Firestore, userId: string, id: string) {
  const batch = writeBatch(db);
  batch.delete(doc(db, neonPaths(userId).workspace(id)));
  await batch.commit();
}
export async function deleteConversation(db: Firestore, userId: string, id: string) {
  const paths = neonPaths(userId);
  const refs = [];
  const messages = await getDocs(collection(db, paths.conversation(id) + '/messages'));
  for (const message of messages.docs) {
    const attachments = await getDocs(collection(db, message.ref.path + '/attachments'));
    for (const attachment of attachments.docs) {
      const frames = await getDocs(collection(db, attachment.ref.path + '/frames'));
      refs.push(...frames.docs.map(f => f.ref), attachment.ref);
    }
    refs.push(message.ref);
  }
  // A conversa sai por último: se algo falhar antes, a exclusão pode ser repetida.
  refs.push(doc(db, paths.conversation(id)));
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + 400)) batch.delete(ref);
    await batch.commit();
  }
}

export type Tombstone = { id: string; kind: 'chat' | 'space'; deletedAt: number };
export async function saveTombstone(db: Firestore, userId: string, t: Tombstone) {
  const batch = writeBatch(db);
  batch.set(doc(db, neonPaths(userId).tombstone(t.id)), t);
  await batch.commit();
}
export async function loadTombstones(db: Firestore, userId: string): Promise<Tombstone[]> {
  const result = await getDocs(collection(db, neonPaths(userId).user + '/tombstones'));
  return result.docs.map(d => d.data() as Tombstone);
}
