// render.mjs — render the final position of an SGF game record into themed SVG.
//
// Workflow (a): full-fidelity standalone images (filters allowed, best visual quality)
//   node src/render.mjs --sgf game.sgf --out dist/                 → final_<theme>.svg (move numbers, info bar)
//   node src/render.mjs --sgf game.sgf --out dist/ --pure          → final_<theme>_pure.svg (no numbers, no last-move mark)
//   node src/render.mjs --sgf game.sgf --out dist/ --pure --minimal→ final_paper_minimal.svg (board+stones only, square)
//   node src/render.mjs --sgf game.sgf --out dist/ --pure --bare   → final_paper_bare.svg (transparent bg, lines+stones only)
//
// Workflow (b): compatibility variants for Office (Word/EMF via LibreOffice) and Adobe Illustrator
//   --forword   no SVG filters, solid board color (Word/EMF safe)        → final_<theme>_forword.svg
//   --flat      no gradients, no opacity (lossless EMF conversion)       → final_<theme>_flat.svg
//   --hybrid    gradients kept, opacity pre-blended, solid base stones   → final_<theme>_hybrid.svg
//   --ai-fonts  full fidelity, cross-platform fonts (Arial/Microsoft YaHei)→ final_<theme>_ai-fonts.svg
//
// Options:
//   --only=kaya|ink|paper   render a single theme (default depends on variant)
import fs from 'node:fs';
import path from 'node:path';
import { parseSgfFile } from './sgf.mjs';

// ---------- CLI ----------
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
  console.error('usage: node src/render.mjs --sgf <file.sgf> [--out <dir>] [--pure] [--minimal] [--bare] [--forword] [--flat] [--hybrid] [--ai-fonts] [--only=kaya|ink|paper]');
  process.exit(1);
}
const PURE = argv.includes('--pure');
const MINIMAL = argv.includes('--minimal');
const BARE = argv.includes('--bare');
const FORWORD = argv.includes('--forword');
const FLAT = argv.includes('--flat');
const HYBRID = argv.includes('--hybrid');
const AI_FONTS = argv.includes('--ai-fonts');
const cjkFont = () => AI_FONTS ? `'Microsoft YaHei',Arial` : `'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif`;

