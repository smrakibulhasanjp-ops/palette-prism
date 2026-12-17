/**
 * Palette Prism — Perceptual Color Science Engine (OKLab / OKLCH / sRGB / WCAG 2.1)
 * Zero external dependencies. Exact Björn Ottosson OKLab matrices & sRGB gamut clamping.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ColorMath = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

  // Perceptually uniform lightness targets (L in [0, 1]) designed for accessible UI scales
  const STEP_LIGHTNESS = {
    50: 0.974,
    100: 0.938,
    200: 0.872,
    300: 0.784,
    400: 0.682,
    500: 0.585,
    600: 0.495,
    700: 0.415,
    800: 0.338,
    900: 0.258,
    950: 0.178,
  };

  // Relative chroma envelope so extremes (50, 950) stay refined rather than muddy/neon
  const STEP_CHROMA_FACTOR = {
    50: 0.14,
    100: 0.28,
    200: 0.52,
    300: 0.78,
    400: 0.94,
    500: 1.0,
    600: 1.0,
    700: 0.92,
    800: 0.82,
    900: 0.68,
    950: 0.50,
  };

  const CURATED_PRESETS = [
    { name: 'Cobalt Blueprint', hex: '#1E52B6', harmony: 'complementary', neutralTint: 0.012 },
    { name: 'Swiss Red', hex: '#D92B2B', harmony: 'split-complementary', neutralTint: 0.008 },
    { name: 'Nordic Pine', hex: '#1F6E58', harmony: 'analogous', neutralTint: 0.011 },
    { name: 'Terracotta Ink', hex: '#C85A32', harmony: 'complementary', neutralTint: 0.012 },
    { name: 'Warm Ochre', hex: '#C98A1A', harmony: 'triadic', neutralTint: 0.010 },
    { name: 'Verdigris Teal', hex: '#0E7C7B', harmony: 'analogous', neutralTint: 0.012 },
    { name: 'Deep Indigo', hex: '#3A3D98', harmony: 'split-complementary', neutralTint: 0.011 },
    { name: 'Slate Plum', hex: '#7A3E65', harmony: 'triadic', neutralTint: 0.010 },
  ];

  const HARMONY_OFFSETS = {
    monochrome: [],
    complementary: [{ id: 'accent', label: 'Complement', offset: 180 }],
    analogous: [
      { id: 'analogous-a', label: 'Analogous −30°', offset: -30 },
      { id: 'analogous-b', label: 'Analogous +30°', offset: 30 },
    ],
    triadic: [
      { id: 'triadic-a', label: 'Triadic +120°', offset: 120 },
      { id: 'triadic-b', label: 'Triadic +240°', offset: 240 },
    ],
    'split-complementary': [
      { id: 'split-a', label: 'Split +150°', offset: 150 },
      { id: 'split-b', label: 'Split +210°', offset: 210 },
    ],
  };

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function normalizeHue(h) {
    if (!Number.isFinite(h)) return 0;
    return ((h % 360) + 360) % 360;
  }

  // IEC 61966-2-1 sRGB transfer functions
  function srgbChannelToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function linearChannelToSrgb(c) {
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }

  function hexToSrgb(hex) {
    if (typeof hex !== 'string') return null;
    let clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    const intVal = parseInt(clean, 16);
    return {
      r: ((intVal >> 16) & 255) / 255,
      g: ((intVal >> 8) & 255) / 255,
      b: (intVal & 255) / 255,
    };
  }

  function srgbToHex(r, g, b) {
    const toByte = (v) => clamp(Math.round(v * 255), 0, 255);
    const hexByte = (n) => n.toString(16).padStart(2, '0').toUpperCase();
    return '#' + hexByte(toByte(r)) + hexByte(toByte(g)) + hexByte(toByte(b));
  }

  function srgbToRgb255(r, g, b) {
    return {
      r: clamp(Math.round(r * 255), 0, 255),
      g: clamp(Math.round(g * 255), 0, 255),
      b: clamp(Math.round(b * 255), 0, 255),
    };
  }

  // Exact Björn Ottosson Linear sRGB -> OKLab
  function linearSrgbToOklab(r, g, b) {
    const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

    const l_ = Math.cbrt(l);
    const m_ = Math.cbrt(m);
    const s_ = Math.cbrt(s);

    return {
      L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    };
  }

  // Exact Björn Ottosson OKLab -> Linear sRGB
  function oklabToLinearSrgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    return {
      r: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      b: -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    };
  }

  function oklabToOklch(L, a, b) {
    const C = Math.sqrt(a * a + b * b);
    const H = C < 1e-6 ? 0 : normalizeHue((Math.atan2(b, a) * 180) / Math.PI);
    return { L, C, H };
  }

  function oklchToOklab(L, C, H) {
    const rad = (normalizeHue(H) * Math.PI) / 180;
    return {
      L,
      a: C * Math.cos(rad),
      b: C * Math.sin(rad),
    };
  }

  function srgbToOklch(r, g, b) {
    const lr = srgbChannelToLinear(r);
    const lg = srgbChannelToLinear(g);
    const lb = srgbChannelToLinear(b);
    const lab = linearSrgbToOklab(lr, lg, lb);
    return oklabToOklch(lab.L, lab.a, lab.b);
  }

  function hexToOklch(hex) {
    const rgb = hexToSrgb(hex);
    if (!rgb) return null;
    return srgbToOklch(rgb.r, rgb.g, rgb.b);
  }

  function isInLinearSrgbGamut(r, g, b) {
    const eps = 1e-6;
    return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
  }

  /**
   * Binary-search chroma reduction to project any OKLCH color cleanly onto sRGB gamut
   * while preserving exact perceptual lightness L and hue H.
   */
  function clampOklchToSrgb(L, C, H) {
    const clampedL = clamp(L, 0, 1);
    const normH = normalizeHue(H);
    const targetC = Math.max(0, C);

    if (clampedL <= 0) {
      return buildColorRecord(0, 0, normH, 0, 0, 0, targetC > 0);
    }
    if (clampedL >= 1) {
      return buildColorRecord(1, 0, normH, 1, 1, 1, targetC > 0);
    }

    const labDirect = oklchToOklab(clampedL, targetC, normH);
    const linDirect = oklabToLinearSrgb(labDirect.L, labDirect.a, labDirect.b);
    if (isInLinearSrgbGamut(linDirect.r, linDirect.g, linDirect.b)) {
      return buildColorRecord(
        clampedL,
        targetC,
        normH,
        linearChannelToSrgb(clamp(linDirect.r, 0, 1)),
        linearChannelToSrgb(clamp(linDirect.g, 0, 1)),
        linearChannelToSrgb(clamp(linDirect.b, 0, 1)),
        false
      );
    }

    let lo = 0;
    let hi = targetC;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) * 0.5;
      const lab = oklchToOklab(clampedL, mid, normH);
      const lin = oklabToLinearSrgb(lab.L, lab.a, lab.b);
      if (isInLinearSrgbGamut(lin.r, lin.g, lin.b)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const finalLab = oklchToOklab(clampedL, lo, normH);
    const finalLin = oklabToLinearSrgb(finalLab.L, finalLab.a, finalLab.b);
    return buildColorRecord(
      clampedL,
      lo,
      normH,
      linearChannelToSrgb(clamp(finalLin.r, 0, 1)),
      linearChannelToSrgb(clamp(finalLin.g, 0, 1)),
      linearChannelToSrgb(clamp(finalLin.b, 0, 1)),
      true
    );
  }

  function maxChromaInSrgb(L, H) {
    const clampedL = clamp(L, 0, 1);
    if (clampedL <= 0 || clampedL >= 1) return 0;
    let lo = 0;
    let hi = 0.4;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      const lab = oklchToOklab(clampedL, mid, H);
      const lin = oklabToLinearSrgb(lab.L, lab.a, lab.b);
      if (isInLinearSrgbGamut(lin.r, lin.g, lin.b)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return lo;
  }

  // WCAG 2.1 Relative Luminance
  function relativeLuminance(r, g, b) {
    const rl = srgbChannelToLinear(clamp(r, 0, 1));
    const gl = srgbChannelToLinear(clamp(g, 0, 1));
    const bl = srgbChannelToLinear(clamp(b, 0, 1));
    return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
  }

  function contrastRatio(colorA, colorB) {
    const lumA =
      typeof colorA.luminance === 'number'
        ? colorA.luminance
        : relativeLuminance(colorA.r, colorA.g, colorA.b);
    const lumB =
      typeof colorB.luminance === 'number'
        ? colorB.luminance
        : relativeLuminance(colorB.r, colorB.g, colorB.b);
    const lighter = Math.max(lumA, lumB);
    const darker = Math.min(lumA, lumB);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function evaluateWcag(ratio) {
    return {
      ratio,
      aaa: ratio >= 7.0,
      aa: ratio >= 4.5,
      aaLarge: ratio >= 3.0,
      grade: ratio >= 7.0 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3.0 ? 'AA+' : 'Fail',
    };
  }

  function formatOklchCss(L, C, H) {
    return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${normalizeHue(H).toFixed(1)})`;
  }

  function buildColorRecord(L, C, H, r, g, b, wasClamped) {
    const hex = srgbToHex(r, g, b);
    const rgb255 = srgbToRgb255(r, g, b);
    const lum = relativeLuminance(r, g, b);
    const onWhite = (1.0 + 0.05) / (lum + 0.05);
    const onBlack = (lum + 0.05) / 0.05;
    return {
      L,
      C,
      H: normalizeHue(H),
      r,
      g,
      b,
      rgb255,
      hex,
      oklchCss: formatOklchCss(L, C, H),
      rgbCss: `rgb(${rgb255.r}, ${rgb255.g}, ${rgb255.b})`,
      luminance: lum,
      wasClamped,
      bestTextHex: onWhite >= onBlack ? '#FFFFFF' : '#111111',
      contrastWhite: onWhite,
      contrastBlack: onBlack,
    };
  }

  /**
   * Generate a perceptually uniform 11-step (50–950) scale from an OKLCH seed.
   * Optionally pins the closest lightness stop to the exact seed color if preserveSeed is true.
   */
  function generateScale(seedOklch, options) {
    const opts = Object.assign(
      {
        chromaMultiplier: 1.0,
        hueDrift: 0,
        preserveSeed: false,
      },
      options || {}
    );

    const baseC = Math.max(0, seedOklch.C * opts.chromaMultiplier);
    const baseH = normalizeHue(seedOklch.H);

    // Find closest stop to seed lightness if preserveSeed is requested
    let closestStep = null;
    if (opts.preserveSeed) {
      let minDiff = Infinity;
      for (const step of STEPS) {
        const diff = Math.abs(STEP_LIGHTNESS[step] - seedOklch.L);
        if (diff < minDiff) {
          minDiff = diff;
          closestStep = step;
        }
      }
    }

    return STEPS.map((step, idx) => {
      const t = (idx - 5) / 5; // -1 at 50, 0 at 500, +1 at 950
      const stepHue = normalizeHue(baseH + t * opts.hueDrift);

      if (opts.preserveSeed && step === closestStep) {
        const exact = clampOklchToSrgb(seedOklch.L, seedOklch.C, seedOklch.H);
        return Object.assign({ step, isSeed: true }, exact);
      }

      const targetL = STEP_LIGHTNESS[step];
      const maxC = maxChromaInSrgb(targetL, stepHue);
      const desiredC = Math.min(baseC * STEP_CHROMA_FACTOR[step], maxC * 0.96);
      const rec = clampOklchToSrgb(targetL, desiredC, stepHue);
      return Object.assign({ step, isSeed: false }, rec);
    });
  }

  /**
   * Generate a tinted neutral gray scale (50–950) derived subtly from the seed hue.
   */
  function generateNeutralScale(seedHue, tintChroma) {
    const baseTint = clamp(typeof tintChroma === 'number' ? tintChroma : 0.011, 0, 0.035);
    const normH = normalizeHue(seedHue);

    return STEPS.map((step) => {
      const targetL = STEP_LIGHTNESS[step];
      // Taper chroma softly at the lightest and darkest ends for crisp UI backgrounds
      const taper = step === 50 ? 0.35 : step === 100 ? 0.55 : step === 950 ? 0.72 : 1.0;
      const rec = clampOklchToSrgb(targetL, baseTint * taper, normH);
      return Object.assign({ step, isSeed: false }, rec);
    });
  }

  /**
   * Generate full palette system: Primary scale + Tinted Neutral scale + Harmony accent scales.
   */
  function generateSystem(seedHex, config) {
    const cfg = Object.assign(
      {
        harmony: 'complementary',
        neutralTint: 0.011,
        chromaMultiplier: 1.0,
        hueDrift: 0,
        preserveSeed: false,
      },
      config || {}
    );

    const parsed = hexToOklch(seedHex) || hexToOklch('#1E52B6');
    const primary = generateScale(parsed, {
      chromaMultiplier: cfg.chromaMultiplier,
      hueDrift: cfg.hueDrift,
      preserveSeed: cfg.preserveSeed,
    });
    const neutral = generateNeutralScale(parsed.H, cfg.neutralTint);

    const defs = HARMONY_OFFSETS[cfg.harmony] || [];
    const harmonies = defs.map((def) => {
      const hSeed = {
        L: clamp(parsed.L, 0.42, 0.65),
        C: Math.max(0.08, parsed.C * 0.94),
        H: normalizeHue(parsed.H + def.offset),
      };
      return {
        id: def.id,
        label: def.label,
        offset: def.offset,
        scale: generateScale(hSeed, {
          chromaMultiplier: cfg.chromaMultiplier,
          hueDrift: cfg.hueDrift,
          preserveSeed: false,
        }),
      };
    });

    return {
      seedHex: srgbToHex(
        hexToSrgb(seedHex) ? hexToSrgb(seedHex).r : 0.118,
        hexToSrgb(seedHex) ? hexToSrgb(seedHex).g : 0.322,
        hexToSrgb(seedHex) ? hexToSrgb(seedHex).b : 0.714
      ),
      seedOklch: parsed,
      primary,
      neutral,
      harmonies,
    };
  }

  /**
   * Generate a pleasing random brand seed color in OKLCH space.
   */
  function randomHarmoniousSeed() {
    const H = Math.random() * 360;
    const L = 0.46 + Math.random() * 0.16; // rich mid-range lightness
    const maxC = maxChromaInSrgb(L, H);
    const C = maxC * (0.62 + Math.random() * 0.28);
    return clampOklchToSrgb(L, C, H).hex;
  }

  // Export Formatters
  function exportCssVariables(system, prefix) {
    const p = (prefix || 'brand').replace(/[^a-zA-Z0-9_-]/g, '') || 'brand';
    const lines = [
      '/* Generated by Palette Prism — Perceptual OKLCH Color System */',
      ':root {',
      `  /* Primary (${p}) */`,
    ];
    for (const s of system.primary) {
      lines.push(`  --color-${p}-${s.step}: ${s.oklchCss}; /* ${s.hex} */`);
    }
    lines.push('', '  /* Tinted Neutral */');
    for (const s of system.neutral) {
      lines.push(`  --color-neutral-${s.step}: ${s.oklchCss}; /* ${s.hex} */`);
    }
    for (const h of system.harmonies) {
      lines.push('', `  /* ${h.label} */`);
      for (const s of h.scale) {
        lines.push(`  --color-${h.id}-${s.step}: ${s.oklchCss}; /* ${s.hex} */`);
      }
    }
    lines.push('}');
    return lines.join('\n');
  }

  function exportTailwindV4(system, prefix) {
    const p = (prefix || 'brand').replace(/[^a-zA-Z0-9_-]/g, '') || 'brand';
    const lines = [
      '/* Tailwind CSS v4 @theme tokens — Generated by Palette Prism */',
      '@theme {',
    ];
    for (const s of system.primary) {
      lines.push(`  --color-${p}-${s.step}: ${s.oklchCss};`);
    }
    lines.push('');
    for (const s of system.neutral) {
      lines.push(`  --color-neutral-${s.step}: ${s.oklchCss};`);
    }
    for (const h of system.harmonies) {
      lines.push('');
      for (const s of h.scale) {
        lines.push(`  --color-${h.id}-${s.step}: ${s.oklchCss};`);
      }
    }
    lines.push('}');
    return lines.join('\n');
  }

  function exportScss(system, prefix) {
    const p = (prefix || 'brand').replace(/[^a-zA-Z0-9_-]/g, '') || 'brand';
    const lines = ['// Generated by Palette Prism — Perceptual OKLCH Color System', ''];
    for (const s of system.primary) {
      lines.push(`$${p}-${s.step}: ${s.hex}; // ${s.oklchCss}`);
    }
    lines.push('');
    for (const s of system.neutral) {
      lines.push(`$neutral-${s.step}: ${s.hex}; // ${s.oklchCss}`);
    }
    for (const h of system.harmonies) {
      lines.push('', `// ${h.label}`);
      for (const s of h.scale) {
        lines.push(`$${h.id}-${s.step}: ${s.hex}; // ${s.oklchCss}`);
      }
    }
    return lines.join('\n');
  }

  function exportDesignTokensJson(system, prefix) {
    const p = (prefix || 'brand').replace(/[^a-zA-Z0-9_-]/g, '') || 'brand';
    const buildGroup = (scale) => {
      const group = {};
      for (const s of scale) {
        group[String(s.step)] = {
          $value: s.hex,
          $type: 'color',
          $extensions: {
            'org.palette-prism.oklch': s.oklchCss,
            'org.palette-prism.luminance': Number(s.luminance.toFixed(4)),
          },
        };
      }
      return group;
    };

    const doc = {
      color: {
        [p]: buildGroup(system.primary),
        neutral: buildGroup(system.neutral),
      },
    };
    for (const h of system.harmonies) {
      doc.color[h.id] = buildGroup(h.scale);
    }
    return JSON.stringify(doc, null, 2);
  }

  return {
    STEPS,
    STEP_LIGHTNESS,
    CURATED_PRESETS,
    HARMONY_OFFSETS,
    hexToSrgb,
    srgbToHex,
    srgbToRgb255,
    srgbChannelToLinear,
    linearChannelToSrgb,
    linearSrgbToOklab,
    oklabToLinearSrgb,
    oklabToOklch,
    oklchToOklab,
    srgbToOklch,
    hexToOklch,
    clampOklchToSrgb,
    maxChromaInSrgb,
    relativeLuminance,
    contrastRatio,
    evaluateWcag,
    formatOklchCss,
    generateScale,
    generateNeutralScale,
    generateSystem,
    randomHarmoniousSeed,
    exportCssVariables,
    exportTailwindV4,
    exportScss,
    exportDesignTokensJson,
  };
});
