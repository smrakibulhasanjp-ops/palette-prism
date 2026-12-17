# Palette Prism

![Palette Prism Banner](./assets/banner.svg)

**Perceptual OKLCH Color System Generator, Interactive WCAG 2.1 Contrast Matrix, Color-Blindness Simulator & Live UI Theme Previewer — in pure, zero-build HTML/CSS/JS.**

Pick any brand seed color and instantly generate a mathematically uniform `50–950` scale, a hue-tinted neutral gray ramp, harmonious accent scales, a complete accessibility matrix, real-time CVD vision simulation, and production-ready tokens for CSS, Tailwind v4, SCSS, and W3C Design Tokens.

---

## Why OKLCH Beats HSL for Design Systems

Traditional HSL (`hsl(h, s%, l%)`) treats lightness as a naive RGB average, which fails human vision badly:

| Color | HSL Lightness | Real Perceived Brightness (OKLCH `L`) | Contrast on White |
| --- | --- | --- | --- |
| Yellow `#FFFF00` | `50%` | `0.968` (blindingly bright) | `1.07 : 1` (unreadable) |
| Blue `#0000FF` | `50%` | `0.452` (dark) | `8.59 : 1` (AAA) |

**Palette Prism** works directly in Björn Ottosson's **OKLab / OKLCH** perceptual color space:
- **Predictable Contrast Across Every Hue:** A `600` swatch in Cobalt, Pine, Ochre, or Red shares the same perceptual lightness (`L = 0.495`), so your accessibility rules hold even when you re-theme a product.
- **Exact sRGB Gamut Clamping:** Whenever a requested `(L, C, H)` coordinate exceeds the displayable sRGB gamut, `color-math.js` performs a **26-iteration binary search on Chroma (`C`)** at constant `L` and `H` — preserving perceived brightness and hue instead of clipping RGB channels into muddy shifts.
- **Hue-Tinted Neutrals:** Automatically derives a subtle neutral gray scale (`50–950`) carrying your brand's hue angle so cards, borders, and dark mode surfaces feel cohesive.

---

## Features

- **11-Step Perceptual Scale (`50–950`):** Adjustable Chroma envelope, Hue Drift (`-24°` to `+24°`), Neutral Tint chroma, and optional **Pin Exact Seed** mode.
- **Harmonious Palette Modes:** Monochrome, Complementary (`+180°`), Analogous (`±30°`), Triadic (`+120° / +240°`), and Split-Complementary (`+150° / +210°`).
- **Interactive WCAG 2.1 Contrast Matrix:** Full 13×13 grid (`White`, `50–950`, `Black`) with threshold filtering (`≥ 3.0 AA+`, `≥ 4.5 AA`, `≥ 7.0 AAA`) and a click-to-inspect typography specimen card.
- **Live UI Theme Previewer (Light & Dark):** Preview your generated tokens immediately on a realistic interface — navigation bar, KPI stat cards, inline SVG sparklines, button variants, status alerts, and form inputs.
- **Real-Time Color-Blindness Simulator:** Applies linear-RGB SVG `<feColorMatrix>` filters for **Protanopia**, **Deuteranopia**, **Tritanopia**, and **Achromatopsia** directly onto both the color ramps and live UI preview.
- **8 Curated Starter Palettes + Instant Randomizer:** Press `Space` anytime to generate a new harmonious seed color.
- **Zero Dependencies & 100% Offline:** No build tools, no bundlers, no external CDNs, no tracking.

---

## Accessibility Methodology

All contrast calculations in `color-math.js` implement the exact **WCAG 2.1** specification:

1. Decode sRGB channel values via the IEC 61966-2-1 transfer function (`c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ^ 2.4`).
2. Compute relative luminance: `L = 0.2126 * R + 0.7152 * G + 0.0722 * B`.
3. Compute contrast ratio: `(L_lighter + 0.05) / (L_darker + 0.05)` (`1.0 : 1` to `21.0 : 1`).
4. Grade every pair against **AA Large (`3.0:1`)**, **AA Normal (`4.5:1`)**, and **AAA (`7.0:1`)**.

---

## Export Formats

Copy or download your full system with a customizable token prefix in four formats:

- **CSS Custom Properties (`:root`)** — modern `oklch(...)` values with inline hex comments
- **Tailwind CSS v4 (`@theme`)** — drop-in `@theme { --color-brand-500: oklch(...); }` block
- **Design Tokens JSON (W3C DTCG)** — standard `$value` / `$type` tokens with `$extensions` metadata for OKLCH & luminance
- **SCSS Variables** — `$brand-50` through `$brand-950`, neutral scale, and harmony accents

---

## Quick Start & GitHub Pages Deploy

### Run Locally
Just open `index.html` in any modern browser, or serve locally:

```bash
npx serve .
# or
python3 -m http.server 8080
```

### Deploy Free on GitHub Pages
1. Push this repository to GitHub (the included `.nojekyll` file ensures GitHub Pages serves static files cleanly with zero build steps).
2. Open **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your live studio will be online at `https://<username>.github.io/palette-prism/`.

---

## Project Structure

```text
palette-prism/
├── index.html          # Semantic app layout + SVG CVD feColorMatrix filters
├── styles.css          # Swiss studio stylesheet (Light/Dark + responsive layout)
├── color-math.js       # OKLab/OKLCH engine, binary-search gamut clamping, WCAG 2.1 & exporters
├── app.js              # Interactive workbench controller
├── assets/
│   └── banner.svg      # Bespoke Bauhaus perceptual spectrum banner
├── .nojekyll
├── .gitignore
├── LICENSE
└── README.md
```

## License

MIT © 2026 Palette Prism Contributors. See [LICENSE](./LICENSE).
