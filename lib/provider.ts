export function providerConfig() {
  const key = process.env.OPENAI_API_KEY?.trim();
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const models = [...new Set((process.env.OPENAI_MODELS || process.env.OPENAI_MODEL || 'gpt-4o-mini').split(',').map(x => x.trim()).filter(Boolean))];
  return { key, base, models };
}
