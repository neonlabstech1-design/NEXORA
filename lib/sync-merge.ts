/** Junta o histórico local de uma conta com o que está na nuvem. */
export type Item = { id: string; updatedAt?: number; temporary?: boolean };
/** id -> assinatura do conteúdo na última vez em que local e nuvem estavam iguais. */
export type Synced = Record<string, string>;

export function signature(value: unknown) {
  const text = JSON.stringify(value);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return text.length + ':' + (hash >>> 0).toString(36);
}

/** `deleted`: ids excluídos (tombstones). Exclusão vence cópia antiga ou editada offline. */
export function merge<T extends Item>(local: T[], cloud: T[], synced: Synced, deleted: ReadonlySet<string> = new Set()): { items: T[]; synced: Synced } {
  const remote = new Map(cloud.filter(c => !deleted.has(c.id)).map(c => [c.id, c]));
  const items: T[] = [];
  const next: Synced = {};
  for (const item of local) {
    if (deleted.has(item.id)) continue;
    const other = remote.get(item.id);
    remote.delete(item.id);
    if (item.temporary) { items.push(item); continue; }
    const changed = synced[item.id] !== signature(item);
    if (!other) {
      // Já sincronizado, sem mudanças e sumiu da nuvem: foi excluído em outro aparelho.
      if (changed) items.push(item);
      continue;
    }
    if (changed && (item.updatedAt || 0) >= (other.updatedAt || 0)) {
      items.push(item);
      if (synced[item.id]) next[item.id] = synced[item.id];
    } else { items.push(other); next[other.id] = signature(other); }
  }
  for (const other of remote.values()) { items.push(other); next[other.id] = signature(other); }
  return { items, synced: next };
}
