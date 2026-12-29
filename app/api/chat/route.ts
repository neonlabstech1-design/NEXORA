import { NextRequest } from 'next/server';
import { providerConfig, discoverModels } from '../../../lib/provider';
import { getSettings, recordUsage } from '../../../lib/platform-store.mjs';
import { AUTO_MODEL, chooseModel } from '../../../lib/model-roles';
import { wellbeingInstruction } from '../../../lib/wellbeing';
import { companyContext } from '../../../lib/company';
import { requireUser } from '../../../lib/server/auth';
import { takeQuota } from '../../../lib/server/quota';
import { readLimited } from '../../../lib/server/body';
import { fitContext, MAX_BODY_BYTES } from '../../../lib/context';
import { providerError, requestCompletion } from '../../../lib/chat-provider';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const config = providerConfig();
  const { key } = config;
  if (!key) return Response.json({ error: 'O serviço de IA está aguardando configuração do proprietário.' }, { status: 503 });
  let release = async () => {};
  let streaming = false;
  try {
    const { models, prices, visionModels } = await discoverModels(config);
    if (!models.length) return Response.json({ error: 'Nenhum modelo disponível no momento.' }, { status: 503 });
    const raw = await readLimited(request, MAX_BODY_BYTES);
    if (!raw) return Response.json({ error: 'A conversa enviada é grande demais. Use menos anexos ou imagens.' }, { status: 413 });
    let body;
    try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return Response.json({ error: 'Conversa inválida.' }, { status: 400 }); }
    if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 5000)
      return Response.json({ error: 'Conversa inválida.' }, { status: 400 });
    const all = body.messages.filter((m: { role?: string; content?: unknown }) =>
      (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m: { role: string; content: string; visuals?: unknown }) => ({
        role: m.role, text: m.content,
        visuals: m.role === 'user' && Array.isArray(m.visuals) ? m.visuals.filter((v): v is string =>
          typeof v === 'string' && v.length <= 300000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v)).slice(0, 8) : [],
      }));
    if (!all.length) return Response.json({ error: 'Conversa inválida.' }, { status: 400 });
    const fitted = fitContext<{ role: string; text: string; visuals: string[] }>(all, m => m.text.length);
    if (fitted.tooBig) return Response.json({ error: 'A mensagem é grande demais para ser processada. Divida o conteúdo.' }, { status: 413 });
    const messages = fitted.kept;
    let images = 8;
    for (let i = messages.length - 1; i >= 0; i--) { messages[i].visuals = messages[i].visuals.slice(0, images); images -= messages[i].visuals.length; }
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
    const profile = typeof body.instructions === 'string' ? body.instructions.slice(0, 4000) : '';
    const detail = body.detail === 'concise' ? 'Prefira respostas concisas.' : body.detail === 'detailed' ? 'Explique com detalhes quando útil.' : '';
    const identity = 'Você é a assistente da plataforma Nexora AI. Seu nome de apresentação é Nexora AI. Quando perguntarem seu nome, apresente-se como Nexora AI. Se perguntarem sobre o modelo subjacente ou seu fornecedor, explique com honestidade o que souber, sem inventar a origem do modelo.';
    const wellbeing = wellbeingInstruction(messages.filter((m: { role: string }) => m.role === 'user').map((m: { text: string }) => m.text));
    const instruction = [detail, profile, identity, companyContext(), wellbeing].filter(Boolean).join('\n');
    const free = (id: string) => id === 'openrouter/free' || id.endsWith(':free');
    const backup = config.router && body.model === AUTO_MODEL && free(model)
      ? (hasVisual ? visionModels.find((id: string) => id !== model && free(id)) : model !== 'openrouter/free' && models.includes('openrouter/free') ? 'openrouter/free' : undefined)
      : undefined;
    const units = instruction.length + messages.reduce((n, m) => n + m.text.length + m.visuals.length * 4000, 0);
    const quota = await takeQuota('chat', user.uid, units);
    if (quota instanceof Response) return quota;
    release = quota.release;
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
      await release();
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
    streaming = true;
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Nexora-Model': model, 'X-Nexora-Omitted': String(fitted.omitted) } });
  } catch {
    return Response.json({ error: 'O serviço está temporariamente indisponível. Tente novamente mais tarde.' }, { status: 503 });
  } finally {
    if (!streaming) await release();
  }
}
