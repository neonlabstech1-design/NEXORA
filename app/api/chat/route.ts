import { NextRequest } from 'next/server';
import { providerConfig, discoverModels } from '../../../lib/provider';
import { getSettings, reserveMessage, recordUsage } from '../../../lib/platform-store.mjs';
import { AUTO_MODEL, chooseModel } from '../../../lib/model-roles';
import { wellbeingInstruction } from '../../../lib/wellbeing';
import { companyContext } from '../../../lib/company';
import { providerError, requestCompletion } from '../../../lib/chat-provider';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  const config = providerConfig();
  const { key } = config;
  if (!key) return Response.json({ error: 'O serviço de IA está aguardando configuração do proprietário.' }, { status: 503 });
  const client = request.cookies.get('nexora-client')?.value;
  if (!client) return Response.json({ error: 'Recarregue a página para iniciar uma sessão.' }, { status: 400 });
  try {
    const { models, prices, visionModels } = await discoverModels(config);
    if (!models.length) return Response.json({ error: 'Nenhum modelo disponível no momento.' }, { status: 503 });
    const body = await request.json();
    if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 200)
      return Response.json({ error: 'Conversa inválida.' }, { status: 400 });
    const messages = body.messages.filter((m: { role?: string; content?: unknown }) =>
      (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m: { role: string; content: string; visuals?: unknown }) => ({
        role: m.role, text: m.content.slice(0, 150000),
        visuals: m.role === 'user' && Array.isArray(m.visuals) ? m.visuals.filter((v): v is string =>
          typeof v === 'string' && v.length <= 300000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v)).slice(0, 8) : [],
      }));
    if (!messages.length) return Response.json({ error: 'Conversa inválida.' }, { status: 400 });
    const settings = await getSettings();
    const fallback = models.includes(settings.defaultModel) ? settings.defaultModel : models[0];
    const hasVisual = messages.some((m: { visuals: string[] }) => m.visuals.length > 0);
    const prompt = messages.filter((m: { role: string }) => m.role === 'user').at(-1)?.text || '';
    let model = body.model === AUTO_MODEL ? chooseModel(models, visionModels, prompt, hasVisual, fallback) : models.includes(body.model) ? body.model : fallback;
    if (!model || (hasVisual && !visionModels.includes(model)))
      return Response.json({ error: 'Este modelo não aceita imagens. Selecione Nexora Automático ou um modelo de visão disponível.' }, { status: 400 });
    const messagesForProvider = messages.map((m: { role: string; text: string; visuals: string[] }) => ({
      role: m.role,
      content: m.visuals.length ? [
        { type: 'text', text: m.text || 'Descreva os quadros visuais fornecidos.' },
        ...m.visuals.map(url => ({ type: 'image_url', image_url: { url } })),
      ] : m.text,
    }));
    if (!await reserveMessage(client, model)) return Response.json({ error: 'Você atingiu o limite diário do seu plano. Tente novamente amanhã.' }, { status: 429 });
    const profile = typeof body.instructions === 'string' ? body.instructions.slice(0, 4000) : '';
    const detail = body.detail === 'concise' ? 'Prefira respostas concisas.' : body.detail === 'detailed' ? 'Explique com detalhes quando útil.' : '';
    const identity = 'Você é a assistente da plataforma Nexora AI. Seu nome de apresentação é Nexora AI. Quando perguntarem seu nome, apresente-se como Nexora AI. Se perguntarem sobre o modelo subjacente ou seu fornecedor, explique com honestidade o que souber, sem inventar a origem do modelo.';
    const wellbeing = wellbeingInstruction(messages.filter((m: { role: string }) => m.role === 'user').map((m: { text: string }) => m.text));
    const instruction = [detail, profile, identity, companyContext(), wellbeing].filter(Boolean).join('\n');
    const free = (id: string) => id === 'openrouter/free' || id.endsWith(':free');
    const backup = config.router && body.model === AUTO_MODEL && free(model)
      ? (hasVisual ? visionModels.find((id: string) => id !== model && free(id)) : model !== 'openrouter/free' && models.includes('openrouter/free') ? 'openrouter/free' : undefined)
      : undefined;
    let result: Awaited<ReturnType<typeof requestCompletion>>;
    try {
      result = await requestCompletion(config, model, [{ role: 'system', content: instruction }, ...messagesForProvider], request.signal, backup);
    } catch {
      return Response.json({ error: 'A solicitação foi interrompida.' }, { status: 499 });
    }
    if (!result.response?.body) {
      await recordUsage(model, null, settings.prices[model], false).catch(() => {});
      return Response.json({ error: providerError(result.status), providerStatus: result.status }, { status: result.status === 429 ? 429 : 502 });
    }
    model = result.model;
    const upstream = result.response;
    const reader = upstream.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '', usage: { input: number; output: number } | null = null, reportedCost: number | undefined, finalized = false, hasText = false, streamError = false;
    const finish = async (completed: boolean) => {
      if (finalized) return;
      finalized = true;
      await recordUsage(model, usage, settings.prices[model] || prices[model], completed && hasText && !streamError, reportedCost).catch(() => {});
    };
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { value, done } = await reader.read();
          if (done) { await finish(true); controller.close(); return; }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n'); buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            try {
              const event = JSON.parse(line.slice(5).trim());
              if (event.usage && Number.isFinite(event.usage.prompt_tokens) && Number.isFinite(event.usage.completion_tokens))
                usage = { input: event.usage.prompt_tokens, output: event.usage.completion_tokens };
              if (Number.isFinite(event.usage?.cost) && event.usage.cost >= 0) reportedCost = event.usage.cost;
              if (event.error || event.choices?.[0]?.error) streamError = true;
              if (event.choices?.[0]?.delta?.content) hasText = true;
            } catch { /* SSE control events */ }
          }
          controller.enqueue(value);
        } catch (error) { await finish(false); controller.error(error); }
      },
      async cancel() { await reader.cancel().catch(() => {}); await finish(false); },
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Nexora-Model': model } });
  } catch {
    return Response.json({ error: 'O serviço está temporariamente indisponível. Tente novamente mais tarde.' }, { status: 503 });
  }
}
