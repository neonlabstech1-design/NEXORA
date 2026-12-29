import { NextResponse } from 'next/server';
import { providerConfig, discoverModels } from '../../../lib/provider';
import { getSettings } from '../../../lib/platform-store.mjs';
export const dynamic = 'force-dynamic';
export async function GET() {
  const config = providerConfig();
  const { key } = config;
  let result = { configured: !!key, models: [] as string[], visionModels: [] as string[], defaultModel: '', unavailable: false };
  if (key) {
    try {
      const [settings, { models: selected, visionModels }] = await Promise.all([getSettings(), discoverModels(config)]);
      result = { configured: true, models: selected, visionModels, defaultModel: selected.includes(settings.defaultModel) ? settings.defaultModel : selected[0] || '', unavailable: !selected.length };
    } catch { result.unavailable = true; }
  }
  // Somente leitura e público: não cria identidade nem consome recurso pago.
  return NextResponse.json(result);
}