// Pre-blend "foreground @ opacity" into an opaque color (EMF has no alpha channel).
function mix(bg, fg, a) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r1, g1, b1] = p(bg), [r2, g2, b2] = p(fg);
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(r1 * (1 - a) + r2 * a)}${h(g1 * (1 - a) + g2 * a)}${h(b1 * (1 - a) + b2 * a)}`;
}

// ---------- replay ----------
const { info, stones: boardStones } = parseSgfFile(SGF);
const { meta, size: SIZE, last } = info;
console.log(JSON.stringify(info, null, 1));

// ---------- geometry ----------
const CELL = 40;
const GRID = CELL * (SIZE - 1);
const BOARD_X = 22, BOARD_Y = 22;
const gx0 = 92, gy0 = 92;
const px = (x) => gx0 + x * CELL;
const py = (y) => gy0 + y * CELL; // y=0 is the TOP row (SGF convention)
const CANVAS_W = 904;
const CANVAS_H = 1096;
const STONE_R = 19.1;
const f = (n) => (Math.round(n * 100) / 100).toString();

function stoneNumberText(s, th) {
  const n = String(s.num);
  const size = n.length >= 3 ? 14 : (n.length === 2 ? 15.5 : 17);
  const fill = s.color === 'B' ? th.numOnBlack : th.numOnWhite;
  // Numeric offset for vertical centering — Word ignores `dominant-baseline`.
  return `<text x="${f(px(s.x))}" y="${f(py(s.y) + size * 0.35)}" font-size="${size}" font-weight="600" text-anchor="middle" font-family="${th.numFont}" fill="${fill}">${n}</text>`;
}

function gridLayer(th) {
  let o = '';
  for (let i = 0; i < SIZE; i++) {
    o += `<line x1="${f(gx0)}" y1="${f(gy0 + i * CELL)}" x2="${f(gx0 + GRID)}" y2="${f(gy0 + i * CELL)}" stroke="${th.grid}" stroke-width="${i === 0 || i === SIZE - 1 ? th.gridW * 1.35 : th.gridW}" stroke-linecap="round"/>`;
    o += `<line x1="${f(gx0 + i * CELL)}" y1="${f(gy0)}" x2="${f(gx0 + i * CELL)}" y2="${f(gy0 + GRID)}" stroke="${th.grid}" stroke-width="${i === 0 || i === SIZE - 1 ? th.gridW * 1.35 : th.gridW}" stroke-linecap="round"/>`;
  }
  const stars = SIZE === 19 ? [3, 9, 15] : [3, SIZE - 4 > 9 ? 9 : 3];
  for (const sx of stars) for (const sy of stars) {
    o += `<circle cx="${f(px(sx))}" cy="${f(py(sy))}" r="${th.starR}" fill="${th.grid}"/>`;
  }
  return o;
}

function coordLabels(th) {
  let o = '';
  const L = 'ABCDEFGHJKLMNOPQRST';
  const common = `font-family="${th.coordFont}" font-size="15" font-weight="500" text-anchor="middle" fill="${th.coord}" letter-spacing="0.5"`;
  for (let i = 0; i < SIZE; i++) {
    o += `<text x="${f(px(i))}" y="${f(gy0 - 34 + 15 * 0.35)}" ${common}>${L[i]}</text>`;
    o += `<text x="${f(px(i))}" y="${f(gy0 + GRID + 34 + 15 * 0.35)}" ${common}>${L[i]}</text>`;
    o += `<text x="${f(gx0 - 38)}" y="${f(py(i) + 15 * 0.35)}" ${common}>${SIZE - i}</text>`;
    o += `<text x="${f(gx0 + GRID + 38)}" y="${f(py(i) + 15 * 0.35)}" ${common}>${SIZE - i}</text>`;
  }
  return o;
}

function stonesLayer(th, list) {
  let shadows = '', bodies = '', nums = '';
  for (const s of list) {
    shadows += `<circle cx="${f(px(s.x) + th.shadowDx)}" cy="${f(py(s.y) + th.shadowDy)}" r="${f(STONE_R)}" fill="${th.shadow}" opacity="${th.shadowOp}"/>`;
  }
  for (const s of list) {
    const cx = f(px(s.x)), cy = f(py(s.y));
    if (s.color === 'B') {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="url(#gradB)" stroke="${th.blackEdge}" stroke-width="${th.edgeW}"/>`;
      if (th.blackSheen) bodies += `<ellipse cx="${f(px(s.x) - 6)}" cy="${f(py(s.y) - 7)}" rx="7.4" ry="5.2" fill="url(#sheenB)" opacity="${th.blackSheen}"/>`;
    } else {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="url(#gradW)" stroke="${th.whiteEdge}" stroke-width="${th.edgeW}"/>`;
      if (th.whiteSheen) bodies += `<ellipse cx="${f(px(s.x) - 6)}" cy="${f(py(s.y) - 7)}" rx="7.4" ry="5.2" fill="url(#sheenW)" opacity="${th.whiteSheen}"/>`;
    }
    if (!PURE) nums += stoneNumberText(s, th);
  }
  let mark = '';
  if (!PURE && th.lastMoveRing && last) {
    const cx = f(px(last.x)), cy = f(py(last.y));
    mark = `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R + 5)}" fill="none" stroke="${th.accent}" stroke-width="2.6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R + 8.5)}" fill="none" stroke="${th.accent}" stroke-width="1" opacity="0.5"/>`;
  }
  return `${shadows}${bodies}${nums}${mark}`;
}

