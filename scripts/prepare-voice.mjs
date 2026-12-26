import { mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
const dest = 'public/voice-assets';
await mkdir(dest, { recursive: true });
for (const file of ['espeak-ng.js', 'espeak-ng.data', 'COPYING']) {
  await copyFile(join('node_modules/@echogarden/espeak-ng-emscripten', file), join(dest, file));
}
for (const voice of ['pf_dora', 'pm_alex', 'pm_santa', 'af_heart', 'am_adam']) {
  await copyFile(join('node_modules/kokoro-js/voices', voice + '.bin'), join(dest, voice + '.bin'));
}
