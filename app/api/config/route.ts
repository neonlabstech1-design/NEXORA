import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { providerConfig } from '../../../lib/provider';
import { getSettings, storageMode } from '../../../lib/platform-store.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const { key, base, models } = providerConfig();
  const client = request.cookies.get('nexora-client')?.value || randomUUID();
  let result = { configured: !!key, models: [] as string[], defaultModel: '', unavailable: false };
  if (key) {
    try {
      if (storageMode() === 'unconfigured') throw new Error('Storage not configured');
      const [settings, response] = await Promise.all([
        getSettings(),
        fetch(base + '/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(8000), cache: 'no-store' }),
      ]);
      if (!response.ok) throw new Error('Provider unavailable');
      const data = await response.json();
      const available = new Set<string>((data.data || []).map((m: { id: string }) => m.id));
      const selected = models.filter(m => available.has(m));
      result = { configured: true, models: selected, defaultModel: selected.includes(settings.defaultModel) ? settings.defaultModel : selected[0] || '', unavailable: !selected.length };
    } catch { result.unavailable = true; }
  }
  const response = NextResponse.json({ ...result, client });
  if (!request.cookies.get('nexora-client')) response.cookies.set('nexora-client', client, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !!process.env.VERCEL, maxAge: 31536000, path: '/' });
  return response;
}
