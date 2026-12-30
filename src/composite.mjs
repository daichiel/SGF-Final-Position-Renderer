// composite.mjs — overlay a board SVG onto a product photo to preview mockups.
//   node src/composite.mjs --photo product.png --svg board.svg [--svg board2.svg ...] \
//       --width 690 --left 218 --top 330 --out mockups/
// --width/--left/--top are pixel geometry of the board on the photo.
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
const argAll = (name) => {
  const out = [];
  argv.forEach((a, i) => { if (a === `--${name}`) out.push(argv[i + 1]); });
  return out;
};

const PHOTO = argVal('photo');
const svgs = argAll('svg');
const WIDTH = Number(argVal('width') || 0);
const LEFT = Number(argVal('left') || 0);
const TOP = Number(argVal('top') || 0);
const OUT = argVal('out') || '.';

if (!PHOTO || !svgs.length || !WIDTH) {
  console.error('usage: node src/composite.mjs --photo <product.png> --svg <board.svg> [--svg ...] --width <px> --left <px> --top <px> [--out <dir>]');
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
for (const svg of svgs) {
  const board = await sharp(svg, { density: 300 }).png().toBuffer();
  const resized = await sharp(board).resize(WIDTH, WIDTH).png().toBuffer();
  const out = path.join(OUT, `mockup_${path.basename(svg, '.svg')}.png`);
  await sharp(PHOTO).composite([{ input: resized, left: LEFT, top: TOP }]).png().toFile(out);
  console.log('written:', out);
}
