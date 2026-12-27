function loadMedia(element: HTMLMediaElement, event: string, action: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer); element.removeEventListener(event, ready); element.removeEventListener('error', failed);
      error ? reject(error) : resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error('Não foi possível ler o vídeo.'));
    const timer = setTimeout(() => finish(new Error('O vídeo demorou para carregar.')), 15000);
    element.addEventListener(event, ready, { once: true }); element.addEventListener('error', failed, { once: true });
    action();
  });
}
function capture(source: CanvasImageSource, width: number, height: number) {
  if (!width || !height) throw new Error('Mídia sem dimensões válidas.');
  const scale = Math.min(1, 512 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar a imagem.');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .65);
}
export async function visualFrames(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('image/')) {
      const image = new Image(); image.src = url; await image.decode();
      return [capture(image, image.naturalWidth, image.naturalHeight)];
    }
    const video = document.createElement('video'); video.preload = 'auto'; video.muted = true; video.playsInline = true;
    await loadMedia(video, 'loadeddata', () => { video.src = url; video.load(); });
    try {
      if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error('Duração de vídeo inválida.');
      const frames: string[] = [];
      for (const fraction of [.05, .35, .65, .9]) {
        const time = Math.min(video.duration - .001, video.duration * fraction);
        if (Math.abs(video.currentTime - time) > .001) await loadMedia(video, 'seeked', () => { video.currentTime = time; });
        frames.push(capture(video, video.videoWidth, video.videoHeight));
      }
      return frames;
    } finally { video.removeAttribute('src'); video.load(); }
  } finally { URL.revokeObjectURL(url); }
}
