let worker: Worker | undefined;
let sequence = 0;
const pending = new Map<number, { resolve: (blob: Blob) => void; reject: (error: Error) => void }>();
export function synthesize(text: string, voice: string, speed: number, signal: AbortSignal): Promise<Blob> {
  if (signal.aborted) return Promise.reject(new Error('Cancelado'));
  if (!worker) {
    worker = new Worker(new URL('./voice.worker.ts', import.meta.url));
    worker.onmessage = (event: MessageEvent<{ id: number; buffer?: ArrayBuffer; error?: boolean }>) => {
      const task = pending.get(event.data.id);
      if (!task) return;
      pending.delete(event.data.id);
      if (event.data.buffer) task.resolve(new Blob([event.data.buffer], { type: 'audio/wav' }));
      else task.reject(new Error('Não foi possível gerar a voz neural. Tente novamente.'));
    };
    worker.onerror = () => {
      worker?.terminate(); worker = undefined;
      for (const task of pending.values()) task.reject(new Error('Não foi possível iniciar a voz neural neste navegador.'));
      pending.clear();
    };
  }
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const abort = () => { pending.delete(id); reject(new Error('Cancelado')); };
    signal.addEventListener('abort', abort, { once: true });
    pending.set(id, {
      resolve: blob => { signal.removeEventListener('abort', abort); resolve(blob); },
      reject: error => { signal.removeEventListener('abort', abort); reject(error); },
    });
    worker!.postMessage({ id, text, voice, speed });
  });
}