// ---------- themes ----------
const THEMES = {
  kaya: {
    id: 'kaya', label: 'kaya',
    boardBg: 'url(#wood)',
    grid: '#4B3A26', gridW: 1.25, starR: 3.1,
    coord: '#5E4A32', coordFont: `'Helvetica Neue',Arial,sans-serif`,
    numFont: `'Helvetica Neue',Arial,sans-serif`,
    numOnBlack: '#F6EFDD', numOnWhite: '#7A4B1E',
    blackEdge: '#000000', whiteEdge: '#B9AE97', edgeW: 0.9,
    shadow: '#3A2A16', shadowDx: 1.8, shadowDy: 2.6, shadowOp: 0.42,
    blackSheen: 0.5, whiteSheen: 0.85, accent: '#C0392B', lastMoveRing: true,
    panel: '#F4E7CF', panelText: '#4A3A28', panelSub: '#8A6C46',
    canvas: '#FBF6EC',
  },
  ink: {
    id: 'ink', label: 'ink',
    boardBg: 'url(#slate)',
    grid: '#8C9BAA', gridW: 1.15, starR: 3.0,
    coord: '#A9B7C6', coordFont: `'Helvetica Neue',Arial,sans-serif`,
    numFont: `'Helvetica Neue',Arial,sans-serif`,
    numOnBlack: '#7FE3CE', numOnWhite: '#26313D',
    blackEdge: '#6F7C8B', whiteEdge: '#9AA6B4', edgeW: 1.0,
    shadow: '#000000', shadowDx: 1.6, shadowDy: 2.4, shadowOp: 0.55,
    blackSheen: 0.34, whiteSheen: 0.7, accent: '#E9A63B', lastMoveRing: true,
    panel: '#171B21', panelText: '#EAF0F6', panelSub: '#8A99A8',
    canvas: '#101418',
  },
  paper: {
    id: 'paper', label: 'paper',
    boardBg: 'url(#paperbg)',
    grid: '#23262B', gridW: 1.0, starR: 2.9,
    coord: '#3A3F46', coordFont: `'Helvetica Neue',Arial,sans-serif`,
    numFont: `'Helvetica Neue',Arial,sans-serif`,
    numOnBlack: '#FFFFFF', numOnWhite: '#15171A',
    blackEdge: '#0E1013', whiteEdge: '#23262B', edgeW: 1.35,
    shadow: '#6B6257', shadowDx: 1.2, shadowDy: 1.6, shadowOp: 0.2,
    blackSheen: 0, whiteSheen: 0, accent: '#B02E2E', lastMoveRing: true,
    panel: '#FFFCF5', panelText: '#22252A', panelSub: '#7C7365',
    canvas: '#F1E9DA',
  },
};

function svgDefs(th) {
  const common = `
  <radialGradient id="gradB" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="#6E7175"/><stop offset="34%" stop-color="#2C2F33"/>
    <stop offset="78%" stop-color="#0B0C0E"/><stop offset="100%" stop-color="#000000"/>
  </radialGradient>
  <radialGradient id="gradW" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="#FFFFFF"/><stop offset="52%" stop-color="#F7F5F0"/>
    <stop offset="86%" stop-color="#E2DCCF"/><stop offset="100%" stop-color="#CFC7B6"/>
  </radialGradient>
  <radialGradient id="sheenB" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="sheenW" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>`;
  const noFilters = FORWORD || AI_FONTS;
  if (th.id === 'kaya') return common + `
  <linearGradient id="wood" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#F0D39A"/><stop offset="38%" stop-color="#E7C586"/>
    <stop offset="70%" stop-color="#DDB671"/><stop offset="100%" stop-color="#D2A85F"/>
  </linearGradient>${noFilters ? '' : `
  <filter id="grain" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.008 0.9" numOctaves="3" seed="17" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.36  0 0 0 0 0.23  0 0 0 0 0.10  0 0 0 0.16 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>`}`;
  if (th.id === 'ink') return common + `
  <linearGradient id="slate" x1="10%" y1="0%" x2="90%" y2="100%">
    <stop offset="0%" stop-color="#2B323B"/><stop offset="46%" stop-color="#20262E"/>
    <stop offset="100%" stop-color="#161B21"/>
  </linearGradient>
  <radialGradient id="slateGlow" cx="30%" cy="18%" r="90%">
    <stop offset="0%" stop-color="#5A6C7E" stop-opacity="0.45"/>
    <stop offset="60%" stop-color="#2B323B" stop-opacity="0"/>
  </radialGradient>${noFilters ? '' : `
  <filter id="grain" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="4" seed="4" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.86  0 0 0 0 0.9  0 0 0 0 0.95  0 0 0 0.055 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>`}`;
  return common + `
  <linearGradient id="paperbg" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FDFBF4"/><stop offset="100%" stop-color="#F7F1E3"/>
  </linearGradient>${noFilters ? '' : `
  <filter id="grain" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="4" seed="9" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.28  0 0 0 0.075 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>`}`;
}

