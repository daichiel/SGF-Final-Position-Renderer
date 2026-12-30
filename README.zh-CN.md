# SGF 终局图渲染器

[English README](README.md)

输入围棋 SGF 棋谱文件，复盘至终局局面，输出高品质、印刷级的 SVG 与 PNG 图像。
纯 Node.js 实现，唯一依赖是 [sharp](https://sharp.pixelplumbing.com/)（用于位图栅格化）。

## 安装

```bash
npm install
```

需要 Node.js ≥ 18。

## 三条工作流

### (a) 泛用检阅图（视觉优先）

三种视觉主题——`kaya`（榧木暖色）、`ink`（砚石夜色）、`paper`（宣纸印刷）——
配合多档位选项。此工作流面向审美目的与直接检阅，允许使用 `feTurbulence` 纹理等
高阶 SVG 滤镜功能，浏览器与 librsvg/sharp 均可完美渲染。

```bash
node src/render.mjs --sgf examples/sample.sgf --out dist/                    # 终局棋盘：带手数编号 + 信息栏，全部 3 种主题
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure             # 终局图：无编号、无最后一手标记
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure --minimal   # 正方形：仅棋盘 + 棋子
node src/render.mjs --sgf examples/sample.sgf --out dist/ --pure --bare      # 透明背景：仅棋盘线 + 棋子
node src/render.mjs --sgf examples/sample.sgf --out dist/ --only=ink         # 仅输出单一主题
```

### (b) 软件兼容版（Office / Illustrator）

工作流 (a) 中的部分 SVG 功能**不被** Word、LibreOffice、Adobe Illustrator 支持
（见下方兼容性备忘表）。这些变体在实现上做了相应让步，有意不覆盖 (a) 的全部选项。

```bash
node src/render.mjs --sgf game.sgf --out dist/ --forword             # 去除全部 SVG 滤镜，棋盘纯色
node src/render.mjs --sgf game.sgf --out dist/ --flat                # 无渐变无透明度 → 可经 LibreOffice 无损转 EMF
node src/render.mjs --sgf game.sgf --out dist/ --hybrid              # 保留渐变、透明度预混合（EMF 推荐）
node src/render.mjs --sgf game.sgf --out dist/ --ai-fonts            # 完整视觉效果，Arial + 微软雅黑（Illustrator 用）
```

用 LibreOffice 转换为 Word 可用的 EMF：

```bash
soffice --headless --convert-to emf dist/final_kaya_hybrid.svg
```

### (c) 曼哈顿渐隐网格（实物产品印刷）

透明背景；棋盘线以「沿棋盘线横竖行走」的曼哈顿距离为基准，沿每根线**连续**渐隐，
由距最近棋子的远近决定深浅。产品本身的底色透过渐隐区域显现，避免「贴纸感」。

```bash
node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset slate --spans 0.6,1.6,3.2
node src/manhattan-fade.mjs --sgf game.sgf --out dist/ --preset gold  --spans 3.3 --line '#A67B1E'
```

- `slate` 预设：灰蓝线条 + 经典棋子（适合深色产品底色）
- `gold` 预设：暗金线条 + 暖调棋子（适合红色产品底色）
- `--spans`：渐隐范围（单位：格）。距棋子 `--fade-full`（默认 1.5）格以内
  线条完整显示，向外经 `<span>` 格线性淡出

## 位图导出与效果图合成

```bash
node src/to-png.mjs dist/final_kaya.svg --width 4000                 # 4000px 印刷级 PNG（保留透明通道）
node src/composite.mjs --photo product.png --svg dist/fade_gold_3.3.svg \
     --width 690 --left 218 --top 330 --out mockups/                 # 在产品照片上预览效果
```

## SVG 兼容性备忘（实战经验）

| 功能 | 浏览器 / sharp | Word (Office) | LibreOffice→EMF | Adobe Illustrator |
| --- | --- | --- | --- | --- |
| `dominant-baseline` | ✅ | ❌ 被忽略（文字错位上移） | ⚠️ | ⚠️ |
| `feTurbulence` 滤镜 | ✅ | ❌ 显示为灰色矩形 | ❌ 显示为灰色矩形 | ❌ 显示为灰色矩形 |
| `opacity` / 渐变 | ✅ | ⚠️ 被栅格化（EMF 无透明通道） | ⚠️ 栅格化接缝 | ✅ |
| 对角方向 `linearGradient` | ✅ | ⚠️ EMF 中出现色带 | ⚠️ 色带（EMF 仅支持水平/垂直渐变） | ✅ |
| PingFang SC / Hiragino Sans GB | ✅（macOS） | ⚠️ 苹果专用字体 | ⚠️ | ❌ 报「未知字体」错误 |

本项目固化的几条经验法则：

1. 文字垂直居中一律使用**数值 y 偏移**（字号 × 0.35），绝不使用
   `dominant-baseline`。
2. `--forword` / `--ai-fonts` 移除全部 SVG 滤镜；`--flat` 将所有半透明色
   预混合为不透明色（`mix()`）；`--hybrid` 保留棋子渐变，但在每颗棋子下
   垫一个实心底色圆，并对阴影/高光做预混合。
3. 字体：`--ai-fonts` 切换为 Arial + 微软雅黑（macOS 与 Windows 上的
   Microsoft Office 均自带这两款字体）。

## 项目结构

```
src/sgf.mjs             SGF 解析 + 复盘引擎（提子、元数据）
src/render.mjs          工作流 (a) 与 (b)：主题化终局图 SVG
src/manhattan-fade.mjs  工作流 (c)：连续曼哈顿渐隐网格
src/to-png.mjs          SVG → PNG 栅格化（sharp）
src/composite.mjs       将棋盘 SVG 叠加到产品照片上
examples/sample.sgf     示例棋谱（可替换为你自己的对局）
```

## 备注

- 坐标遵循 SGF 约定：行字母 `a` 为**顶部**行。
  （若从下往上渲染，会造成经典的上下镜像错误。）
- 信息栏文字取自 SGF 元数据（`PB`/`PW`/`EV`/`DT`/`KM`/`RU`）；
  文案模板位于 `src/render.mjs` 的 `captionText()` 中。
- `examples/sample.sgf` 是一份真实棋谱，如需可替换为你自己的对局。

## 许可证

MIT（发布前请自行添加 `LICENSE` 文件）。
