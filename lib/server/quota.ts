import { reserve } from '../platform-store.mjs';
import { securityEvent } from './security-log';

const messages = {
  daily: 'Você atingiu o limite diário. Tente novamente amanhã.',
  rate: 'Muitos pedidos em pouco tempo. Aguarde um minuto.',
  parallel: 'Aguarde a solicitação anterior terminar.',
  global: 'O serviço atingiu o limite de segurança de hoje. Tente novamente amanhã.',
};
/** Sem armazenamento, nada pago é executado. */
export async function takeQuota(kind: 'chat' | 'tts' | 'stt', uid: string, units: number) {
  try {
    const result = await reserve(kind, uid, Math.ceil(units));
    if (result.ok) return result;
    securityEvent('quota_blocked', { uid, kind, reason: result.reason });
    return Response.json({ error: messages[result.reason] }, { status: 429 });
  } catch {
    console.error(JSON.stringify({ event: 'quota_storage_unavailable' }));
    return Response.json({ error: 'O controle de uso está indisponível. Tente novamente mais tarde.' }, { status: 503 });
  }
}