function boardSurface(th) {
  if (th.id === 'kaya') {
    let grain = '';
    for (let i = 0; i < 26; i++) {
      const y = 24 + i * 33.4 + (i % 3) * 5;
      const amp = 5 + (i % 5) * 2.6;
      grain += `<path d="M16 ${f(y)} C 220 ${f(y - amp)} 640 ${f(y + amp)} 888 ${f(y - amp * 0.6)}" fill="none" stroke="#A87C3E" stroke-opacity="${(0.05 + (i % 4) * 0.022).toFixed(3)}" stroke-width="${(0.7 + (i % 3) * 0.55).toFixed(2)}"/>`;
    }
    return `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="10" fill="${th.boardBg}"/>` +
      `<g opacity="0.95">${grain}</g>` +
      `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="46" rx="10" fill="#FFFFFF" opacity="0.10"/>`;
  }
  if (th.id === 'ink') {
    return `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="12" fill="${th.boardBg}"/>` +
      `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="12" fill="url(#slateGlow)"/>` +
      `<rect x="${BOARD_X + 10}" y="${BOARD_Y + 10}" width="840" height="840" rx="8" fill="none" stroke="#6C7C8C" stroke-opacity="0.22" stroke-width="1"/>`;
  }
  return `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="4" fill="${FORWORD ? '#FAF5E7' : th.boardBg}"/>` +
    `<rect x="${BOARD_X + 7}" y="${BOARD_Y + 7}" width="846" height="846" fill="none" stroke="#22252A" stroke-width="1.6"/>` +
    `<rect x="${BOARD_X + 12}" y="${BOARD_Y + 12}" width="836" height="836" fill="none" stroke="#22252A" stroke-width="0.6" stroke-opacity="0.55"/>`;
}

function captionText(th, flat) {
  const y0 = 900;
  const L = 'ABCDEFGHJKLMNOPQRST';
  const pb = meta.PB || '黑方', pw = meta.PW || '白方';
  const line1 = `${pb}（黑） — ${pw}（白）`;
  const line2 = `终局图 · 共 ${info.totalMoves} 手 · ${SIZE}路 · 规则 ${meta.RU === 'cn' ? '中国规则' : meta.RU || '—'} · 贴目 ${meta.KM || '—'}`;
  const line3 = `盘面黑 ${info.blackOnBoard} 子 / 白 ${info.whiteOnBoard} 子 · 黑提 ${info.capturedByBlack} 子 / 白提 ${info.capturedByWhite} 子 · 最后一手 ${L[last.x]}${SIZE - last.y}（${last.color === 'B' ? '黑' : '白'} ${last.num}）`;
  const dateLine = meta.DT ? `对局日期 ${meta.DT}` : '';
  const ev = meta.EV || '';
  const latinFont = AI_FONTS ? 'Arial' : `'Helvetica Neue',Arial,sans-serif`;
  return `
  <g>
    <rect x="22" y="${y0}" width="860" height="176" rx="10" fill="${th.panel}"/>
    <line x1="52" y1="${y0 + 8}" x2="52" y2="${y0 + 168}" stroke="${th.accent}" stroke-width="3.4" stroke-linecap="round"/>
    <text x="72" y="${y0 + 50}" font-family="${cjkFont()}" font-size="27" font-weight="600" fill="${th.panelText}">${line1}</text>
    <text x="72" y="${y0 + 88}" font-family="${cjkFont()}" font-size="17.5" fill="${th.panelSub}">${line2}</text>
    <text x="72" y="${y0 + 116}" font-family="${cjkFont()}" font-size="15" fill="${th.panelSub}">${line3}</text>
    ${ev ? `<text x="72" y="${y0 + 144}" font-family="${cjkFont()}" font-size="14.5" fill="${th.panelSub}"${flat ? '' : ' opacity="0.9"'}>${ev}${dateLine ? ' · ' + dateLine : ''}</text>` : ''}
    <text x="862" y="${y0 + 144}" text-anchor="end" font-family="${latinFont}" font-size="13" letter-spacing="2.4" fill="${th.panelSub}"${flat ? '' : ' opacity="0.8"'}>FINAL POSITION</text>
  </g>`;
}

