export function providerConfig() {
  const routerKey = process.env.OPENROUTER_API_KEY?.trim();
  const legacyKey = process.env.OPENAI_API_KEY?.trim();
  const router = !!routerKey || !legacyKey;
  const key = router ? routerKey : legacyKey;
  const base = (router ? 'https://openrouter.ai/api/v1' : (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1')).replace(/\/+$/, '');
  const selection = (router ? process.env.OPENROUTER_MODELS || 'free' : process.env.OPENAI_MODELS || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  return { key, base, router, selection };
}

/** @type {Map<string, {expires:number, value:Awaited<ReturnType<typeof loadCatalog>>}>} */
const cache = new Map();

/** @param {ReturnType<typeof providerConfig>} config */
async function loadCatalog(config) {
  const response = await fetch(config.base + '/models', {
    headers: config.key ? { Authorization: 'Bearer ' + config.key } : {},
    signal: AbortSignal.timeout(10000), cache: 'no-store',
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const data = await response.json();
  if (!Array.isArray(data.data)) throw new Error('Invalid catalog');
  /** @type {Record<string, {input:number, output:number}>} */
  const prices = {};
  const rows = data.data.filter((/** @type {any} */ m) => typeof m.id === 'string' &&
    (!config.router || !m.architecture?.output_modalities || m.architecture.output_modalities.includes('text')));
  for (const m of rows) {
    const input = Number(m.pricing?.prompt), output = Number(m.pricing?.completion);
    if (m.pricing?.prompt != null && m.pricing?.completion != null && Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0)
      prices[m.id] = { input: input * 1000000, output: output * 1000000 };
  }
  let ids = rows.map((/** @type {any} */ m) => /** @type {string} */ (m.id));
  if (config.router && config.selection === 'free') {
    ids = ['openrouter/free', ...ids.filter((/** @type {string} */ id) => id !== 'openrouter/free' && prices[id]?.input === 0 && prices[id]?.output === 0)];
    prices['openrouter/free'] = { input: 0, output: 0 };
  } else if (!(config.router && config.selection === 'all')) {
    const available = new Set(ids);
    ids = config.selection.split(',').map(s => s.trim()).filter(id => available.has(id));
  }
  const visionModels = rows.filter((/** @type {any} */ m) => m.architecture?.input_modalities?.includes('image') && ids.includes(m.id)).map((/** @type {any} */ m) => m.id);
  return { models: [...new Set(/** @type {string[]} */ (ids))], prices, visionModels: /** @type {string[]} */ (visionModels) };
}

/** @param {ReturnType<typeof providerConfig>} config */
export async function discoverModels(config) {
  const id = config.base + '|' + config.selection;
  const hit = cache.get(id);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await loadCatalog(config);
  cache.set(id, { expires: Date.now() + 300000, value });
  return value;
}
