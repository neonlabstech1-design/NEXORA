import type { providerConfig } from './provider';

type Config = ReturnType<typeof providerConfig>;
type Result = { response?: Response; model: string; status: number };
export function providerError(status: number) {
  if (status === 401 || status === 403) return 'O provedor não autorizou a solicitação. O proprietário deve verificar a configuração do serviço.';
  if (status === 402) return 'O provedor informou saldo insuficiente. O proprietário deve verificar os créditos.';
  if (status === 429) return 'O provedor atingiu o limite de solicitações. Aguarde e tente novamente.';
  if (status === 400 || status === 422) return 'O provedor não aceitou os parâmetros desta conversa. Tente outro modelo.';
  if (status === 404) return 'O modelo selecionado não está disponível no provedor. Escolha outro modelo.';
  return 'O provedor de IA não respondeu corretamente. Tente novamente em instantes.';
}
export async function requestCompletion(config: Config, model: string, messages: unknown[], signal: AbortSignal,
  fallback?: string): Promise<Result> {
  const candidates = fallback && fallback !== model ? [model, fallback] : [model];
  let status = 502;
  for (const candidate of candidates) {
    if (signal.aborted) throw new Error('Request cancelled');
    try {
      const response = await fetch(config.base + '/chat/completions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: candidate, stream: true, max_tokens: Number(process.env.CHAT_MAX_OUTPUT_TOKENS) || 8192,
          ...(!config.router && process.env.OPENAI_STREAM_USAGE !== 'false' ? { stream_options: { include_usage: true } } : {}),
          messages,
        }),
        signal, cache: 'no-store',
      });
      if (response.ok && response.body) return { response, model: candidate, status: 200 };
      status = response.ok ? 502 : response.status;
      await response.body?.cancel().catch(() => {});
    } catch {
      if (signal.aborted) throw new Error('Request cancelled');
      status = 502;
    }
    console.warn(JSON.stringify({ event: 'ai_upstream_failed', status, model: candidate }));
    if (![404, 408, 429, 500, 502, 503, 504].includes(status)) break;
  }
  return { model, status };
}
