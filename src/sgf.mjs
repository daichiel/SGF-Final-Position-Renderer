// sgf.mjs — minimal SGF (Go game record) parser + replay engine.
// Parses an SGF file, replays the main variation with captures,
// and returns the final board position plus game metadata.
//
// Coordinates: x = column 0..size-1 (left→right, SGF letter a..s),
//              y = row    0..size-1 (top→bottom; SGF row letter 'a' is the TOP row).
import fs from 'node:fs';

// Strict property scanner: never mistakes PB/PW/AB etc. for moves.
function scanProperties(text) {
  const props = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === ';' || ch === '(' || ch === ')' || /\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < text.length && /[A-Za-z]/.test(text[j])) j++;
      const type = text.slice(i, j).toUpperCase();
      if (text[j] === '[') {
        let k = j + 1, value = '', depth = 1;
        while (k < text.length && depth > 0) {
          if (text[k] === '[') { depth++; if (depth > 1) value += '['; }
          else if (text[k] === ']') { depth--; if (depth > 0) value += ']'; }
          else if (text[k] === '\\') { k++; if (k < text.length) value += text[k]; }
          else value += text[k];
          k++;
        }
        props.push({ type, value });
        i = k; continue;
      }
      i = j; continue;
    }
    i++;
  }
  return props;
}

const LETTERS = 'abcdefghijklmnopqrst'; // SGF coordinates run a..s with no skipped letter

export function parseSgfFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const props = scanProperties(raw);
  const moves = [];
  const meta = {};
  for (const p of props) {
    if (p.type === 'B' || p.type === 'W') moves.push({ color: p.type, pt: p.value });
    else meta[p.type] = p.value;
  }
  const size = Number(meta.SZ || 19);
  const xy = (pt) => [LETTERS.indexOf(pt[0]), LETTERS.indexOf(pt[1])];

  // Replay with capture rules.
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  const stones = new Map(); // "x,y" -> { color, num, x, y }
  const key = (x, y) => x + ',' + y;
  const capturedBy = { B: 0, W: 0 }; // stones captured BY each color
  const suicideLog = [];

  const neighbors = (x, y) => {
    const out = [];
    if (x > 0) out.push([x - 1, y]);
    if (x < size - 1) out.push([x + 1, y]);
    if (y > 0) out.push([x, y - 1]);
    if (y < size - 1) out.push([x, y + 1]);
    return out;
  };
  const group = (x, y) => {
    const color = grid[y][x];
    const seen = new Set([key(x, y)]);
    const stack = [[x, y]];
    const chain = [[x, y]];
    const libs = new Set();
    while (stack.length) {
      const [cx, cy] = stack.pop();
      for (const [nx, ny] of neighbors(cx, cy)) {
        const v = grid[ny][nx];
        if (v === null) libs.add(key(nx, ny));
        else if (v === color && !seen.has(key(nx, ny))) {
          seen.add(key(nx, ny)); stack.push([nx, ny]); chain.push([nx, ny]);
        }
      }
    }
    return { chain, libs };
  };

  let moveNo = 0;
  let last = null;
  for (const mv of moves) {
    if (!mv.pt) continue; // pass
    moveNo++;
    const [x, y] = xy(mv.pt);
    if (grid[y][x] !== null) console.error(`warning: duplicate move ${moveNo} at ${mv.pt}`);
    grid[y][x] = mv.color;
    stones.set(key(x, y), { color: mv.color, num: moveNo, x, y });
    const opp = mv.color === 'B' ? 'W' : 'B';
    let removed = [];
    for (const [nx, ny] of neighbors(x, y)) {
      if (grid[ny][nx] === opp) {
        const g = group(nx, ny);
        if (g.libs.size === 0) {
          for (const [sx, sy] of g.chain) {
            if (sx === x && sy === y) continue;
            removed.push([sx, sy]);
          }
        }
      }
    }
    removed = [...new Map(removed.map((p) => [key(p[0], p[1]), p])).values()];
    for (const [sx, sy] of removed) {
      grid[sy][sx] = null;
      stones.delete(key(sx, sy));
      capturedBy[mv.color]++;
    }
    if (removed.length === 0) {
      const self = group(x, y);
      if (self.libs.size === 0) suicideLog.push([moveNo, mv.pt]);
    }
    last = { x, y, color: mv.color, num: moveNo };
  }

  const list = [...stones.values()].sort((a, b) => a.num - b.num);
  const info = {
    size,
    totalMoves: moveNo,
    blackOnBoard: list.filter((s) => s.color === 'B').length,
    whiteOnBoard: list.filter((s) => s.color === 'W').length,
    capturedByBlack: capturedBy.B,
    capturedByWhite: capturedBy.W,
    last,
    meta,
    suicideLog,
  };
  return { info, stones: list };
}
