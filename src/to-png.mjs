// to-png.mjs — rasterize SVG to PNG (print-ready) using sharp.
//   node src/to-png.mjs dist/final_kaya.svg [--density 330] [--width 4000] [--out dist/]
// density 330 → ~330 dpi at the SVG's native size; --width forces an exact
// pixel width (renders above target, then downsamples for smooth edges).
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';

const argv = process.argv.slice(2);
const argVal = (name) => {
  const a = argv.find((x) => x.startsWith(`--${name}=`));
  if (a) return a.split('=').slice(1).join('=');
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : null;
};
const files = argv.filter((a) => a.endsWith('.svg'));
const DENSITY = Number(argVal('density') || 330);
const WIDTH = Number(argVal('width') || 0);
const OUT = argVal('out');

if (!files.length) {
  console.error('usage: node src/to-png.mjs <file.svg ...> [--density 330] [--width 4000] [--out <dir>]');
  process.exit(1);
}

for (const file of files) {
  let img = sharp(file, { density: WIDTH ? 400 : DENSITY });
  if (WIDTH) img = img.resize(WIDTH, null, { kernel: 'lanczos3' });
  const dir = OUT || path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, path.basename(file, '.svg') + (WIDTH ? `_${WIDTH}px.png` : '.png'));
  await img.png().toFile(out);
  const meta = await sharp(out).metadata();
  console.log(`${out}  ${meta.width}x${meta.height}  alpha=${meta.hasAlpha}`);
}
