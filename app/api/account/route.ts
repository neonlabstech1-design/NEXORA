import { NextRequest } from 'next/server';
import { requireUser } from '../../../lib/server/auth';
import { securityEvent } from '../../../lib/server/security-log';
import { forgetUser } from '../../../lib/platform-store.mjs';
export const runtime = 'nodejs';

/** Remove o UID dos registros do servidor. Exige login feito há poucos minutos. */
export async function DELETE(request: NextRequest) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (Date.now() / 1000 - user.authTime > 300) return Response.json({ error: 'Confirme seu login novamente para excluir a conta.' }, { status: 401 });
  try {
    await forgetUser(user.uid);
    securityEvent('account_forgotten', { uid: user.uid });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: 'Não foi possível concluir agora. Nada foi apagado.' }, { status: 503 });
  }
}
