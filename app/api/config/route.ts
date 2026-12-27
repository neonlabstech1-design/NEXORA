import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { providerConfig, discoverModels } from '../../../lib/provider';
import { getSettings } from '../../../lib/platform-store.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const config = providerConfig();
  const { key } = config;
  const client = request.cookies.get('nexora-client')?.value || randomUUID();
  let result = { configured: !!key, models: [] as string[], visionModels: [] as string[], defaultModel: '', unavailable: false };
  if (key) {
    try {
      const [settings, { models: selected, visionModels }] = await Promise.all([getSettings(), discoverModels(config)]);
      result = { configured: true, models: selected, visionModels, defaultModel: selected.includes(settings.defaultModel) ? settings.defaultModel : selected[0] || '', unavailable: !selected.length };
    } catch { result.unavailable = true; }
  }
  const response = NextResponse.json({ ...result, client });
  if (!request.cookies.get('nexora-client')) response.cookies.set('nexora-client', client, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !!process.env.VERCEL, maxAge: 31536000, path: '/' });
  return response;
}
