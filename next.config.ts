import type { NextConfig } from 'next';
const dev = process.env.NODE_ENV !== 'production';
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
const csp = [
  "default-src 'self'",
  // O Next injeta scripts inline; apis.google.com é usado pelo login com popup.
  "script-src 'self' 'unsafe-inline' https://apis.google.com" + (dev ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "img-src 'self' data: blob: https:", "media-src 'self' data: blob:", "worker-src 'self' blob:",
  "connect-src 'self' https://*.googleapis.com" + (dev ? ' ws:' : ''),
  "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com" + (authDomain ? ' https://' + authDomain : ''),
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
const config: NextConfig = {
  reactStrictMode: true, devIndicators: false, poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), microphone=(self)' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    ] }];
  },
};
export default config;
