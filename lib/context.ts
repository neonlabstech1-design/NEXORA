/** Escolhe o que vai para o modelo. O histórico salvo nunca é alterado. */
export const MAX_LATEST_CHARS = 520_000;   // cinco anexos de 100 KB continuam cabendo
export const MAX_HISTORY_CHARS = 160_000;
export const MAX_MESSAGES = 120;
export const MAX_BODY_BYTES = 4_000_000;

export function fitContext<T>(messages: T[], size: (m: T) => number): { kept: T[]; omitted: number; tooBig: boolean } {
  if (!messages.length) return { kept: [], omitted: 0, tooBig: false };
  let total = size(messages[messages.length - 1]), start = messages.length - 1;
  if (total > MAX_LATEST_CHARS) return { kept: [], omitted: messages.length - 1, tooBig: true };
  while (start > 0 && messages.length - start < MAX_MESSAGES && total + size(messages[start - 1]) <= MAX_HISTORY_CHARS) total += size(messages[--start]);
  return { kept: messages.slice(start), omitted: start, tooBig: false };
}
