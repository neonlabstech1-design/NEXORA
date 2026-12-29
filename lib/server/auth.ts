import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { securityEvent } from './security-log';

const GOOGLE_KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let cached: { url: string; keys: JWTVerifyGetKey } | undefined;

function keys() {
  // Chaves de teste: só em endereço local e nunca na Vercel.
  const test = process.env.NEXORA_TEST_JWKS_URL;
  const url = test && !process.env.VERCEL && test.startsWith('http://127.0.0.1:') ? test : GOOGLE_KEYS;
  if (cached?.url !== url) cached = { url, keys: createRemoteJWKSet(new URL(url)) };
  return cached.keys;
}

const fail = (error: string, status: number) => (securityEvent('auth_rejected', { status }), Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } }));

/** Devolve o UID do Firebase ID Token, ou a resposta de erro. Cookies não identificam ninguém. */
export async function requireUser(request: Request): Promise<{ uid: string; authTime: number } | Response> {
  const project = (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)?.trim();
  if (!project) return fail('O login ainda não foi configurado neste site.', 503);
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.headers.get('authorization') || '')?.[1];
  if (!token) return fail('Entre com sua conta Google para usar este recurso.', 401);
  try {
    const { payload } = await jwtVerify(token, keys(), {
      algorithms: ['RS256'], issuer: 'https://securetoken.google.com/' + project, audience: project,
      requiredClaims: ['exp', 'iat', 'sub', 'auth_time'],
    });
    const now = Math.floor(Date.now() / 1000) + 60;
    if (!payload.sub || payload.sub.length > 128 || Number(payload.auth_time) > now || Number(payload.iat) > now) return fail('Sessão inválida. Entre novamente.', 401);
    return { uid: payload.sub, authTime: Number(payload.auth_time) };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'ERR_JWKS_TIMEOUT' || code === 'ERR_JOSE_GENERIC') return fail('Não foi possível validar o login agora.', 503);
    return fail('Sessão inválida ou expirada. Entre novamente.', 401);
  }
}
