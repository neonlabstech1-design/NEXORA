import type { Conversation, Message, Preferences, Workspace } from './types';

/** Document shapes for a future Firestore data adapter. */
export type UserDocument = { displayName?: string; createdAt: number; updatedAt: number };
export type PreferencesDocument = { value: Preferences; updatedAt: number };
export type ConversationDocument = Omit<Conversation, 'messages'>;
export type MessageDocument = Omit<Message, 'attachments'> & { position: number };
export type AttachmentDocument = {
  id: string; name: string; type: string; size: number;
  text?: string;
  /** References to separately stored media, never inline video bytes. */
  mediaPaths?: string[];
};
export type WorkspaceDocument = Workspace;

function segment(value: string) {
  if (!value || value.includes('/') || value === '.' || value === '..') throw new Error('Identificador de documento inválido.');
  return value;
}
export function neonPaths(userId: string) {
  const user = 'users/' + segment(userId);
  const conversation = (id: string) => user + '/conversations/' + segment(id);
  const message = (conversationId: string, id: string) => conversation(conversationId) + '/messages/' + segment(id);
  return {
    user,
    preferences: user + '/preferences/main',
    workspace: (id: string) => user + '/workspaces/' + segment(id),
    tombstone: (id: string) => user + '/tombstones/' + segment(id),
    conversation,
    message,
    attachment: (conversationId: string, messageId: string, id: string) =>
      message(conversationId, messageId) + '/attachments/' + segment(id),
  };
}
export function splitConversation(conversation: Conversation) {
  const { messages, ...document } = conversation;
  return {
    document,
    messages: messages.map(({ attachments, ...message }, position) => ({
      document: { ...message, position } satisfies MessageDocument,
      attachments: attachments || [],
    })),
  };
}