// (a) full-fidelity builder
function buildSvg(th) {
  const grainTarget = (FORWORD || AI_FONTS) ? '' : `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="10" fill="#888" filter="url(#grain)"/>`;
  const H = (MINIMAL || BARE) ? 904 : CANVAS_H;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${H}" viewBox="0 0 ${CANVAS_W} ${H}" font-family="${AI_FONTS ? 'Arial' : "'Helvetica Neue',Arial,sans-serif"}">
<defs>${svgDefs(th)}</defs>
${BARE ? '' : `<rect width="${CANVAS_W}" height="${H}" fill="${th.canvas}"/>`}
${BARE ? '' : boardSurface(th)}
${BARE ? '' : grainTarget}
${(MINIMAL || BARE) ? '' : coordLabels(th)}
${gridLayer(th)}
${stonesLayer(th, boardStones)}
${(MINIMAL || BARE) ? '' : captionText(th, false)}
</svg>`;
}

// (b) flat builder: no gradients, no opacity — lossless EMF conversion
function buildFlatSvg(th) {
  const boardColor = { kaya: '#E3C07E', paper: '#FAF5E7', ink: '#20262E' }[th.id] || '#E3C07E';
  const shadow = mix(boardColor, th.shadow, th.shadowOp);
  const blackBody = '#1E2126', blackHi = mix(blackBody, '#FFFFFF', 0.22);
  const whiteBody = '#F6F4EF';
  let surface = `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="10" fill="${boardColor}"/>`;
  if (th.id === 'kaya') {
    for (let i = 0; i < 26; i++) {
      const y = 24 + i * 33.4 + (i % 3) * 5;
      const amp = 5 + (i % 5) * 2.6;
      const a = 0.05 + (i % 4) * 0.022;
      surface += `<path d="M16 ${f(y)} C 220 ${f(y - amp)} 640 ${f(y + amp)} 888 ${f(y - amp * 0.6)}" fill="none" stroke="${mix(boardColor, '#A87C3E', a)}" stroke-width="${(0.7 + (i % 3) * 0.55).toFixed(2)}"/>`;
    }
    surface += `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="46" rx="10" fill="${mix(boardColor, '#FFFFFF', 0.10)}"/>`;
  } else if (th.id === 'paper') {
    surface += `<rect x="${BOARD_X + 7}" y="${BOARD_Y + 7}" width="846" height="846" fill="none" stroke="#22252A" stroke-width="1.6"/>` +
      `<rect x="${BOARD_X + 12}" y="${BOARD_Y + 12}" width="836" height="836" fill="none" stroke="#22252A" stroke-width="0.6"/>`;
  }
  let shadows = '', bodies = '', nums = '';
  for (const s of boardStones) {
    shadows += `<circle cx="${f(px(s.x) + th.shadowDx)}" cy="${f(py(s.y) + th.shadowDy)}" r="${f(STONE_R)}" fill="${shadow}"/>`;
  }
  for (const s of boardStones) {
    const cx = f(px(s.x)), cy = f(py(s.y));
    if (s.color === 'B') {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="${blackBody}" stroke="${th.blackEdge}" stroke-width="${th.edgeW}"/>`;
      bodies += `<ellipse cx="${f(px(s.x) - 6)}" cy="${f(py(s.y) - 7)}" rx="7.4" ry="5.2" fill="${blackHi}"/>`;
    } else {
      bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="${whiteBody}" stroke="${th.whiteEdge}" stroke-width="${th.edgeW}"/>`;
    }
    nums += stoneNumberText(s, th);
  }
  let ring = '';
  if (th.lastMoveRing && last) {
    ring = `<circle cx="${f(px(last.x))}" cy="${f(py(last.y))}" r="${f(STONE_R + 5)}" fill="none" stroke="${th.accent}" stroke-width="2.6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" font-family="'Helvetica Neue',Arial,sans-serif">
<rect width="${CANVAS_W}" height="${CANVAS_H}" fill="${th.canvas}"/>
${surface}
${coordLabels(th)}
${gridLayer(th)}
${shadows}${bodies}${nums}${ring}
${captionText(th, true)}
</svg>`;
}

// (b) hybrid builder: gradients kept, opacity pre-blended, solid base under gradient stones
function buildHybridSvg(th) {
  const boardMid = { kaya: '#E3C07E', paper: '#FAF5E7', ink: '#20262E' }[th.id] || '#E3C07E';
  const shadow = mix(boardMid, th.shadow, th.shadowOp);
  let surface = `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="860" rx="10" fill="${th.id === 'paper' ? '#FAF5E7' : th.boardBg}"/>`;
  if (th.id === 'kaya') {
    for (let i = 0; i < 26; i++) {
      const y = 24 + i * 33.4 + (i % 3) * 5;
      const amp = 5 + (i % 5) * 2.6;
      const a = 0.05 + (i % 4) * 0.022;
      surface += `<path d="M16 ${f(y)} C 220 ${f(y - amp)} 640 ${f(y + amp)} 888 ${f(y - amp * 0.6)}" fill="none" stroke="${mix(boardMid, '#A87C3E', a)}" stroke-width="${(0.7 + (i % 3) * 0.55).toFixed(2)}"/>`;
    }
    surface += `<rect x="${BOARD_X}" y="${BOARD_Y}" width="860" height="46" rx="10" fill="${mix(boardMid, '#FFFFFF', 0.10)}"/>`;
  } else if (th.id === 'paper') {
    surface += `<rect x="${BOARD_X + 7}" y="${BOARD_Y + 7}" width="846" height="846" fill="none" stroke="#22252A" stroke-width="1.6"/>` +
      `<rect x="${BOARD_X + 12}" y="${BOARD_Y + 12}" width="836" height="836" fill="none" stroke="#22252A" stroke-width="0.6"/>`;
  }
  let shadows = '', bases = '', bodies = '', nums = '';
  for (const s of boardStones) {
    shadows += `<circle cx="${f(px(s.x) + th.shadowDx)}" cy="${f(py(s.y) + th.shadowDy)}" r="${f(STONE_R)}" fill="${shadow}"/>`;
  }
  for (const s of boardStones) {
    const cx = f(px(s.x)), cy = f(py(s.y));
    const base = s.color === 'B' ? '#1E2126' : '#F6F4EF';
    const grad = s.color === 'B' ? 'url(#gradB)' : 'url(#gradW)';
    const edge = s.color === 'B' ? th.blackEdge : th.whiteEdge;
    bases += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="${base}"/>`;
    bodies += `<circle cx="${cx}" cy="${cy}" r="${f(STONE_R)}" fill="${grad}" stroke="${edge}" stroke-width="${th.edgeW}"/>`;
    nums += stoneNumberText(s, th);
  }
  let ring = '';
  if (th.lastMoveRing && last) {
    ring = `<circle cx="${f(px(last.x))}" cy="${f(py(last.y))}" r="${f(STONE_R + 5)}" fill="none" stroke="${th.accent}" stroke-width="2.6"/>`;
  }
  // NOTE: the wood gradient runs vertically here on purpose.
  // EMF (Windows GDI) only supports horizontal/vertical gradient fills;
  // a diagonal linearGradient gets approximated with visible banding artifacts.
  const defs = `
  <linearGradient id="wood" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#F0D39A"/><stop offset="38%" stop-color="#E7C586"/>
    <stop offset="70%" stop-color="#DDB671"/><stop offset="100%" stop-color="#D2A85F"/>
  </linearGradient>
  <radialGradient id="gradB" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="#6E7175"/><stop offset="34%" stop-color="#2C2F33"/>
    <stop offset="78%" stop-color="#0B0C0E"/><stop offset="100%" stop-color="#000000"/>
  </radialGradient>
  <radialGradient id="gradW" cx="34%" cy="30%" r="86%">
    <stop offset="0%" stop-color="#FFFFFF"/><stop offset="52%" stop-color="#F7F5F0"/>
    <stop offset="86%" stop-color="#E2DCCF"/><stop offset="100%" stop-color="#CFC7B6"/>
  </radialGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" font-family="${AI_FONTS ? 'Arial' : "'Helvetica Neue',Arial,sans-serif"}">
<defs>${defs}</defs>
<rect width="${CANVAS_W}" height="${CANVAS_H}" fill="${th.canvas}"/>
${surface}
${coordLabels(th)}
${gridLayer(th)}
${shadows}${bases}${bodies}${nums}${ring}
${captionText(th, true)}
</svg>`;
}

