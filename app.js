/**
 * Palette Prism — Interactive Application Controller
 */
(function () {
  'use strict';

  const CM = window.ColorMath;

  const state = {
    seedHex: '#1E52B6',
    harmony: 'complementary',
    chromaMultiplier: 1.0,
    hueDrift: 0,
    neutralTint: 0.012,
    preserveSeed: false,
    copyFormat: 'hex',
    cvdMode: 'none',
    activeTab: 'preview',
    previewMode: 'light',
    matrixScale: 'primary',
    matrixMinRatio: 0,
    selectedPair: { bgIdx: 0, fgIdx: 7 }, // White bg + 600 fg
    exportFormat: 'css',
    tokenPrefix: 'brand',
    appTheme: 'light',
  };

  let currentSystem = null;
  let toastTimer = null;

  const els = {
    seedColorPicker: document.getElementById('seedColorPicker'),
    seedHexInput: document.getElementById('seedHexInput'),
    seedOklchReadout: document.getElementById('seedOklchReadout'),
    harmonySegmented: document.getElementById('harmonySegmented'),
    chromaSlider: document.getElementById('chromaSlider'),
    chromaVal: document.getElementById('chromaVal'),
    hueDriftSlider: document.getElementById('hueDriftSlider'),
    hueDriftVal: document.getElementById('hueDriftVal'),
    neutralTintSlider: document.getElementById('neutralTintSlider'),
    neutralTintVal: document.getElementById('neutralTintVal'),
    preserveSeedToggle: document.getElementById('preserveSeedToggle'),
    presetsList: document.getElementById('presetsList'),
    rampsContainer: document.getElementById('rampsContainer'),
    cvdSelect: document.getElementById('cvdSelect'),
    cvdBanner: document.getElementById('cvdBanner'),
    cvdBannerName: document.getElementById('cvdBannerName'),
    resetCvdBtn: document.getElementById('resetCvdBtn'),
    randomBtn: document.getElementById('randomBtn'),
    appThemeBtn: document.getElementById('appThemeBtn'),
    uiPreviewStage: document.getElementById('uiPreviewStage'),
    previewLightBtn: document.getElementById('previewLightBtn'),
    previewDarkBtn: document.getElementById('previewDarkBtn'),
    matrixScaleSwitch: document.getElementById('matrixScaleSwitch'),
    matrixFilterSwitch: document.getElementById('matrixFilterSwitch'),
    contrastMatrixTable: document.getElementById('contrastMatrixTable'),
    swapPairBtn: document.getElementById('swapPairBtn'),
    pairSpecimen: document.getElementById('pairSpecimen'),
    inspectorRatio: document.getElementById('inspectorRatio'),
    inspectorBadges: document.getElementById('inspectorBadges'),
    inspectorFgDot: document.getElementById('inspectorFgDot'),
    inspectorFgName: document.getElementById('inspectorFgName'),
    inspectorFgVal: document.getElementById('inspectorFgVal'),
    inspectorBgDot: document.getElementById('inspectorBgDot'),
    inspectorBgName: document.getElementById('inspectorBgName'),
    inspectorBgVal: document.getElementById('inspectorBgVal'),
    exportFormatTabs: document.getElementById('exportFormatTabs'),
    tokenPrefixInput: document.getElementById('tokenPrefixInput'),
    exportCodeOutput: document.getElementById('exportCodeOutput'),
    copyExportBtn: document.getElementById('copyExportBtn'),
    downloadExportBtn: document.getElementById('downloadExportBtn'),
    toast: document.getElementById('toast'),
  };

  const CVD_LABELS = {
    none: 'Normal Vision',
    protanopia: 'Protanopia (Red-Blind)',
    deuteranopia: 'Deuteranopia (Green-Blind)',
    tritanopia: 'Tritanopia (Blue-Blind)',
    achromatopsia: 'Achromatopsia (Monochromacy)',
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2000);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`Copied ${label}`),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(`Copied ${label}`);
    } catch (_) {
      showToast('Copy failed — select and press Ctrl+C');
    }
    document.body.removeChild(ta);
  }

  function renderPresets() {
    els.presetsList.innerHTML = '';
    for (const preset of CM.CURATED_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-chip' + (preset.hex.toUpperCase() === state.seedHex.toUpperCase() ? ' active' : '');
      btn.innerHTML = `<span class="preset-dot" style="background:${preset.hex}"></span><span>${preset.name}</span>`;
      btn.addEventListener('click', () => {
        state.seedHex = preset.hex.toUpperCase();
        state.harmony = preset.harmony;
        state.neutralTint = preset.neutralTint;
        state.chromaMultiplier = 1.0;
        state.hueDrift = 0;
        syncControlsFromState();
        recomputeAndRender();
        showToast(`Loaded "${preset.name}"`);
      });
      els.presetsList.appendChild(btn);
    }
  }

  function syncControlsFromState() {
    els.seedColorPicker.value = state.seedHex;
    els.seedHexInput.value = state.seedHex;
    els.chromaSlider.value = String(state.chromaMultiplier);
    els.chromaVal.textContent = `${Math.round(state.chromaMultiplier * 100)}%`;
    els.hueDriftSlider.value = String(state.hueDrift);
    els.hueDriftVal.textContent = `${state.hueDrift > 0 ? '+' : ''}${state.hueDrift}°`;
    els.neutralTintSlider.value = String(state.neutralTint);
    els.neutralTintVal.textContent = state.neutralTint.toFixed(3);
    els.preserveSeedToggle.checked = state.preserveSeed;

    els.harmonySegmented.querySelectorAll('button').forEach((btn) => {
      const active = btn.dataset.harmony === state.harmony;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }

  function getSwatchCopyValue(swatch) {
    if (state.copyFormat === 'oklch') return swatch.oklchCss;
    if (state.copyFormat === 'rgb') return swatch.rgbCss;
    return swatch.hex;
  }

  function buildRampBlock(title, subtitle, scale) {
    const block = document.createElement('div');
    block.className = 'ramp-block';

    const head = document.createElement('div');
    head.className = 'ramp-block-head';
    head.innerHTML = `<span class="ramp-title">${title}</span><span class="ramp-meta">${subtitle}</span>`;
    block.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'ramp-grid';

    for (const s of scale) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'swatch-card';
      card.title = `${title} ${s.step} — ${s.hex} · ${s.oklchCss} (Click to copy)`;

      const bestRatio = Math.max(s.contrastWhite, s.contrastBlack);
      const wcagTag = bestRatio >= 7 ? 'AAA' : bestRatio >= 4.5 ? 'AA' : 'AA+';
      const seedTag = s.isSeed ? '<span class="swatch-seed-tag">SEED</span>' : '';

      card.innerHTML = `
        <div class="swatch-chip" style="background:${s.hex};color:${s.bestTextHex}">
          <div class="swatch-top">
            <span>${s.step}</span>
            ${seedTag}
          </div>
          <div class="swatch-wcag-mini">${bestRatio.toFixed(1)}:1 ${wcagTag}</div>
        </div>
        <div class="swatch-info">
          <span class="swatch-hex">${s.hex}</span>
          <span class="swatch-lch">L${Math.round(s.L * 100)} C${s.C.toFixed(2)}</span>
        </div>
      `;

      card.addEventListener('click', () => {
        const val = getSwatchCopyValue(s);
        copyText(val, `${title} ${s.step} (${val})`);
      });

      grid.appendChild(card);
    }

    block.appendChild(grid);
    return block;
  }

  function renderRamps() {
    els.rampsContainer.innerHTML = '';
    const seed = currentSystem.seedOklch;
    els.seedOklchReadout.textContent = CM.formatOklchCss(seed.L, seed.C, seed.H);

    els.rampsContainer.appendChild(
      buildRampBlock(
        'Primary Scale',
        `H ${seed.H.toFixed(1)}° · 11 perceptual steps`,
        currentSystem.primary
      )
    );

    els.rampsContainer.appendChild(
      buildRampBlock(
        'Tinted Neutral',
        `H ${seed.H.toFixed(1)}° · C ${state.neutralTint.toFixed(3)} subtle chroma`,
        currentSystem.neutral
      )
    );

    for (const h of currentSystem.harmonies) {
      const hHue = h.scale[5].H;
      els.rampsContainer.appendChild(
        buildRampBlock(h.label, `H ${hHue.toFixed(1)}° · ${h.offset > 0 ? '+' : ''}${h.offset}° offset`, h.scale)
      );
    }
  }

  function getStep(scale, step) {
    return scale.find((s) => s.step === step) || scale[5];
  }

  function renderLivePreview() {
    const p = currentSystem.primary;
    const n = currentSystem.neutral;
    const accentScale =
      currentSystem.harmonies.length > 0 ? currentSystem.harmonies[0].scale : currentSystem.primary;

    const stage = els.uiPreviewStage;
    const isDark = state.previewMode === 'dark';
    stage.dataset.previewMode = state.previewMode;

    const primarySolid = isDark ? getStep(p, 400) : getStep(p, 600);
    const accentSolid = isDark ? getStep(accentScale, 400) : getStep(accentScale, 600);

    const vars = isDark
      ? {
          '--pv-bg': getStep(n, 950).hex,
          '--pv-surface': getStep(n, 900).hex,
          '--pv-surface-2': getStep(n, 800).hex,
          '--pv-border': getStep(n, 800).hex,
          '--pv-border-strong': getStep(n, 700).hex,
          '--pv-text': getStep(n, 50).hex,
          '--pv-muted': getStep(n, 300).hex,
          '--pv-primary': primarySolid.hex,
          '--pv-on-primary': primarySolid.bestTextHex,
          '--pv-primary-soft': getStep(p, 900).hex,
          '--pv-primary-text': getStep(p, 200).hex,
          '--pv-accent': accentSolid.hex,
          '--pv-on-accent': accentSolid.bestTextHex,
          '--pv-accent-soft': getStep(accentScale, 900).hex,
          '--pv-accent-text': getStep(accentScale, 200).hex,
        }
      : {
          '--pv-bg': getStep(n, 50).hex,
          '--pv-surface': '#FFFFFF',
          '--pv-surface-2': getStep(n, 100).hex,
          '--pv-border': getStep(n, 200).hex,
          '--pv-border-strong': getStep(n, 300).hex,
          '--pv-text': getStep(n, 950).hex,
          '--pv-muted': getStep(n, 600).hex,
          '--pv-primary': primarySolid.hex,
          '--pv-on-primary': primarySolid.bestTextHex,
          '--pv-primary-soft': getStep(p, 100).hex,
          '--pv-primary-text': getStep(p, 800).hex,
          '--pv-accent': accentSolid.hex,
          '--pv-on-accent': accentSolid.bestTextHex,
          '--pv-accent-soft': getStep(accentScale, 100).hex,
          '--pv-accent-text': getStep(accentScale, 800).hex,
        };

    for (const [k, v] of Object.entries(vars)) {
      stage.style.setProperty(k, v);
    }
  }

  function getMatrixSwatches() {
    const scale = state.matrixScale === 'neutral' ? currentSystem.neutral : currentSystem.primary;
    const white = Object.assign({ label: 'White', step: 'W' }, CM.clampOklchToSrgb(1, 0, 0));
    const black = Object.assign({ label: 'Black', step: 'B' }, CM.clampOklchToSrgb(0, 0, 0));
    const labeled = scale.map((s) => Object.assign({ label: `${state.matrixScale === 'neutral' ? 'Neutral' : 'Primary'} ${s.step}` }, s));
    return [white, ...labeled, black];
  }

  function renderContrastMatrix() {
    const list = getMatrixSwatches();
    const table = els.contrastMatrixTable;
    table.innerHTML = '';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const corner = document.createElement('th');
    corner.textContent = 'BG \\ FG';
    headRow.appendChild(corner);

    for (const col of list) {
      const th = document.createElement('th');
      th.innerHTML = `<span class="th-dot" style="background:${col.hex}"></span>${col.step}`;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    list.forEach((bg, bgIdx) => {
      const tr = document.createElement('tr');
      const rowTh = document.createElement('th');
      rowTh.innerHTML = `<span class="th-dot" style="background:${bg.hex}"></span>${bg.step}`;
      tr.appendChild(rowTh);

      list.forEach((fg, fgIdx) => {
        const td = document.createElement('td');
        const ratio = CM.contrastRatio(bg, fg);
        const wcag = CM.evaluateWcag(ratio);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'matrix-cell';
        if (ratio < state.matrixMinRatio) btn.classList.add('dimmed');
        if (bgIdx === state.selectedPair.bgIdx && fgIdx === state.selectedPair.fgIdx) {
          btn.classList.add('selected');
        }

        btn.style.backgroundColor = bg.hex;
        btn.style.color = fg.hex;
        btn.title = `BG ${bg.label} (${bg.hex}) / FG ${fg.label} (${fg.hex}) — ${ratio.toFixed(2)}:1 (${wcag.grade})`;

        btn.innerHTML = `
          <span class="matrix-ratio">${ratio >= 10 ? ratio.toFixed(1) : ratio.toFixed(2)}</span>
          <span class="matrix-grade">${wcag.grade}</span>
        `;

        btn.addEventListener('click', () => {
          state.selectedPair = { bgIdx, fgIdx };
          renderContrastMatrix();
          renderPairInspector(list);
        });

        td.appendChild(btn);
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    renderPairInspector(list);
  }

  function renderPairInspector(list) {
    const swatches = list || getMatrixSwatches();
    const bg = swatches[state.selectedPair.bgIdx] || swatches[0];
    const fg = swatches[state.selectedPair.fgIdx] || swatches[7];
    const ratio = CM.contrastRatio(bg, fg);
    const wcag = CM.evaluateWcag(ratio);

    els.pairSpecimen.style.backgroundColor = bg.hex;
    els.pairSpecimen.style.color = fg.hex;

    els.inspectorRatio.textContent = `${ratio.toFixed(2)} : 1`;
    els.inspectorBadges.innerHTML = `
      <span class="wcag-badge ${wcag.aaLarge ? 'pass' : 'fail'}">AA Large ${wcag.aaLarge ? 'PASS' : 'FAIL'}</span>
      <span class="wcag-badge ${wcag.aa ? 'pass' : 'fail'}">AA Normal ${wcag.aa ? 'PASS' : 'FAIL'}</span>
      <span class="wcag-badge ${wcag.aaa ? 'pass' : 'fail'}">AAA ${wcag.aaa ? 'PASS' : 'FAIL'}</span>
    `;

    els.inspectorFgDot.style.backgroundColor = fg.hex;
    els.inspectorFgName.textContent = fg.label;
    els.inspectorFgVal.textContent = `${fg.hex} · ${fg.oklchCss}`;

    els.inspectorBgDot.style.backgroundColor = bg.hex;
    els.inspectorBgName.textContent = bg.label;
    els.inspectorBgVal.textContent = `${bg.hex} · ${bg.oklchCss}`;
  }

  function getExportPayload() {
    const p = state.tokenPrefix.trim() || 'brand';
    switch (state.exportFormat) {
      case 'tailwind':
        return {
          code: CM.exportTailwindV4(currentSystem, p),
          filename: `${p}-theme.css`,
          mime: 'text/css',
        };
      case 'dtcg':
        return {
          code: CM.exportDesignTokensJson(currentSystem, p),
          filename: `${p}-tokens.json`,
          mime: 'application/json',
        };
      case 'scss':
        return {
          code: CM.exportScss(currentSystem, p),
          filename: `_${p}-tokens.scss`,
          mime: 'text/x-scss',
        };
      case 'css':
      default:
        return {
          code: CM.exportCssVariables(currentSystem, p),
          filename: `${p}-variables.css`,
          mime: 'text/css',
        };
    }
  }

  function renderExportCode() {
    const payload = getExportPayload();
    els.exportCodeOutput.textContent = payload.code;
  }

  function applyCvdMode() {
    const targets = document.querySelectorAll('.cvd-target');
    const classes = ['cvd-protanopia', 'cvd-deuteranopia', 'cvd-tritanopia', 'cvd-achromatopsia'];
    targets.forEach((el) => {
      el.classList.remove(...classes);
      if (state.cvdMode !== 'none') {
        el.classList.add(`cvd-${state.cvdMode}`);
      }
    });

    if (state.cvdMode === 'none') {
      els.cvdBanner.hidden = true;
    } else {
      els.cvdBannerName.textContent = CVD_LABELS[state.cvdMode] || state.cvdMode;
      els.cvdBanner.hidden = false;
    }
  }

  function recomputeAndRender() {
    currentSystem = CM.generateSystem(state.seedHex, {
      harmony: state.harmony,
      neutralTint: state.neutralTint,
      chromaMultiplier: state.chromaMultiplier,
      hueDrift: state.hueDrift,
      preserveSeed: state.preserveSeed,
    });

    renderPresets();
    renderRamps();
    renderLivePreview();
    renderContrastMatrix();
    renderExportCode();
  }

  function bindEvents() {
    els.seedColorPicker.addEventListener('input', (e) => {
      state.seedHex = e.target.value.toUpperCase();
      els.seedHexInput.value = state.seedHex;
      recomputeAndRender();
    });

    els.seedHexInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      const parsed = CM.hexToSrgb(val);
      if (parsed) {
        state.seedHex = CM.srgbToHex(parsed.r, parsed.g, parsed.b);
        els.seedColorPicker.value = state.seedHex;
        recomputeAndRender();
      }
    });

    els.seedHexInput.addEventListener('blur', () => {
      els.seedHexInput.value = state.seedHex;
    });

    els.harmonySegmented.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-harmony]');
      if (!btn) return;
      state.harmony = btn.dataset.harmony;
      syncControlsFromState();
      recomputeAndRender();
    });

    els.chromaSlider.addEventListener('input', (e) => {
      state.chromaMultiplier = parseFloat(e.target.value);
      els.chromaVal.textContent = `${Math.round(state.chromaMultiplier * 100)}%`;
      recomputeAndRender();
    });

    els.hueDriftSlider.addEventListener('input', (e) => {
      state.hueDrift = parseInt(e.target.value, 10);
      els.hueDriftVal.textContent = `${state.hueDrift > 0 ? '+' : ''}${state.hueDrift}°`;
      recomputeAndRender();
    });

    els.neutralTintSlider.addEventListener('input', (e) => {
      state.neutralTint = parseFloat(e.target.value);
      els.neutralTintVal.textContent = state.neutralTint.toFixed(3);
      recomputeAndRender();
    });

    els.preserveSeedToggle.addEventListener('change', (e) => {
      state.preserveSeed = e.target.checked;
      recomputeAndRender();
    });

    document.querySelectorAll('.copy-mode-toggle button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.copyFormat = btn.dataset.copyFormat;
        document.querySelectorAll('.copy-mode-toggle button').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    els.cvdSelect.addEventListener('change', (e) => {
      state.cvdMode = e.target.value;
      applyCvdMode();
    });

    els.resetCvdBtn.addEventListener('click', () => {
      state.cvdMode = 'none';
      els.cvdSelect.value = 'none';
      applyCvdMode();
    });

    function triggerRandomSeed() {
      state.seedHex = CM.randomHarmoniousSeed();
      syncControlsFromState();
      recomputeAndRender();
      showToast(`Random seed ${state.seedHex}`);
    }

    els.randomBtn.addEventListener('click', triggerRandomSeed);

    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      triggerRandomSeed();
    });

    els.appThemeBtn.addEventListener('click', () => {
      state.appTheme = state.appTheme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.appTheme);
    });

    // Workbench Tabs
    document.querySelectorAll('.tabs-nav .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        state.activeTab = target;
        document.querySelectorAll('.tabs-nav .tab-btn').forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', String(isActive));
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
          const isTarget = panel.id === `tab-${target}`;
          panel.classList.toggle('active', isTarget);
          panel.hidden = !isTarget;
        });
      });
    });

    // Preview Light / Dark Mode
    els.previewLightBtn.addEventListener('click', () => {
      state.previewMode = 'light';
      els.previewLightBtn.classList.add('active');
      els.previewDarkBtn.classList.remove('active');
      renderLivePreview();
    });

    els.previewDarkBtn.addEventListener('click', () => {
      state.previewMode = 'dark';
      els.previewDarkBtn.classList.add('active');
      els.previewLightBtn.classList.remove('active');
      renderLivePreview();
    });

    // Matrix controls
    els.matrixScaleSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-scale]');
      if (!btn) return;
      state.matrixScale = btn.dataset.scale;
      els.matrixScaleSwitch.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderContrastMatrix();
    });

    els.matrixFilterSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-min]');
      if (!btn) return;
      state.matrixMinRatio = parseFloat(btn.dataset.min);
      els.matrixFilterSwitch.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderContrastMatrix();
    });

    els.swapPairBtn.addEventListener('click', () => {
      state.selectedPair = {
        bgIdx: state.selectedPair.fgIdx,
        fgIdx: state.selectedPair.bgIdx,
      };
      renderContrastMatrix();
    });

    // Export controls
    els.exportFormatTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-format]');
      if (!btn) return;
      state.exportFormat = btn.dataset.format;
      els.exportFormatTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderExportCode();
    });

    els.tokenPrefixInput.addEventListener('input', (e) => {
      state.tokenPrefix = e.target.value;
      renderExportCode();
    });

    els.copyExportBtn.addEventListener('click', () => {
      const payload = getExportPayload();
      copyText(payload.code, payload.filename);
    });

    els.downloadExportBtn.addEventListener('click', () => {
      const payload = getExportPayload();
      const blob = new Blob([payload.code], { type: payload.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = payload.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${payload.filename}`);
    });
  }

  // Initialize
  syncControlsFromState();
  bindEvents();
  recomputeAndRender();
  applyCvdMode();
})();
