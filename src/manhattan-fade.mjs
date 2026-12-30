// manhattan-fade.mjs — workflow (c): transparent-background board where the grid
// fades out CONTINUOUSLY along each line, based on the Manhattan distance
// (walking horizontally/vertically along grid lines) to the nearest stone.
// Designed for printing on physical products (colored backgrounds show through).
//
//   node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset slate --spans 0.6,1.6,3.2
//   node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset gold  --spans 3.3
//
// Options:
//   --preset slate|gold   line color + stone styling preset (default slate)
//   --spans a,b,c         fade spans in cells: lines are fully visible within
//                         --fade-full cells (default 1.5) of a stone, then fade
//                         linearly over <span> cells until invisible
//   --line #rrggbb        override the grid line color
//   --fade-full n         override the fully-visible radius (default 1.5)
import fs from 'node:fs';
import path from 'node:path';
import { parseSgfFile } from './sgf.mjs';

const argv = process.argv.slice(2);
const argVal = (name) => {
  const a = argv.find((x) => x.startsWith(`--${name}=`));
  if (a) return a.split('=').slice(1).join('=');
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : null;
};
const SGF = argVal('sgf');
const OUT = argVal('out') || '.';
if (!SGF) {
  console.error('usage: node src/manhattan-fade.mjs --sgf <file.sgf> [--out <dir>] [--preset slate|gold] [--spans 0.6,1.6] [--line #rrggbb] [--fade-full 1.5]');
  process.exit(1);
}
const PRESET = argVal('preset') || 'slate';
const SPANS = (argVal('spans') || '1.6').split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0);
const FADE_FULL = Number(argVal('fade-full') || 1.5);

const PRESETS = {
  slate: { // for dark/black product backgrounds
    line: '#8C9BAA',
    blackStroke: '#6F7C8B', whiteStroke: '#9AA6B4',
    shadow: null,
    gradB: ['#6E7175', '#2C2F33', '#0B0C0E', '#000000'],
    gradW: ['#FFFFFF', '#F7F5F0', '#E2DCCF', '#CFC7B6'],
    blackSheen: 0.4, whiteSheen: 0.7,
  },
  gold: { // for red product backgrounds (dark-gold lines, warm stones)
    line: '#A67B1E',
    blackStroke: '#0A0503', whiteStroke: '#B8A888',
    shadow: { fill: '#4A0A08', opacity: 0.4, dx: 1.6, dy: 2.4 },
    gradB: ['#5E4A3C', '#2A1E17', '#0E0806', '#050202'],
    gradW: ['#FFFDF6', '#F7F0DE', '#E6D9BC', '#D3C29E'],
    blackSheen: 0.5, whiteSheen: 0.85,
  },
};
const style = PRESETS[PRESET] || PRESETS.slate;
const LINE = argVal('line') || style.line;

const { stones } = parseSgfFile(SGF);
const SIZE = 19;
const CELL = 40;
const GRID = CELL * (SIZE - 1);
const MARGIN = 34;
const STONE_R = 19.1;
const STEP = 0.25; // gradient sampling step (cells)
const f = (n) => (Math.round(n * 100) / 100).toString();
const px = (x) => MARGIN + x * CELL;
const py = (y) => MARGIN + y * CELL; // y=0 is the TOP row

const stoneSet = stones.map((s) => [s.x, s.y]);
// Grid-walking distance to the nearest stone = Manhattan distance.
function nearestStoneDist(cx, cy) {
  let d = Infinity;
  for (const [sx, sy] of stoneSet) {
    const t = Math.abs(cx - sx) + Math.abs(cy - sy);
    if (t < d) d = t;
  }
  return d;
}

