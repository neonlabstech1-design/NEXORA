const number = (name, fallback) => { const v = Number(process.env[name]); return process.env[name] && Number.isFinite(v) && v >= 0 ? v : fallback; };

/** Tetos de segurança (não são os planos comerciais). Todos ajustáveis por variável de ambiente. */
export function limits(kind) {
  const table = {
    // unidades: chat = caracteres de entrada; tts = caracteres; stt = bytes de áudio
    chat: { perMinute: number('LIMIT_CHAT_PER_MINUTE', 12), parallel: number('LIMIT_CHAT_PARALLEL', 2), userUnits: number('LIMIT_CHAT_DAILY_CHARS', 3_000_000), globalRequests: number('LIMIT_CHAT_GLOBAL_REQUESTS', 2000), globalUnits: number('LIMIT_CHAT_GLOBAL_CHARS', 30_000_000) },
    tts: { perMinute: number('LIMIT_TTS_PER_MINUTE', 30), parallel: number('LIMIT_TTS_PARALLEL', 6), userUnits: number('LIMIT_TTS_DAILY_CHARS', 40_000), globalRequests: number('LIMIT_TTS_GLOBAL_REQUESTS', 3000), globalUnits: number('LIMIT_TTS_GLOBAL_CHARS', 300_000) },
    stt: { perMinute: number('LIMIT_STT_PER_MINUTE', 20), parallel: number('LIMIT_STT_PARALLEL', 2), userUnits: number('LIMIT_STT_DAILY_BYTES', 30_000_000), globalRequests: number('LIMIT_STT_GLOBAL_REQUESTS', 3000), globalUnits: number('LIMIT_STT_GLOBAL_BYTES', 300_000_000) },
  };
  return table[kind];
}