// ---------- output ----------
const only = argVal('only');
const themeKeys =
  AI_FONTS ? [only || 'kaya'] :
  FLAT ? [only || 'kaya'] :
  HYBRID ? [only || 'kaya'] :
  (MINIMAL || BARE) ? ['paper'] :
  FORWORD ? [only || 'paper'] :
  (only ? [only] : Object.keys(THEMES));

fs.mkdirSync(OUT, { recursive: true });
const written = [];
for (const k of themeKeys) {
  const name =
    AI_FONTS ? `final_${k}_ai-fonts.svg` :
    FLAT ? `final_${k}_flat.svg` :
    HYBRID ? `final_${k}_hybrid.svg` :
    FORWORD ? `final_${k}_forword.svg` :
    BARE ? `final_${k}_bare.svg` :
    MINIMAL ? `final_${k}_minimal.svg` :
    (PURE ? `final_${k}_pure.svg` : `final_${k}.svg`);
  const th = AI_FONTS ? { ...THEMES[k], coordFont: 'Arial', numFont: 'Arial' } : THEMES[k];
  const svg = FLAT ? buildFlatSvg(th) : HYBRID ? buildHybridSvg(th) : buildSvg(th);
  const p = path.join(OUT, name);
  fs.writeFileSync(p, svg, 'utf8');
  written.push(p);
}
console.log(written.join('\n'));
