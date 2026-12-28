import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';

const entry = path.resolve('src/index.ts');
const frames = process.argv[2].split(',').map(Number);
const outPrefix = process.argv[3] || 'out/stills/s_';
const browserExecutable = '/opt/pw-browsers/chromium';
const serveUrl = await bundle({entryPoint: entry});
const composition = await selectComposition({serveUrl, id: 'Petkovic', browserExecutable, chromiumOptions: {gl: 'angle'}});
for (const f of frames) {
  await renderStill({composition, serveUrl, output: `${outPrefix}${f}.png`, frame: f, imageFormat: 'png', browserExecutable, chromiumOptions: {gl: 'angle'}});
  console.log('still', f);
}
