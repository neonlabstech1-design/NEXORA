import { AutoTokenizer, StyleTextToSpeech2Model, Tensor } from '@huggingface/transformers';

const modelId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const voices = new Set(['pf_dora', 'pm_alex', 'pm_santa', 'af_heart', 'am_adam']);
type Engine = {
  tokenizer: Awaited<ReturnType<typeof AutoTokenizer.from_pretrained>>;
  model: Awaited<ReturnType<typeof StyleTextToSpeech2Model.from_pretrained>>;
  speech: { set_voice: (name: string) => number; synthesize_ipa: (text: string) => { code: number; ipa: string } };
};
let engine: Promise<Engine> | undefined;
const styles = new Map<string, Float32Array>();
function load() {
  if (!engine) engine = (async () => {
    const url = new URL('/voice-assets/espeak-ng.js', self.location.origin).href;
    const { default: create } = await import(/* webpackIgnore: true */ url);
    const mod = await create();
    const speech = new mod.eSpeakNGWorker();
    const [tokenizer, model] = await Promise.all([
      AutoTokenizer.from_pretrained(modelId),
      StyleTextToSpeech2Model.from_pretrained(modelId, { dtype: 'q8', device: 'wasm' }),
    ]);
    return { tokenizer, model, speech };
  })().catch(error => { engine = undefined; throw error; });
  return engine;
}
function wav(samples: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const str = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  str(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true); view.setUint32(28, 48000, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
  }
  return buffer;
}
async function generate(text: string, voice: string, speed: number) {
  if (!voices.has(voice)) throw new Error('Invalid voice');
  const { tokenizer, model, speech } = await load();
  const language = voice.startsWith('p') ? 'pt-br' : 'en-us';
  if (speech.set_voice(language) !== 0) throw new Error('Language unavailable');
  const result = speech.synthesize_ipa(text);
  if (result.code !== 0) throw new Error('Phonemes unavailable');
  const phonemes = result.ipa.replace(/_/g, '').replace(/\n+/g, ' ').trim();
  if (!phonemes) throw new Error('Empty phonemes');
  const { input_ids } = tokenizer(phonemes, { truncation: true });
  let style = styles.get(voice);
  if (!style) {
    const response = await fetch('/voice-assets/' + voice + '.bin');
    if (!response.ok) throw new Error('Voice unavailable');
    style = new Float32Array(await response.arrayBuffer()); styles.set(voice, style);
  }
  const offset = 256 * Math.min(Math.max(input_ids.dims.at(-1)! - 2, 0), 509);
  const output = await model({
    input_ids,
    style: new Tensor('float32', style.slice(offset, offset + 256), [1, 256]),
    speed: new Tensor('float32', [Math.max(.5, Math.min(2, speed))], [1]),
  });
  return wav(output.waveform.data as Float32Array);
}
let queue = Promise.resolve();
self.onmessage = (event: MessageEvent<{ id: number; text: string; voice: string; speed: number }>) => {
  const { id, text, voice, speed } = event.data;
  queue = queue.then(async () => {
    try {
      const buffer = await generate(text, voice, speed);
      self.postMessage({ id, buffer }, { transfer: [buffer] });
    } catch {
      self.postMessage({ id, error: true });
    }
  });
};