function buildSvg(span) {
  const fade = (d) => {
    if (d <= FADE_FULL) return 0.92;
    const o = 0.92 * (1 - (d - FADE_FULL) / span);
    return o <= 0.02 ? 0 : Math.round(o * 1000) / 1000;
  };
  // One continuous gradient per line: sample a stop every STEP cells.
  const stops = (fixed, horizontal) => {
    let s = '';
    for (let t = 0; t <= SIZE - 1 + 1e-9; t += STEP) {
      const tt = Math.min(t, SIZE - 1);
      const d = horizontal ? nearestStoneDist(tt, fixed) : nearestStoneDist(fixed, tt);
      s += `<stop offset="${f(tt / (SIZE - 1))}" stop-color="${LINE}" stop-opacity="${fade(d)}"/>`;
    }
    return s;
  };
  let defs = '', lines = '';
  for (let r = 0; r < SIZE; r++) {
    defs += `<linearGradient id="gH${r}" gradientUnits="userSpaceOnUse" x1="${f(px(0))}" y1="${f(py(r))}" x2="${f(px(SIZE - 1))}" y2="${f(py(r))}">${stops(r, true)}</linearGradient>`;
    lines += `<line x1="${f(px(0))}" y1="${f(py(r))}" x2="${f(px(SIZE - 1))}" y2="${f(py(r))}" stroke="url(#gH${r})" stroke-width="1.1"/>`;
  }
  for (let c = 0; c < SIZE; c++) {
    defs += `<linearGradient id="gV${c}" gradientUnits="userSpaceOnUse" x1="${f(px(c))}" y1="${f(py(0))}" x2="${f(px(c))}" y2="${f(py(SIZE - 1))}">${stops(c, false)}</linearGradient>`;
    lines += `<line x1="${f(px(c))}" y1="${f(py(0))}" x2="${f(px(c))}" y2="${f(py(SIZE - 1))}" stroke="url(#gV${c})" stroke-width="1.1"/>`;
  }
  let stars = '';
  for (const sx of [3, 9, 15]) for (const sy of [3, 9, 15]) {
    const op = fade(nearestStoneDist(sx, sy));
    if (op > 0) stars += `<circle cx="${f(px(sx))}" cy="${f(py(sy))}" r="3" fill="${LINE}" opacity="${op}"/>`;
  }
  let shadows = '', bodies = '';
  if (style.shadow) {
    for (const s of stones) {
      shadows += `<circle cx="${f(px(s.x) + style.shadow.dx)}" cy="${f(py(s.y) + style.shadow.dy)}" r="${f(STONE_R)}" fill="${style.shadow.fill}" opacity="${style.shadow.opacity}"/>`;
    }
  }
  for (const s of stones) {
    const cx = f(px(s.x)), cy = f(py(s.y));
    if (s.color === 'B') {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="url(#gradB)" stroke="${style.blackStroke}" stroke-width="1"/>`;
      bodies += `<ellipse cx="${f(px(s.x) - 6)}" cy="${f(py(s.y) - 7)}" rx="7.4" ry="5.2" fill="url(#sheenB)" opacity="${style.blackSheen}"/>`;
    } else {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="url(#gradW)" stroke="${style.whiteStroke}" stroke-width="1"/>`;
      bodies += `<ellipse cx="${f(px(s.x) - 6)}" cy="${f(py(s.y) - 7)}" rx="7.4" ry="5.2" fill="url(#sheenW)" opacity="${style.whiteSheen}"/>`;
    }
  }
  const W = GRID + MARGIN * 2;
  const [b1, b2, b3, b4] = style.gradB, w = style.gradW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">
<defs>
  <radialGradient id="gradB" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="${b1}"/><stop offset="34%" stop-color="${b2}"/>
    <stop offset="78%" stop-color="${b3}"/><stop offset="100%" stop-color="${b4}"/>
  </radialGradient>
  <radialGradient id="gradW" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="${w[0]}"/><stop offset="52%" stop-color="${w[1]}"/>
    <stop offset="86%" stop-color="${w[2]}"/><stop offset="100%" stop-color="${w[3]}"/>
  </radialGradient>
  <radialGradient id="sheenB" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="sheenW" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  ${defs}
</defs>
${lines}
${stars}
${shadows}${bodies}
</svg>`;
}

fs.mkdirSync(OUT, { recursive: true });
for (const span of SPANS) {
  const p = path.join(OUT, `fade_${PRESET}_${span}.svg`);
  fs.writeFileSync(p, buildSvg(span), 'utf8');
  console.log('written:', p);
}
