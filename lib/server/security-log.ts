import { createHash } from 'node:crypto';
/** Registro para monitoramento: sem conteúdo, sem token, sem e-mail. O UID vai pseudonimizado. */
export function securityEvent(event: 'auth_rejected' | 'quota_blocked' | 'account_forgotten', data: { uid?: string; status?: number; kind?: string; reason?: string } = {}) {
  const { uid, ...rest } = data;
  console.warn(JSON.stringify({ security: event, ...rest, ...(uid ? { user: createHash('sha256').update(uid).digest('hex').slice(0, 12) } : {}) }));
}
