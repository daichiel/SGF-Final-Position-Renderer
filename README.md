# SGF Final-Position Renderer

[中文版 README](README.zh-CN.md)

Render the final position of a Go game record (SGF) into high-quality, print-ready
SVG and PNG images. Pure Node.js, one dependency ([sharp](https://sharp.pixelplumbing.com/))
for rasterization.

## Install

```bash
npm install
```

Requires Node.js ≥ 18.

## The three workflows

### (a) Full-fidelity standalone images (visual quality first)

Three visual themes — `kaya` (warm wood), `ink` (dark slate), `paper` (print paper) —
with layered options. SVG filters (`feTurbulence` texture) are used freely here;
browsers and librsvg/sharp render these files perfectly.

```bash
node src/render.mjs --sgf examples/sample.sgf --out dist/                    # move numbers + info bar, all 3 themes
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure             # no numbers, no last-move mark
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure --minimal   # square, board + stones only
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure --bare      # transparent background, lines + stones only
node src/render.mjs --sgf examples/sample.sgf --out dist/ --only=ink         # single theme
```

### (b) Compatibility variants for Office / Illustrator

Some SVG features used in (a) are **not** supported by Word, LibreOffice or
Adobe Illustrator (see the compatibility table below). These variants make the
necessary concessions; they intentionally do not mirror every option of (a).

```bash
node src/render.mjs --sgf game.sgf --out dist/ --forword             # no SVG filters, solid board color
node src/render.mjs --sgf game.sgf --out dist/ --flat                # no gradients/opacity → lossless EMF via LibreOffice
node src/render.mjs --sgf game.sgf --out dist/ --hybrid              # gradients kept, opacity pre-blended (recommended for EMF)
node src/render.mjs --sgf game.sgf --out dist/ --ai-fonts            # full fidelity, Arial + Microsoft YaHei (Illustrator)
```

Convert to EMF for Word with LibreOffice:

```bash
soffice --headless --convert-to emf dist/final_kaya_hybrid.svg
```

### (c) Manhattan-fade grid for physical products

Transparent background; grid lines fade **continuously** along each line based on
the Manhattan distance (walking along grid lines) to the nearest stone. The product's
background color shows through — no "sticker" look.

```bash
node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset slate --spans 0.6,1.6,3.2
node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset gold  --spans 3.3 --line '#A67B1E'
```

- `slate` preset: gray-blue lines, classic stones (dark product backgrounds)
- `gold` preset: dark-gold lines, warm-toned stones (red product backgrounds)
- `--spans`: fade span in cells — lines are fully visible within `--fade-full`
  (default 1.5) cells of a stone, then fade linearly over `<span>` cells

## Rasterize & mock up

```bash
node src/to-png.mjs dist/final_kaya.svg --width 4000                 # 4000px print-ready PNG (keeps alpha)
node src/composite.mjs --photo product.png --svg dist/fade_gold_3.3.svg \
     --width 690 --left 218 --top 330 --out mockups/                 # preview on a product photo
```

## SVG compatibility notes (learned the hard way)

| Feature | Browsers / sharp | Word (Office) | LibreOffice→EMF | Adobe Illustrator |
| --- | --- | --- | --- | --- |
| `dominant-baseline` | ✅ | ❌ ignored (text shifts) | ⚠️ | ⚠️ |
| `feTurbulence` filter | ✅ | ❌ raw gray rect shows | ❌ raw gray rect shows | ❌ raw gray rect shows |
| `opacity` / gradients | ✅ | ⚠️ rasterized (EMF has no alpha) | ⚠️ rasterization seams | ✅ |
| diagonal `linearGradient` | ✅ | ⚠️ banding in EMF | ⚠️ banding (EMF is H/V only) | ✅ |
| PingFang SC / Hiragino Sans GB | ✅ (macOS) | ⚠️ macOS-only fonts | ⚠️ | ❌ unknown-font error |

Rules of thumb baked into this repo:

1. Vertical text centering uses a **numeric y offset** (font-size × 0.35), never
   `dominant-baseline`.
2. `--forword`/`--ai-fonts` remove all SVG filters; `--flat` pre-blends every
   translucent color into an opaque one (`mix()`); `--hybrid` keeps stone
   gradients but adds a solid base circle under each stone and pre-blends
   shadows/highlights.
3. Fonts: `--ai-fonts` switches to Arial + Microsoft YaHei (both ship with
   Microsoft Office on macOS and Windows).

## Project layout

```
src/sgf.mjs             SGF parser + replay engine (captures, metadata)
src/render.mjs          workflows (a) and (b): themed final-position SVG
src/manhattan-fade.mjs  workflow (c): continuous Manhattan-fade grid
src/to-png.mjs          SVG → PNG rasterizer (sharp)
src/composite.mjs       overlay board SVG on product photos
examples/sample.sgf     sample game record (replace with your own)
```

## Notes

- Coordinates follow the SGF convention: row letter `a` is the TOP row.
  (Rendering them bottom-up is a classic off-by-one-mirror bug.)
- Captions are drawn from SGF metadata (`PB`/`PW`/`EV`/`DT`/`KM`/`RU`); caption
  text templates live in `captionText()` in `src/render.mjs`.
- `examples/sample.sgf` is a real game record — replace it with your own game
  if you prefer.

## License

MIT (add a `LICENSE` file of your choice before publishing).
