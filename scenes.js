// ============================================================================
// 13-THEME CINEMA ATMOSPHERE ENGINE (60 FPS, Retina DPR, Zero WebGL Seams)
// Multi-layer depth architecture per theme:
//   Layer 1: Organic ambient mesh / horizon / aurora wash (cursor + breathing)
//   Layer 2: Signature volumetric / contour / architectural motif (parallax)
//   Layer 3: Depth-sorted kinetic foreground elements (soft bokeh, dust, petals,
//            caustic bubbles, embers, prisms, leaves, rain ripples, fireflies)
// Plus non-invasive fine-pointer polish layer:
//   - rAF-throttled ambient spotlight (--mx / --my) on interactive surfaces
//   - Subtle magnetic hover drift (independent CSS `translate`, <= 4px)
// ============================================================================
(function () {
  "use strict";

  const SCENE_META = {
    dark: {
      name: "Obsidian Champagne",
      accent: [232, 197, 158],
      secondary: [212, 163, 115],
      deep: [145, 110, 74],
      dark: true
    },
    light: {
      name: "Sunlit Atrium",
      accent: [168, 118, 62],
      secondary: [52, 46, 39],
      deep: [212, 174, 120],
      dark: false
    },
    ocean: {
      name: "Pelagic Currents",
      accent: [93, 184, 214],
      secondary: [145, 213, 234],
      deep: [56, 128, 162],
      dark: true
    },
    sunrise: {
      name: "Golden Dawn",
      accent: [199, 106, 46],
      secondary: [224, 160, 100],
      deep: [168, 74, 22],
      dark: false
    },
    dune: {
      name: "Terracotta Horizon",
      accent: [181, 93, 59],
      secondary: [148, 62, 33],
      deep: [210, 152, 118],
      dark: false
    },
    lavender: {
      name: "Iris Prism",
      accent: [123, 91, 192],
      secondary: [162, 138, 214],
      deep: [94, 63, 161],
      dark: false
    },
    platinum: {
      name: "Chrome Louvers",
      accent: [82, 96, 114],
      secondary: [148, 163, 184],
      deep: [47, 56, 69],
      dark: false
    },
    bloom: {
      name: "Silk Guilloché",
      accent: [189, 75, 112],
      secondary: [214, 134, 160],
      deep: [156, 47, 83],
      dark: false
    },
    forge: {
      name: "Carbon Ember",
      accent: [224, 130, 98],
      secondary: [240, 167, 141],
      deep: [158, 78, 56],
      dark: true
    },
    breeze: {
      name: "Arctic Icefall",
      accent: [26, 135, 176],
      secondary: [120, 184, 210],
      deep: [13, 104, 140],
      dark: false
    },
    sage: {
      name: "Canopy Light",
      accent: [62, 124, 80],
      secondary: [132, 174, 144],
      deep: [42, 94, 58],
      dark: false
    },
    slate: {
      name: "Boreal Aurora",
      accent: [138, 176, 204],
      secondary: [176, 205, 227],
      deep: [94, 128, 156],
      dark: true
    },
    meadow: {
      name: "Velvet Eclipse",
      accent: [216, 132, 136],
      secondary: [228, 191, 151],
      deep: [148, 36, 66],
      dark: true
    }
  };

  window.THEME_SCENE_NAMES = Object.fromEntries(
    Object.entries(SCENE_META).map(([k, v]) => [k, v.name])
  );

  const rgba = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(4)})`;
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

  // Offscreen radial sprite cache for silky zero-banding soft glows at 60fps
  function createGlowSprite(rgb, stops) {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    const r = size * 0.5;
    const g = gctx.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], rgba(rgb, stops[i][1]));
    }
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  // Offscreen soft diamond-facet crystal bokeh sprite (breeze — Arctic Icefall)
  function createDiamondFacetSprite(rgb, coreAlpha, edgeAlpha) {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Soft outer optical halo
    const halo = gctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.48);
    halo.addColorStop(0, rgba(rgb, coreAlpha * 0.42));
    halo.addColorStop(0.55, rgba(rgb, coreAlpha * 0.14));
    halo.addColorStop(1, rgba(rgb, 0));
    gctx.fillStyle = halo;
    gctx.fillRect(0, 0, size, size);

    // Layered soft-focus rotated diamond facets (no dynamic filter: blur)
    const passes = [
      { scale: 1.12, alpha: 0.22 },
      { scale: 1.0, alpha: 0.36 },
      { scale: 0.88, alpha: 0.5 }
    ];
    for (let p = 0; p < passes.length; p++) {
      const rw = size * 0.28 * passes[p].scale;
      const rh = size * 0.36 * passes[p].scale;
      gctx.beginPath();
      gctx.moveTo(cx, cy - rh);
      gctx.lineTo(cx + rw, cy);
      gctx.lineTo(cx, cy + rh);
      gctx.lineTo(cx - rw, cy);
      gctx.closePath();
      gctx.fillStyle = rgba(rgb, coreAlpha * passes[p].alpha);
      gctx.fill();
      if (p === 1) {
        gctx.strokeStyle = rgba([255, 255, 255], edgeAlpha);
        gctx.lineWidth = 1.6;
        gctx.stroke();
      }
    }

    // Crisp diagonal internal ice-refraction facet split
    gctx.beginPath();
    gctx.moveTo(cx, cy - size * 0.35);
    gctx.lineTo(cx + size * 0.27, cy);
    gctx.lineTo(cx, cy + size * 0.08);
    gctx.lineTo(cx - size * 0.27, cy);
    gctx.closePath();
    gctx.fillStyle = rgba([255, 255, 255], coreAlpha * 0.45);
    gctx.fill();
    gctx.strokeStyle = rgba(rgb, edgeAlpha * 0.32);
    gctx.lineWidth = 1.0;
    gctx.beginPath();
    gctx.moveTo(cx, cy - size * 0.35);
    gctx.lineTo(cx, cy + size * 0.35);
    gctx.stroke();
    return c;
  }

  // Offscreen softly blurred botanical leaf-shadow sprite (light — Sunlit Atrium)
  function createLeafShadowSprite(rgb, variant) {
    const w = 360;
    const h = 360;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const gctx = c.getContext("2d");

    const drawBranchCluster = (sx, sy, ox, oy, a) => {
      gctx.save();
      gctx.translate(ox, oy);
      gctx.scale(sx, sy);
      gctx.fillStyle = rgba(rgb, a);
      gctx.strokeStyle = rgba(rgb, a * 0.85);
      gctx.lineCap = "round";

      if (variant === 0) {
        // Upper-right overhanging courtyard olive/ficus branch
        gctx.lineWidth = 5;
        gctx.beginPath();
        gctx.moveTo(w + 20, -10);
        gctx.quadraticCurveTo(w * 0.64, h * 0.24, w * 0.26, h * 0.66);
        gctx.stroke();

        gctx.lineWidth = 3;
        gctx.beginPath();
        gctx.moveTo(w * 0.72, h * 0.16);
        gctx.quadraticCurveTo(w * 0.44, h * 0.12, w * 0.22, h * 0.22);
        gctx.moveTo(w * 0.52, h * 0.36);
        gctx.quadraticCurveTo(w * 0.66, h * 0.56, w * 0.56, h * 0.82);
        gctx.stroke();

        const leaves = [
          [w * 0.84, h * 0.08, 44, 15, -2.55],
          [w * 0.74, h * 0.18, 52, 17, 2.7],
          [w * 0.64, h * 0.14, 46, 15, -2.8],
          [w * 0.52, h * 0.16, 48, 16, 2.88],
          [w * 0.38, h * 0.16, 42, 14, -2.92],
          [w * 0.26, h * 0.22, 40, 12, 2.95],
          [w * 0.58, h * 0.3, 56, 19, 2.35],
          [w * 0.46, h * 0.42, 54, 18, -2.1],
          [w * 0.56, h * 0.5, 48, 16, 1.85],
          [w * 0.62, h * 0.64, 52, 17, 1.65],
          [w * 0.56, h * 0.78, 44, 14, 1.55],
          [w * 0.38, h * 0.54, 50, 17, 2.25],
          [w * 0.29, h * 0.66, 46, 15, 2.48]
        ];
        for (const [lx, ly, rx, ry, rot] of leaves) {
          gctx.save();
          gctx.translate(lx, ly);
          gctx.rotate(rot);
          gctx.beginPath();
          gctx.moveTo(-rx, 0);
          gctx.quadraticCurveTo(0, -ry * 1.45, rx, 0);
          gctx.quadraticCurveTo(0, ry * 1.45, -rx, 0);
          gctx.closePath();
          gctx.fill();
          gctx.restore();
        }
      } else {
        // Lower-left soft botanical frond shadow silhouette
        gctx.lineWidth = 4.5;
        gctx.beginPath();
        gctx.moveTo(-16, h + 16);
        gctx.quadraticCurveTo(w * 0.28, h * 0.72, w * 0.72, h * 0.34);
        gctx.stroke();

        const leaves = [
          [w * 0.16, h * 0.82, 58, 22, -0.95],
          [w * 0.26, h * 0.7, 62, 21, -0.45],
          [w * 0.38, h * 0.64, 54, 19, -1.18],
          [w * 0.46, h * 0.52, 56, 18, -0.35],
          [w * 0.56, h * 0.46, 50, 16, -1.02],
          [w * 0.68, h * 0.36, 46, 14, -0.68],
          [w * 0.12, h * 0.62, 52, 18, -1.42],
          [w * 0.34, h * 0.84, 50, 17, -0.22]
        ];
        for (const [lx, ly, rx, ry, rot] of leaves) {
          gctx.save();
          gctx.translate(lx, ly);
          gctx.rotate(rot);
          gctx.beginPath();
          gctx.moveTo(-rx, 0);
          gctx.quadraticCurveTo(0, -ry * 1.5, rx, 0);
          gctx.quadraticCurveTo(0, ry * 1.5, -rx, 0);
          gctx.closePath();
          gctx.fill();
          gctx.restore();
        }
      }
      gctx.restore();
    };

    // Multi-pass offset optical penumbra (authentic soft sunlight shadow without ctx.filter)
    const rings = [
      { r: 16, s: 1.04, a: 0.045, n: 8 },
      { r: 9, s: 1.015, a: 0.08, n: 6 },
      { r: 3.5, s: 1.0, a: 0.16, n: 4 }
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.n; i++) {
        const ang = (i / ring.n) * Math.PI * 2;
        drawBranchCluster(
          ring.s,
          ring.s,
          Math.cos(ang) * ring.r,
          Math.sin(ang) * ring.r,
          ring.a
        );
      }
    }
    drawBranchCluster(1.0, 1.0, 0, 0, 0.24);
    return c;
  }

  // Smooth organic watercolor blob path (meadow — Painted Canopy)
  function traceOrganicBlob(ctx, cx, cy, rx, ry, seed, time, wobble, pts = 16) {
    const coords = [];
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const mod =
        1 +
        wobble * Math.sin(a * 2 + time * 0.28 + seed) +
        wobble * 0.65 * Math.cos(a * 3 - time * 0.22 + seed * 1.73) +
        wobble * 0.35 * Math.sin(a * 5 + time * 0.19 + seed * 2.91);
      coords.push([cx + Math.cos(a) * rx * mod, cy + Math.sin(a) * ry * mod]);
    }
    ctx.beginPath();
    const startX = (coords[pts - 1][0] + coords[0][0]) * 0.5;
    const startY = (coords[pts - 1][1] + coords[0][1]) * 0.5;
    ctx.moveTo(startX, startY);
    for (let i = 0; i < pts; i++) {
      const next = coords[(i + 1) % pts];
      const midX = (coords[i][0] + next[0]) * 0.5;
      const midY = (coords[i][1] + next[1]) * 0.5;
      ctx.quadraticCurveTo(coords[i][0], coords[i][1], midX, midY);
    }
    ctx.closePath();
  }

  function injectSpotlightStyles() {
    if (document.getElementById("scene-spotlight-sheen")) return;
    const style = document.createElement("style");
    style.id = "scene-spotlight-sheen";
    style.textContent = `
      @media (hover: hover) and (pointer: fine) {
        .spotlight-surface,
        .ed-case-card,
        .btn-primary,
        .hero-vline-action {
          isolation: isolate;
        }
        .spotlight-surface::after,
        .ed-case-card::after,
        .btn-primary::after,
        .hero-vline-action::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          opacity: 0;
          z-index: 1;
          transition: opacity 0.34s cubic-bezier(0.16, 1, 0.3, 1);
          background:
            radial-gradient(
              260px circle at var(--mx, 50%) var(--my, 50%),
              color-mix(in srgb, var(--p2, var(--p1)) 14%, transparent),
              transparent 68%
            );
        }
        .btn-primary::after {
          background: radial-gradient(
            150px circle at var(--mx, 50%) var(--my, 50%),
            rgba(255, 255, 255, 0.22),
            transparent 70%
          );
        }
        .spotlight-surface.is-spotlit::after,
        .ed-case-card.is-spotlit::after,
        .btn-primary.is-spotlit::after,
        .hero-vline-action.is-spotlit::after {
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .spotlight-surface::after,
        .ed-case-card::after,
        .btn-primary::after,
        .hero-vline-action::after {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function initInteractivePolish(isPaused) {
    const finePointer =
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!finePointer) return { pause: () => {}, resume: () => {} };

    injectSpotlightStyles();

    const prefersReduced = () =>
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const SPOT_SELECTOR =
      ".spotlight-surface, .ed-case-card, .ed-vault, .experience-card, .btn-primary, .hero-vline-action, .glass-card";
    const MAG_SELECTOR = ".btn-primary, .theme-toggle-btn, .back-to-top-btn";

    // --- 1. rAF-throttled ambient spotlight (--mx, --my) ---
    let spotEl = null;
    let spotRect = null;
    let spotX = 0;
    let spotY = 0;
    let spotRaf = null;

    const clearSpot = () => {
      if (spotEl) {
        spotEl.classList.remove("is-spotlit");
        spotEl = null;
        spotRect = null;
      }
    };

    const flushSpot = () => {
      spotRaf = null;
      if (!spotEl || !spotRect || isPaused() || prefersReduced()) {
        clearSpot();
        return;
      }
      const x = clamp(spotX - spotRect.left, 0, spotRect.width);
      const y = clamp(spotY - spotRect.top, 0, spotRect.height);
      spotEl.style.setProperty("--mx", `${x.toFixed(1)}px`);
      spotEl.style.setProperty("--my", `${y.toFixed(1)}px`);
      spotEl.classList.add("is-spotlit");
    };

    // --- 2. Subtle magnetic hover drift (independent CSS `translate`, <= 4px) ---
    const magStates = new WeakMap();
    const activeMags = new Set();
    let magRaf = null;

    const getMagState = (el) => {
      let s = magStates.get(el);
      if (!s) {
        s = { tx: 0, ty: 0, cx: 0, cy: 0 };
        magStates.set(el, s);
      }
      return s;
    };

    const stepMag = () => {
      magRaf = null;
      if (isPaused() || prefersReduced()) {
        for (const el of activeMags) {
          const s = getMagState(el);
          s.tx = 0;
          s.ty = 0;
          s.cx = 0;
          s.cy = 0;
          el.style.translate = "";
        }
        activeMags.clear();
        return;
      }

      let moving = false;
      for (const el of activeMags) {
        if (!el.isConnected) {
          activeMags.delete(el);
          continue;
        }
        const s = getMagState(el);
        s.cx += (s.tx - s.cx) * 0.18;
        s.cy += (s.ty - s.cy) * 0.18;
        if (Math.abs(s.tx - s.cx) < 0.04 && Math.abs(s.ty - s.cy) < 0.04) {
          s.cx = s.tx;
          s.cy = s.ty;
        } else {
          moving = true;
        }
        if (s.cx === 0 && s.cy === 0 && s.tx === 0 && s.ty === 0) {
          el.style.translate = "";
          activeMags.delete(el);
        } else {
          el.style.translate = `${s.cx.toFixed(2)}px ${s.cy.toFixed(2)}px`;
        }
      }
      if (moving) magRaf = requestAnimationFrame(stepMag);
    };

    const scheduleMag = () => {
      if (!magRaf) magRaf = requestAnimationFrame(stepMag);
    };

    let currentMagEl = null;
    let currentMagRect = null;

    const releaseMag = () => {
      if (currentMagEl) {
        const s = getMagState(currentMagEl);
        s.tx = 0;
        s.ty = 0;
        activeMags.add(currentMagEl);
        scheduleMag();
        currentMagEl = null;
        currentMagRect = null;
      }
    };

    const onPointerMove = (e) => {
      if (isPaused() || prefersReduced() || e.pointerType === "touch") return;
      const target = e.target;
      if (!target || typeof target.closest !== "function") return;

      // Spotlight update
      const nextSpot = target.closest(SPOT_SELECTOR);
      if (nextSpot !== spotEl) {
        clearSpot();
        spotEl = nextSpot;
        spotRect = spotEl ? spotEl.getBoundingClientRect() : null;
      }
      if (spotEl && spotRect) {
        spotX = e.clientX;
        spotY = e.clientY;
        if (!spotRaf) spotRaf = requestAnimationFrame(flushSpot);
      }

      // Magnetic hover update
      const nextMag = target.closest(MAG_SELECTOR);
      if (nextMag !== currentMagEl) {
        releaseMag();
        currentMagEl = nextMag;
        currentMagRect = currentMagEl ? currentMagEl.getBoundingClientRect() : null;
      }
      if (currentMagEl && currentMagRect && currentMagRect.width > 0 && currentMagRect.height > 0) {
        const nx = clamp(((e.clientX - currentMagRect.left) / currentMagRect.width) * 2 - 1, -1, 1);
        const ny = clamp(((e.clientY - currentMagRect.top) / currentMagRect.height) * 2 - 1, -1, 1);
        const s = getMagState(currentMagEl);
        s.tx = nx * 4;
        s.ty = ny * 3.5;
        activeMags.add(currentMagEl);
        scheduleMag();
      }
    };

    // Invalidate cached bounding rect on scroll so zero layout drift happens
    const invalidateRects = () => {
      if (spotEl) spotRect = spotEl.getBoundingClientRect();
      if (currentMagEl) currentMagRect = currentMagEl.getBoundingClientRect();
    };

    const onPointerLeave = () => {
      clearSpot();
      releaseMag();
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", invalidateRects, { passive: true });
    window.addEventListener("resize", invalidateRects, { passive: true });
    window.addEventListener("blur", onPointerLeave, { passive: true });

    const pause = () => {
      clearSpot();
      releaseMag();
      if (spotRaf) {
        cancelAnimationFrame(spotRaf);
        spotRaf = null;
      }
    };

    return { pause, resume: () => {} };
  }

  function initThemeSceneEngine() {
    const canvas = document.getElementById("plexusCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // Hide legacy aurora shader canvas (unified inside this 13-scene engine)
    const oldAurora = document.getElementById("auroraShaderCanvas");
    if (oldAurora) oldAurora.style.display = "none";

    let W = window.innerWidth;
    let H = window.innerHeight;
    let theme = document.documentElement.getAttribute("data-theme") || "dark";
    let t = 0;
    let lastNow = performance.now();
    let rafId = null;
    let scrollY = window.scrollY || 0;
    let smoothScroll = scrollY;
    let sceneFade = 1;
    const mouse = { x: W * 0.5, y: H * 0.5, tx: W * 0.5, ty: H * 0.5, nx: 0, ny: 0, active: false };
    let entities = [];
    let secondaryEntities = [];
    let ripples = [];
    let spriteCache = {};

    const isPaused = () =>
      document.documentElement.getAttribute("data-motion") === "paused" ||
      document.hidden ||
      document.body.classList.contains("modal-open");

    const polish = initInteractivePolish(isPaused);

    const buildSprites = (meta) => {
      spriteCache = {
        accentGlow: createGlowSprite(meta.accent, [
          [0, 1],
          [0.32, 0.42],
          [0.68, 0.1],
          [1, 0]
        ]),
        secondaryGlow: createGlowSprite(meta.secondary, [
          [0, 1],
          [0.34, 0.4],
          [0.7, 0.09],
          [1, 0]
        ]),
        deepGlow: createGlowSprite(meta.deep, [
          [0, 1],
          [0.36, 0.36],
          [0.72, 0.08],
          [1, 0]
        ]),
        bokehAccent: createGlowSprite(meta.accent, [
          [0, 0.24],
          [0.62, 0.12],
          [0.86, 0.34],
          [0.95, 0.12],
          [1, 0]
        ]),
        bokehSecondary: createGlowSprite(meta.secondary, [
          [0, 0.22],
          [0.62, 0.11],
          [0.86, 0.3],
          [0.95, 0.1],
          [1, 0]
        ]),
        warmCore: createGlowSprite([255, 244, 214], [
          [0, 1],
          [0.24, 0.72],
          [0.55, 0.18],
          [1, 0]
        ])
      };
      if (theme === "breeze") {
        spriteCache.diamondWhite = createDiamondFacetSprite([255, 255, 255], 0.85, 0.92);
        spriteCache.diamondCyan = createDiamondFacetSprite(meta.secondary, 0.68, 0.78);
        spriteCache.diamondAccent = createDiamondFacetSprite(meta.accent, 0.52, 0.65);
      } else if (theme === "light") {
        spriteCache.leafShadowTop = createLeafShadowSprite(meta.secondary, 0);
        spriteCache.leafShadowBot = createLeafShadowSprite(meta.secondary, 1);
      }
    };

    const drawSprite = (sprite, x, y, radius, alpha) => {
      if (!sprite || alpha <= 0.002 || radius <= 0.5) return;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
      ctx.globalAlpha = 1;
    };

    const buildEntities = () => {
      const meta = SCENE_META[theme] || SCENE_META.dark;
      buildSprites(meta);
      entities = [];
      secondaryEntities = [];
      ripples = [];
      const mobile = W < 700;

      if (theme === "dark") {
        // Depth-layered champagne bokeh
        const n = mobile ? 10 : 18;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.3, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: (mobile ? 24 : 34) + depth * (mobile ? 56 : 96),
            vx: rand(-0.14, 0.14) * (0.5 + depth * 0.5),
            vy: rand(-0.24, -0.06) * (0.5 + depth * 0.6),
            depth,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.14, 0.34) * (0.55 + depth * 0.45),
            warm: Math.random() > 0.45
          });
        }
        // Ultra-fine floating gold dust
        const d = mobile ? 30 : 64;
        for (let i = 0; i < d; i++) {
          const depth = rand(0.2, 1);
          secondaryEntities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 0.6 + depth * 1.45,
            vx: rand(-0.14, 0.14),
            vy: rand(-0.34, -0.09) * (0.45 + depth * 0.7),
            depth,
            phase: rand(0, Math.PI * 2),
            twinkle: rand(1.1, 2.6)
          });
        }
      } else if (theme === "light") {
        // Sunlit Atrium: warm golden dust motes drifting across the room (clipped to sunbeams!)
        const d = mobile ? 34 : 68;
        for (let i = 0; i < d; i++) {
          const depth = rand(0.28, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 0.95 + depth * 2.1,
            vx: rand(0.08, 0.28) * (0.5 + depth * 0.5),
            vy: rand(-0.22, 0.14) * (0.45 + depth * 0.6),
            depth,
            phase: rand(0, Math.PI * 2),
            twinkle: rand(0.9, 2.3),
            alpha: rand(0.45, 0.9) * (0.45 + depth * 0.55)
          });
        }
      } else if (theme === "ocean") {
        // Pelagic Currents: pre-warmed long sweeping harmonic curl-field ribbons + active sonar echo rings
        const n = mobile ? 22 : 42;
        const sampleCurlAngle = (x, y, depth) =>
          Math.sin(x * 0.002 + smoothScroll * 0.0005) *
            Math.cos(y * 0.0022) *
            Math.PI *
            1.4 +
          Math.sin(depth * 3) * 0.35;

        for (let i = 0; i < n; i++) {
          const depth = rand(0.32, 1);
          const maxLen = Math.round((mobile ? 28 : 42) + depth * 28);
          let x = rand(-W * 0.05, W * 1.05);
          let y = rand(-H * 0.05, H * 1.05);
          const speed = rand(1.1, 2.0) * (0.6 + depth * 0.55);
          const hist = [[x, y]];
          // Pre-integrate streamline history so sweeping ribbons appear immediately on Frame 1
          for (let k = 0; k < maxLen - 1; k++) {
            const ang = sampleCurlAngle(x, y, depth);
            x += Math.cos(ang) * speed * 1.9;
            y += Math.sin(ang) * speed * 1.9;
            hist.push([x, y]);
          }
          entities.push({
            x,
            y,
            hist,
            maxLen,
            speed,
            width: 1.15 + depth * 1.75,
            depth,
            life: rand(0.15, 0.85),
            lifeSpeed: rand(0.055, 0.11),
            bright: Math.random() > 0.38
          });
        }
        // Slow deep-sea sonar anchor beacons + 1 active pulse ring on Frame 1
        const beacons = mobile ? 2 : 3;
        for (let i = 0; i < beacons; i++) {
          secondaryEntities.push({
            x: W * (0.2 + i * (mobile ? 0.6 : 0.3)),
            y: H * rand(0.28, 0.78),
            timer: rand(0, 4.0),
            interval: rand(4.5, 6.8)
          });
        }
        ripples.push({
          x: W * (mobile ? 0.5 : 0.64),
          y: H * 0.58,
          r: Math.min(W, H) * 0.1,
          maxR: Math.min(W, H) * 0.36,
          alpha: 0.28
        });
      } else if (theme === "sunrise") {
        // Luminous golden pollen drift
        const n = mobile ? 28 : 58;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.25, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 1.2 + depth * 3.0,
            vx: rand(0.14, 0.48) * (0.5 + depth * 0.6),
            vy: rand(-0.24, 0.12),
            depth,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.18, 0.48) * (0.5 + depth * 0.5)
          });
        }
      } else if (theme === "dune") {
        // Warm wind-drift haze ribbons & fine sand shimmer
        const n = mobile ? 32 : 68;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.25, 1);
          entities.push({
            x: rand(0, W),
            y: rand(H * 0.12, H * 0.96),
            len: rand(10, 32) * depth,
            vx: rand(0.9, 2.5) * (0.45 + depth * 0.7),
            vy: rand(-0.08, 0.12),
            depth,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.06, 0.19) * depth
          });
        }
        const hCount = mobile ? 4 : 6;
        for (let i = 0; i < hCount; i++) {
          secondaryEntities.push({
            x: rand(-W * 0.3, W * 0.9),
            y: H * rand(0.42, 0.88),
            w: rand(W * 0.28, W * 0.55),
            h: rand(34, 72),
            vx: rand(0.3, 0.7),
            alpha: rand(0.04, 0.09)
          });
        }
      } else if (theme === "lavender") {
        // Iridescent glass refraction orbs
        const n = mobile ? 9 : 16;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.35, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: (mobile ? 18 : 24) + depth * (mobile ? 38 : 62),
            vy: rand(-0.2, -0.52) * (0.5 + depth * 0.55),
            vx: rand(-0.12, 0.12),
            depth,
            phase: rand(0, Math.PI * 2),
            hueShift: rand(0, Math.PI * 2),
            alpha: rand(0.2, 0.38) * (0.55 + depth * 0.45)
          });
        }
        // Subtle pearl flecks
        const p = mobile ? 14 : 26;
        for (let i = 0; i < p; i++) {
          secondaryEntities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: rand(1.0, 2.4),
            vy: rand(-0.28, -0.1),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.18, 0.42)
          });
        }
      } else if (theme === "platinum") {
        // Chrome Louvers: sculptural layered diagonal brushed-aluminum & frosted-glass ribbons
        const diag = Math.hypot(W, H);
        const count = mobile ? 6 : 9;
        for (let i = 0; i < count; i++) {
          const frac = i / Math.max(1, count - 1) - 0.5;
          const depth = 0.42 + (i % 3) * 0.28;
          entities.push({
            offset: frac * diag * 0.88,
            baseWidth: (mobile ? 56 : 74) + (i % 3) * (mobile ? 28 : 42),
            depth,
            phase: i * 1.15 + rand(0, 0.6),
            speed: 0.22 + (i % 3) * 0.08,
            sheenPos: rand(-0.45, 0.45),
            sheenSpeed: rand(0.07, 0.15) * (i % 2 === 0 ? 1 : -1),
            brushed: i % 2 === 0,
            alpha: 0.58 + depth * 0.4
          });
        }
        entities.sort((a, b) => a.depth - b.depth);
      } else if (theme === "bloom") {
        // Silk Guilloché: sculptural couture Lissajous/rose thread loops
        const baseScale = Math.min(W, H);
        entities = [
          {
            cx: mobile ? 0.14 : 0.16,
            cy: mobile ? 0.24 : 0.3,
            rx: baseScale * (mobile ? 0.38 : 0.34),
            ry: baseScale * (mobile ? 0.3 : 0.28),
            p: 3,
            q: 2,
            threads: mobile ? 6 : 9,
            spread: 0.095,
            speed: 0.14,
            phase: 0.3,
            rotSpeed: 0.025,
            alpha: 0.17,
            tone: "accent"
          },
          {
            cx: mobile ? 0.88 : 0.86,
            cy: mobile ? 0.72 : 0.68,
            rx: baseScale * (mobile ? 0.42 : 0.38),
            ry: baseScale * (mobile ? 0.34 : 0.31),
            p: 5,
            q: 4,
            threads: mobile ? 6 : 9,
            spread: 0.08,
            speed: -0.11,
            phase: 1.9,
            rotSpeed: -0.02,
            alpha: 0.14,
            tone: "deep"
          },
          {
            cx: 0.54,
            cy: 0.92,
            rx: W * (mobile ? 0.44 : 0.36),
            ry: baseScale * (mobile ? 0.18 : 0.21),
            p: 4,
            q: 3,
            threads: mobile ? 5 : 7,
            spread: 0.11,
            speed: 0.09,
            phase: 3.4,
            rotSpeed: 0.012,
            alpha: 0.11,
            tone: "secondary"
          }
        ];
        // Delicate rotating silk-node diamond glints
        const glints = mobile ? 5 : 9;
        for (let i = 0; i < glints; i++) {
          secondaryEntities.push({
            x: rand(W * 0.06, W * 0.94),
            y: rand(H * 0.08, H * 0.92),
            r: rand(3.5, 6.8),
            phase: rand(0, Math.PI * 2),
            speed: rand(0.45, 0.95),
            rot: rand(0, Math.PI * 2)
          });
        }
      } else if (theme === "forge") {
        // Curling incandescent embers & ash sparks with heat-drift curves
        const n = mobile ? 36 : 74;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.25, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 0.9 + depth * 2.5,
            vy: rand(-0.85, -2.5) * (0.5 + depth * 0.65),
            wobble: rand(0.7, 1.9),
            amp: rand(14, 48) * depth,
            depth,
            phase: rand(0, Math.PI * 2),
            ember: Math.random() > 0.28,
            spark: Math.random() > 0.65
          });
        }
      } else if (theme === "breeze") {
        // Arctic Icefall: 5 sweeping crystalline glacial silk veils
        entities = [
          { xFrac: 0.06, width: mobile ? 0.34 : 0.26, len: 1.06, sway: 28, speed: 0.2,  phase: 0.3, depth: 0.58, alpha: 0.56 },
          { xFrac: 0.27, width: mobile ? 0.38 : 0.29, len: 0.96, sway: 34, speed: -0.17, phase: 1.8, depth: 0.78, alpha: 0.64 },
          { xFrac: 0.50, width: mobile ? 0.34 : 0.24, len: 0.88, sway: 26, speed: 0.24, phase: 3.1, depth: 0.52, alpha: 0.46 },
          { xFrac: 0.72, width: mobile ? 0.40 : 0.30, len: 1.04, sway: 36, speed: -0.21, phase: 4.2, depth: 0.88, alpha: 0.68 },
          { xFrac: 0.91, width: mobile ? 0.32 : 0.25, len: 0.98, sway: 24, speed: 0.16, phase: 5.4, depth: 0.66, alpha: 0.54 }
        ];
        // Layered soft-focus diamond-facet refraction bokeh
        const bokehCount = mobile ? 9 : 16;
        for (let i = 0; i < bokehCount; i++) {
          const depth = rand(0.32, 1);
          secondaryEntities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: (mobile ? 26 : 36) + depth * (mobile ? 48 : 74),
            vx: rand(-0.14, 0.22) * (0.5 + depth * 0.5),
            vy: rand(-0.22, -0.05) * (0.45 + depth * 0.6),
            rot: rand(-0.35, 0.35),
            vrot: rand(-0.08, 0.08),
            depth,
            phase: rand(0, Math.PI * 2),
            kind: i % 3, // 0: white, 1: cyan, 2: accent
            alpha: rand(0.24, 0.52) * (0.55 + depth * 0.45)
          });
        }
        // Gentle rising ice-mist shimmer glints
        const mistCount = mobile ? 26 : 48;
        for (let i = 0; i < mistCount; i++) {
          const depth = rand(0.25, 1);
          ripples.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 0.9 + depth * 1.9,
            vx: rand(-0.16, 0.2),
            vy: rand(-0.48, -0.14) * (0.45 + depth * 0.7),
            depth,
            phase: rand(0, Math.PI * 2),
            twinkle: rand(1.1, 2.7),
            alpha: rand(0.32, 0.78)
          });
        }
      } else if (theme === "sage") {
        // Curved botanical leaves with fine center & lateral veins
        const n = mobile ? 12 : 22;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.3, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            size: (mobile ? 11 : 13) + depth * 18,
            vy: rand(0.2, 0.55) * (0.5 + depth * 0.55),
            vx: rand(0.1, 0.36),
            rot: rand(0, Math.PI * 2),
            vrot: rand(-0.01, 0.01),
            tiltPhase: rand(0, Math.PI * 2),
            depth,
            phase: rand(0, Math.PI * 2),
            curve: rand(0.55, 0.95),
            alpha: rand(0.14, 0.34) * (0.55 + depth * 0.45)
          });
        }
        entities.sort((a, b) => a.depth - b.depth);
      } else if (theme === "slate") {
        // Boreal Aurora: 3 undulating northern-lights curtains + high-altitude star constellation
        entities = [
          { baseY: 0.24, height: H * 0.38, amp: H * 0.065, freq: 0.0021, speed: 0.22, phase: 0.0, col: "secondary", alpha: 0.19 },
          { baseY: 0.34, height: H * 0.42, amp: H * 0.08,  freq: 0.0017, speed: -0.17, phase: 2.1, col: "accent",    alpha: 0.22 },
          { baseY: 0.44, height: H * 0.32, amp: H * 0.055, freq: 0.0027, speed: 0.27, phase: 4.3, col: "deep",      alpha: 0.16 }
        ];
        const starCount = mobile ? 26 : 54;
        for (let i = 0; i < starCount; i++) {
          const depth = rand(0.3, 1);
          secondaryEntities.push({
            x: rand(0, W),
            y: rand(0, H * 0.88),
            r: 0.65 + depth * 1.45,
            depth,
            phase: rand(0, Math.PI * 2),
            twinkle: rand(0.9, 2.2),
            vx: rand(-0.02, 0.02)
          });
        }
      } else if (theme === "meadow") {
        // Velvet Eclipse: sculptural counter-rotating rose-gold & ruby orbital rings + champagne starlight
        const minSide = Math.min(W, H);
        const ringCount = mobile ? 4 : 6;
        for (let i = 0; i < ringCount; i++) {
          const frac = i / Math.max(1, ringCount - 1);
          entities.push({
            cx: 0.56 + (i % 2 === 0 ? -0.04 : 0.05),
            cy: 0.48 + (frac - 0.5) * 0.14,
            rx: minSide * (0.34 + frac * 0.52),
            ry: minSide * (0.14 + frac * 0.23),
            tilt: -0.26 + frac * 0.16,
            speed: (i % 2 === 0 ? 1 : -1) * (0.20 + (i % 3) * 0.06),
            phase: i * 1.15,
            width: 0.9 + (1 - frac) * 0.85,
            alpha: 0.18 + (1 - frac) * 0.24,
            isGold: i % 2 === 1
          });
        }
        const dustCount = mobile ? 26 : 52;
        for (let i = 0; i < dustCount; i++) {
          secondaryEntities.push({
            x: Math.random(),
            y: Math.random(),
            r: rand(0.9, 2.3),
            speed: rand(0.008, 0.022),
            phase: rand(0, Math.PI * 2),
            twinkle: rand(1.1, 2.6),
            gold: Math.random() > 0.42
          });
        }
      }
    };

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, W < 768 ? 1.5 : 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildEntities();
    };

    // ========================================================================
    // 13 DISTINCT MULTI-LAYER SCENE RENDERERS
    // ========================================================================

    // 1. dark — Obsidian Champagne: warm silk aura + diagonal volumetric shafts + bokeh & gold dust
    const drawDark = (meta, dt) => {
      const mx = mouse.nx * 26;
      const my = mouse.ny * 18;

      // Layer 1: Warm obsidian silk aura lobes
      const auraR = Math.max(W, H) * 0.62;
      drawSprite(
        spriteCache.secondaryGlow,
        W * 0.5 + Math.sin(t * 0.16) * W * 0.08 + mx,
        H * 0.24 + Math.cos(t * 0.14) * H * 0.05 + my,
        auraR,
        0.16
      );
      drawSprite(
        spriteCache.deepGlow,
        W * 0.82 + Math.cos(t * 0.12) * W * 0.06 - mx * 0.6,
        H * 0.78 + Math.sin(t * 0.15) * H * 0.05,
        auraR * 0.8,
        0.14
      );

      // Layer 2: Soft diagonal volumetric champagne shafts
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const shift = Math.sin(t * 0.18 + i * 1.65) * W * 0.075 + mx * (0.4 + i * 0.15);
        const x0 = W * (0.06 + i * 0.27) + shift;
        const wTop = 140 + (i % 2) * 55;
        const slant = H * 0.46;
        const grad = ctx.createLinearGradient(x0, 0, x0 + slant, H);
        grad.addColorStop(0, rgba(meta.accent, 0.075 + (i % 2) * 0.025));
        grad.addColorStop(0.45, rgba(meta.secondary, 0.032));
        grad.addColorStop(1, rgba(meta.secondary, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x0 - wTop * 0.5, 0);
        ctx.lineTo(x0 + wTop * 0.5, 0);
        ctx.lineTo(x0 + slant + wTop * 1.35, H);
        ctx.lineTo(x0 + slant - wTop * 0.85, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Layer 3a: Soft ringed champagne bokeh orbs
      for (const e of entities) {
        e.x += e.vx * dt * 55;
        e.y += e.vy * dt * 55;
        if (e.y < -e.r * 1.4) { e.y = H + e.r * 1.2; e.x = rand(0, W); }
        if (e.x < -e.r * 1.4) e.x = W + e.r * 1.2;
        if (e.x > W + e.r * 1.4) e.x = -e.r * 1.2;

        const px = e.x + mouse.nx * 24 * e.depth;
        const py = e.y + mouse.ny * 18 * e.depth - (smoothScroll * 0.025 * e.depth) % H;
        const wrapY = ((py + e.r * 1.5) % (H + e.r * 3) + (H + e.r * 3)) % (H + e.r * 3) - e.r * 1.5;
        const pulse = 0.72 + 0.28 * Math.sin(t * 0.55 + e.phase);
        drawSprite(e.warm ? spriteCache.bokehAccent : spriteCache.bokehSecondary, px, wrapY, e.r, e.alpha * pulse);
      }

      // Layer 3b: Ultra-fine floating gold dust specks
      for (const d of secondaryEntities) {
        d.x += d.vx * dt * 55;
        d.y += d.vy * dt * 55;
        if (d.y < -10) { d.y = H + 10; d.x = rand(0, W); }
        if (d.x < -10) d.x = W + 10;
        if (d.x > W + 10) d.x = -10;

        const tw = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(t * d.twinkle + d.phase), 1.8);
        const px = d.x + mouse.nx * 14 * d.depth;
        const py = d.y + mouse.ny * 10 * d.depth;
        drawSprite(spriteCache.accentGlow, px, py, d.r * 3.8, tw * 0.42 * (0.45 + d.depth * 0.55));
        ctx.fillStyle = rgba(meta.accent, tw * 0.65);
        ctx.beginPath();
        ctx.arc(px, py, d.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 2. light — Sunlit Atrium: architectural skylight shadow shafts + swaying corner leaf shadows + clipped dust motes
    const drawLight = (meta, dt) => {
      const mobile = W < 700;
      const cols = mobile ? 2 : 3;
      const rows = 2;

      // Gentle solar drift + subtle pointer/scroll parallax
      const driftX = Math.sin(t * 0.11) * W * 0.026 + mouse.nx * 18 - smoothScroll * 0.014;
      const driftY = Math.cos(t * 0.09) * H * 0.015 + mouse.ny * 10;

      const topY = -H * 0.06;
      const botY = H * 1.06;
      const topLeftX = W * (mobile ? -0.02 : 0.05) + driftX;
      const topRightX = W * (mobile ? 0.82 : 0.78) + driftX;
      const botLeftX = W * (mobile ? 0.22 : 0.26) + driftX * 1.18;
      const botRightX = W * (mobile ? 1.14 : 1.08) + driftX * 1.18;

      const quadPt = (u, v) => {
        const lx = topLeftX + (botLeftX - topLeftX) * v;
        const rx = topRightX + (botRightX - topRightX) * v;
        const y = topY + (botY - topY) * v + driftY * (0.35 + 0.65 * v);
        return [lx + (rx - lx) * u, y];
      };

      const mullionU = mobile ? 0.065 : 0.052;
      const transomV = 0.078;
      const panes = [];
      for (let r = 0; r < rows; r++) {
        const v0 = r / rows + (r > 0 ? transomV * 0.5 : 0);
        const v1 = (r + 1) / rows - (r < rows - 1 ? transomV * 0.5 : 0);
        for (let c = 0; c < cols; c++) {
          const u0 = c / cols + (c > 0 ? mullionU * 0.5 : 0);
          const u1 = (c + 1) / cols - (c < cols - 1 ? mullionU * 0.5 : 0);
          panes.push([
            quadPt(u0, v0),
            quadPt(u1, v0),
            quadPt(u1, v1),
            quadPt(u0, v1)
          ]);
        }
      }

      const tracePane = (q, inset = 0) => {
        // Compute centroid for slight penumbra expansion/contraction
        const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) * 0.25;
        const cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) * 0.25;
        const s = 1 - inset;
        const p0x = cx + (q[0][0] - cx) * s;
        const p0y = cy + (q[0][1] - cy) * s;
        ctx.moveTo(p0x, p0y);
        for (let i = 1; i < 4; i++) {
          ctx.lineTo(cx + (q[i][0] - cx) * s, cy + (q[i][1] - cy) * s);
        }
        ctx.closePath();
      };

      // Layer 1: Warm gallery shadow field with skylight panes cut out (soft double-pass penumbra!)
      ctx.save();
      const shadowOuterGrad = ctx.createLinearGradient(0, 0, W, H);
      shadowOuterGrad.addColorStop(0, rgba(meta.secondary, 0.085));
      shadowOuterGrad.addColorStop(0.55, rgba(meta.secondary, 0.11));
      shadowOuterGrad.addColorStop(1, rgba(meta.secondary, 0.145));

      // Outer shadow pass (wider mullions -> soft penumbra transition)
      ctx.beginPath();
      ctx.rect(-10, -10, W + 20, H + 20);
      for (const q of panes) tracePane(q, -0.025);
      ctx.fillStyle = shadowOuterGrad;
      ctx.fill("evenodd");

      // Crisp inner shadow core pass (gives architectural mullion bar definition)
      ctx.beginPath();
      ctx.rect(-10, -10, W + 20, H + 20);
      for (const q of panes) tracePane(q, 0.025);
      ctx.fillStyle = rgba(meta.secondary, 0.048);
      ctx.fill("evenodd");
      ctx.restore();

      // Layer 2a: Luminous warm morning sunlight wash filling each open window pane
      ctx.save();
      for (let i = 0; i < panes.length; i++) {
        const q = panes[i];
        const pGrad = ctx.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]);
        const isTop = i < cols;
        pGrad.addColorStop(0, rgba([255, 249, 232], isTop ? 0.62 : 0.44));
        pGrad.addColorStop(0.45, rgba([255, 240, 206], isTop ? 0.38 : 0.26));
        pGrad.addColorStop(1, rgba(meta.deep, 0.12));

        ctx.beginPath();
        tracePane(q, -0.02);
        ctx.fillStyle = pGrad;
        ctx.fill();

        // Delicate warm optical edge glow lining upper-left sunlit sill
        ctx.strokeStyle = rgba([255, 250, 235], isTop ? 0.5 : 0.32);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(q[0][0], q[0][1]);
        ctx.lineTo(q[1][0], q[1][1]);
        ctx.stroke();
      }
      ctx.restore();

      // Layer 2b: Warm ambient sunlight bounce glow near upper atrium entry
      drawSprite(spriteCache.warmCore, W * 0.34 + driftX * 0.5, H * 0.02, Math.max(W, H) * 0.48, 0.22);
      drawSprite(spriteCache.deepGlow, W * 0.62 + driftX * 0.7, H * 0.48, Math.max(W, H) * 0.54, 0.12);

      // Layer 2c: Softly swaying blurred botanical leaf-shadow silhouettes in far corners
      if (spriteCache.leafShadowTop) {
        const swayTop = Math.sin(t * 0.42) * 0.048 + Math.sin(t * 0.27 + 1.2) * 0.022;
        const sizeTop = clamp(Math.min(W, H) * (mobile ? 0.58 : 0.48), 260, 480);
        ctx.save();
        ctx.translate(W + 18 + mouse.nx * 10, -24 + mouse.ny * 6);
        ctx.rotate(swayTop);
        ctx.globalAlpha = 0.26;
        ctx.drawImage(spriteCache.leafShadowTop, -sizeTop * 0.92, -sizeTop * 0.04, sizeTop, sizeTop);
        ctx.restore();
      }
      if (spriteCache.leafShadowBot) {
        const swayBot = Math.sin(t * 0.36 + 2.1) * 0.042 + Math.cos(t * 0.22) * 0.02;
        const sizeBot = clamp(Math.min(W, H) * (mobile ? 0.5 : 0.4), 220, 420);
        ctx.save();
        ctx.translate(-18 - mouse.nx * 8, H + 18 - mouse.ny * 6);
        ctx.rotate(swayBot);
        ctx.globalAlpha = 0.22;
        ctx.drawImage(spriteCache.leafShadowBot, -sizeBot * 0.08, -sizeBot * 0.92, sizeBot, sizeBot);
        ctx.restore();
      }

      // Layer 3: Sunlit dust motes glowing STRICTLY inside the sunlit window panes!
      ctx.save();
      ctx.beginPath();
      for (const q of panes) tracePane(q, -0.01);
      ctx.clip();

      for (const e of entities) {
        e.x += e.vx * dt * 42;
        e.y += (e.vy + Math.sin(t * 0.72 + e.phase) * 0.14) * dt * 42;
        if (e.x > W + 16) e.x = -16;
        if (e.y < -16) e.y = H + 16;
        if (e.y > H + 16) e.y = -16;

        const tw = 0.38 + 0.62 * Math.pow(0.5 + 0.5 * Math.sin(t * e.twinkle + e.phase), 1.5);
        const px = e.x + mouse.nx * 14 * e.depth;
        const py = e.y + mouse.ny * 10 * e.depth;

        drawSprite(spriteCache.warmCore, px, py, e.r * 3.8, e.alpha * tw * 0.58);
        ctx.fillStyle = rgba(meta.accent, e.alpha * tw * 0.48);
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba([255, 252, 240], e.alpha * tw * 0.85);
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // 3. ocean — Pelagic Currents: bioluminescent curl-field streamlines + subtle sonar echo rings
    const drawOcean = (meta, dt) => {
      // Layer 1: Quiet deep bathyal vignette glows
      drawSprite(spriteCache.deepGlow, W * 0.18 + mouse.nx * 24, H * 0.22 + mouse.ny * 16, Math.max(W, H) * 0.55, 0.16);
      drawSprite(spriteCache.accentGlow, W * 0.82 - mouse.nx * 20, H * 0.78 - mouse.ny * 14, Math.max(W, H) * 0.52, 0.12);

      // Layer 2: Deep sonar pulse rings emitted periodically from drifting pelagic anchors
      for (const b of secondaryEntities) {
        b.timer += dt;
        if (b.timer >= b.interval) {
          b.timer = 0;
          b.x = clamp(b.x + rand(-90, 90), W * 0.12, W * 0.88);
          b.y = clamp(b.y + rand(-80, 80), H * 0.18, H * 0.86);
          if (ripples.length < 6) {
            ripples.push({ x: b.x, y: b.y, r: 6, maxR: Math.min(W, H) * rand(0.28, 0.42), alpha: 0.24 });
          }
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 42 * dt;
        const p = rp.r / rp.maxR;
        if (p >= 1) { ripples.splice(i, 1); continue; }
        const fade = Math.pow(1 - p, 2.2) * rp.alpha;
        ctx.strokeStyle = rgba(meta.secondary, fade);
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(rp.x + mouse.nx * 14, rp.y + mouse.ny * 10, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        if (rp.r > 22) {
          ctx.strokeStyle = rgba(meta.accent, fade * 0.55);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(rp.x + mouse.nx * 14, rp.y + mouse.ny * 10, rp.r - 18, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Layer 3: Continuous harmonic curl-field current streamlines (head bright, tail dissolved)
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const stepScale = dt * 60;
      for (const e of entities) {
        e.life += e.lifeSpeed * dt;
        if (e.life >= 1 || e.x < -60 || e.x > W + 60 || e.y < -60 || e.y > H + 60) {
          e.x = rand(0, W);
          e.y = rand(0, H);
          e.hist = [[e.x, e.y]];
          e.life = 0;
        }

        // Smooth oceanic curl field + gentle tangential flow around cursor
        let ang =
          Math.sin(e.x * 0.0021 + t * 0.22 + smoothScroll * 0.0005) *
            Math.cos(e.y * 0.0023 - t * 0.16) *
            Math.PI *
            1.45 +
          Math.sin(t * 0.12 + e.depth * 3) * 0.35;

        const dx = e.x - mouse.x;
        const dy = e.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 220 && d > 1) {
          const swirl = (1 - d / 220) * 0.9;
          ang += swirl * Math.sin(Math.atan2(dy, dx) - ang);
        }

        e.x += Math.cos(ang) * e.speed * stepScale;
        e.y += Math.sin(ang) * e.speed * stepScale;
        e.hist.push([e.x, e.y]);
        if (e.hist.length > e.maxLen) e.hist.shift();

        if (e.hist.length < 3) continue;
        const env = Math.sin(e.life * Math.PI);
        const col = e.bright ? meta.secondary : meta.accent;

        // Draw segmented fade from dissolved tail to luminous tip
        const len = e.hist.length;
        const seg = Math.max(1, Math.floor(len / 5));
        for (let s = 0; s < len - 1; s += seg) {
          const endIdx = Math.min(len - 1, s + seg);
          const frac = endIdx / (len - 1);
          const alpha = env * Math.pow(frac, 1.4) * (0.22 + e.depth * 0.32);
          if (alpha <= 0.005) continue;
          ctx.beginPath();
          ctx.moveTo(e.hist[s][0], e.hist[s][1]);
          for (let k = s + 1; k <= endIdx; k++) {
            ctx.lineTo(e.hist[k][0], e.hist[k][1]);
          }
          ctx.strokeStyle = rgba(col, alpha);
          ctx.lineWidth = e.width * (0.3 + 0.7 * frac);
          ctx.stroke();
        }
        // Soft bioluminescent head node
        const tip = e.hist[len - 1];
        drawSprite(e.bright ? spriteCache.secondaryGlow : spriteCache.accentGlow, tip[0], tip[1], 7.5 + e.depth * 5.0, env * 0.38);
      }
      ctx.restore();
    };

    // 4. sunrise — Golden Dawn: radiant horizon glow + drifting angled golden rays + luminous pollen
    const drawSunrise = (meta, dt) => {
      // Layer 1: Radiant dawn horizon glow (upper-right & soft low amber warmth)
      const ox = W * 0.84 + mouse.nx * 18;
      const oy = H * 0.08 + mouse.ny * 12;
      drawSprite(spriteCache.secondaryGlow, ox, oy, Math.max(W, H) * 0.68, 0.3);
      drawSprite(spriteCache.accentGlow, W * 0.5, H * 0.96, Math.max(W, H) * 0.55, 0.11);

      // Layer 2: Slowly drifting angled golden volumetric rays (organic, non-pinwheel)
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const anchor = W * (0.38 + i * 0.16) + Math.sin(t * 0.16 + i * 1.4) * 58;
        const spread = 120 + (i % 2) * 52;
        const g = ctx.createLinearGradient(anchor, 0, anchor - H * 0.48, H);
        g.addColorStop(0, rgba(meta.secondary, 0.12 + (i % 2) * 0.03));
        g.addColorStop(0.55, rgba(meta.accent, 0.04));
        g.addColorStop(1, rgba(meta.accent, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(anchor - spread * 0.35, 0);
        ctx.lineTo(anchor + spread * 0.5, 0);
        ctx.lineTo(anchor - H * 0.45 + spread * 0.85, H);
        ctx.lineTo(anchor - H * 0.45 - spread * 1.15, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Layer 3: Luminous golden pollen drift
      for (const e of entities) {
        e.x += e.vx * dt * 44;
        e.y += (e.vy + Math.sin(t * 0.9 + e.phase) * 0.18) * dt * 44;
        if (e.x > W + 24) e.x = -24;
        if (e.y < -24) e.y = H + 24;
        if (e.y > H + 24) e.y = -24;
        const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + e.phase);
        const px = e.x + mouse.nx * 14 * e.depth;
        const py = e.y + mouse.ny * 10 * e.depth;
        drawSprite(spriteCache.secondaryGlow, px, py, e.r * 3.2, e.alpha * tw * 0.65);
        ctx.fillStyle = rgba(meta.accent, e.alpha * tw * 0.72);
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 5. dune — Terracotta Horizon: 5 sculptural parallax desert ridges + sunlit crests + wind-drift haze
    const drawDune = (meta, dt) => {
      // Layer 1: Warm desert twilight glow behind upper ridges
      drawSprite(spriteCache.deepGlow, W * 0.7 + mouse.nx * 16, H * 0.34 + mouse.ny * 10, Math.max(W, H) * 0.52, 0.22);

      // Layer 2: 5 sculptural parallax desert horizon ridges
      const layers = [
        { base: 0.43, amp: 52, freq: 0.0016, speed: 0.1,  col: meta.deep,      alpha: 0.075, crest: 0.11 },
        { base: 0.54, amp: 46, freq: 0.0021, speed: 0.14, col: meta.accent,    alpha: 0.1,   crest: 0.13 },
        { base: 0.65, amp: 40, freq: 0.0026, speed: 0.18, col: meta.deep,      alpha: 0.135, crest: 0.15 },
        { base: 0.76, amp: 33, freq: 0.0032, speed: 0.22, col: meta.accent,    alpha: 0.165, crest: 0.17 },
        { base: 0.87, amp: 26, freq: 0.0039, speed: 0.26, col: meta.secondary, alpha: 0.2,   crest: 0.16 }
      ];
      layers.forEach((L, idx) => {
        const scrollShift = smoothScroll * (0.008 + idx * 0.007);
        const mShiftX = mouse.nx * (6 + idx * 5);
        const mShiftY = mouse.ny * (3 + idx * 3);

        ctx.beginPath();
        ctx.moveTo(-20, H + 10);
        const pts = [];
        for (let x = -20; x <= W + 24; x += 22) {
          const y =
            H * L.base -
            scrollShift +
            mShiftY +
            Math.sin((x + mShiftX) * L.freq + t * L.speed + idx * 1.7) * L.amp +
            Math.cos((x + mShiftX) * L.freq * 0.48 - t * L.speed * 0.55 + idx) * (L.amp * 0.38);
          pts.push([x, y]);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W + 24, H + 10);
        ctx.closePath();

        const g = ctx.createLinearGradient(0, H * (L.base - 0.08), 0, H);
        g.addColorStop(0, rgba(L.col, L.alpha * 1.15));
        g.addColorStop(1, rgba(L.col, L.alpha * 0.35));
        ctx.fillStyle = g;
        ctx.fill();

        // Crisp sunlit ridge crest line
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
          else ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.strokeStyle = rgba([255, 240, 224], L.crest * 1.25);
        ctx.lineWidth = 1.0;
        ctx.stroke();
      });

      // Layer 3a: Soft warm wind-drift haze bands
      for (const h of secondaryEntities) {
        h.x += h.vx * dt * 45;
        if (h.x > W + h.w * 0.6) h.x = -h.w * 0.8;
        const grad = ctx.createLinearGradient(h.x, h.y, h.x + h.w, h.y);
        grad.addColorStop(0, rgba(meta.deep, 0));
        grad.addColorStop(0.5, rgba([255, 242, 226], h.alpha * 1.4));
        grad.addColorStop(1, rgba(meta.deep, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(h.x, h.y - h.h * 0.5, h.w, h.h);
      }

      // Layer 3b: Delicate wind-swept sand drift streaks
      ctx.save();
      ctx.lineCap = "round";
      for (const e of entities) {
        e.x += e.vx * dt * 52;
        e.y += (e.vy + Math.sin(t * 0.7 + e.phase) * 0.08) * dt * 52;
        if (e.x > W + 40) { e.x = -40; e.y = rand(H * 0.12, H * 0.96); }
        ctx.strokeStyle = rgba(meta.accent, e.alpha);
        ctx.lineWidth = 0.85 + e.depth * 0.45;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - e.len, e.y - e.vy * 3);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 6. lavender — Iris Prism: pastel prism aurora wash + iridescent glass refraction orbs
    const drawLavender = (meta, dt) => {
      // Layer 1: Soft pastel prism aurora wash
      const rA = Math.max(W, H) * 0.52;
      drawSprite(spriteCache.secondaryGlow, W * 0.25 + Math.sin(t * 0.2) * 80 + mouse.nx * 20, H * 0.28 + mouse.ny * 14, rA, 0.2);
      drawSprite(spriteCache.accentGlow, W * 0.78 + Math.cos(t * 0.18) * 70 - mouse.nx * 18, H * 0.65, rA * 0.92, 0.15);
      const blushSprite = spriteCache.deepGlow;
      drawSprite(blushSprite, W * 0.54 + Math.sin(t * 0.14 + 2) * 65, H * 0.16, rA * 0.72, 0.12);

      // Layer 2 & 3: Iridescent glass refraction orbs with crisp specular rims
      for (const e of entities) {
        e.y += e.vy * dt * 54;
        e.x += (e.vx + Math.sin(t * 0.48 + e.phase) * 0.2) * dt * 54;
        if (e.y < -e.r * 2) { e.y = H + e.r * 1.6; e.x = rand(0, W); }
        if (e.x < -e.r * 2) e.x = W + e.r * 1.5;
        if (e.x > W + e.r * 2) e.x = -e.r * 1.5;

        const px = e.x + mouse.nx * 22 * e.depth;
        const py = e.y + mouse.ny * 16 * e.depth;

        const g = ctx.createRadialGradient(px - e.r * 0.28, py - e.r * 0.3, e.r * 0.08, px, py, e.r);
        g.addColorStop(0, "rgba(255, 255, 255, 0.44)");
        g.addColorStop(0.55, rgba(meta.secondary, 0.07));
        g.addColorStop(0.84, rgba(meta.accent, e.alpha * 0.36));
        g.addColorStop(0.95, "rgba(186, 152, 232, 0.18)");
        g.addColorStop(1, "rgba(232, 160, 212, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, e.r, 0, Math.PI * 2);
        ctx.fill();

        // Crisp subtle refractive rim
        ctx.strokeStyle = rgba(meta.accent, e.alpha * 0.34);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(px, py, e.r, 0, Math.PI * 2);
        ctx.stroke();

        // Prism spectral rim arc (cyan-violet side)
        ctx.strokeStyle = "rgba(147, 197, 253, 0.42)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.94, Math.PI * 0.18, Math.PI * 0.56);
        ctx.stroke();

        // Crisp specular highlight arc
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.76, Math.PI * 1.14, Math.PI * 1.48);
        ctx.stroke();
      }

      // Fine luminous pearl flecks
      for (const p of secondaryEntities) {
        p.y += p.vy * dt * 50;
        if (p.y < -12) { p.y = H + 12; p.x = rand(0, W); }
        const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + p.phase);
        ctx.fillStyle = rgba(meta.accent, p.alpha * tw);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 7. platinum — Chrome Louvers: sculptural layered brushed-aluminum & frosted-glass kinetic louver ribbons
    const drawPlatinum = (meta, dt) => {
      // Layer 1: Crisp studio skylight wash & subtle anodized depth corner
      const glowR = Math.max(W, H) * 0.65;
      drawSprite(spriteCache.secondaryGlow, W * 0.85 - mouse.nx * 18, H * 0.82 - mouse.ny * 12, glowR, 0.16);
      drawSprite(spriteCache.deepGlow, W * 0.14 + mouse.nx * 22, H * 0.16 + mouse.ny * 14, glowR * 0.8, 0.06);

      const angle = 0.43; // Architectural diagonal slope (upper-left → lower-right)
      const ribbonLen = Math.hypot(W, H) * 1.32;
      const halfLen = ribbonLen * 0.5;

      // Layer 2 & 3: Rotating sculptural louver stack with parallax, cast bevel shadows & specular sweeps
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(angle);

      for (let i = 0; i < entities.length; i++) {
        const b = entities[i];
        // Continuous kinetic specular sweep along each aluminum blade
        b.sheenPos += b.sheenSpeed * dt;
        if (b.sheenPos > 0.72) b.sheenPos = -0.72;
        if (b.sheenPos < -0.72) b.sheenPos = 0.72;

        const breathe = Math.sin(t * b.speed + b.phase);
        const glideY =
          b.offset +
          breathe * (18 * b.depth) +
          mouse.ny * (22 * b.depth) -
          (smoothScroll * 0.032 * b.depth);
        const w = b.baseWidth * (0.9 + 0.14 * Math.sin(t * (b.speed * 0.78) + b.phase + 0.9));
        const halfW = w * 0.5;

        // 1. Soft cast bevel shadow wedge below trailing edge
        const shadowH = w * 0.56;
        const shGrad = ctx.createLinearGradient(0, glideY + halfW * 0.88, 0, glideY + halfW + shadowH);
        shGrad.addColorStop(0, rgba(meta.deep, 0.115 * b.depth));
        shGrad.addColorStop(0.55, rgba(meta.accent, 0.048 * b.depth));
        shGrad.addColorStop(1, rgba(meta.accent, 0));
        ctx.fillStyle = shGrad;
        ctx.fillRect(-halfLen, glideY + halfW * 0.88, ribbonLen, shadowH);

        // 2. Sculptural brushed-aluminum / frosted-glass ribbon body
        const bodyGrad = ctx.createLinearGradient(0, glideY - halfW, 0, glideY + halfW);
        if (b.brushed) {
          bodyGrad.addColorStop(0, rgba([255, 255, 255], 0.68 * b.alpha));
          bodyGrad.addColorStop(0.16, rgba([230, 235, 242], 0.42 * b.alpha));
          bodyGrad.addColorStop(0.52, rgba(meta.secondary, 0.2 * b.alpha));
          bodyGrad.addColorStop(0.84, rgba(meta.accent, 0.16 * b.alpha));
          bodyGrad.addColorStop(1, rgba(meta.deep, 0.24 * b.alpha));
        } else {
          // Frosted architectural glass louver variant for layered depth contrast
          bodyGrad.addColorStop(0, rgba([255, 255, 255], 0.52 * b.alpha));
          bodyGrad.addColorStop(0.32, rgba([236, 240, 246], 0.28 * b.alpha));
          bodyGrad.addColorStop(0.75, rgba(meta.secondary, 0.12 * b.alpha));
          bodyGrad.addColorStop(1, rgba(meta.accent, 0.17 * b.alpha));
        }
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(-halfLen, glideY - halfW, ribbonLen, w);

        // 3. Moving anisotropic specular light sweep across the blade (reacts to pointer!)
        const sheenCenter = (b.sheenPos + mouse.nx * 0.22) * ribbonLen;
        const sheenWidth = ribbonLen * 0.22;
        const sheenGrad = ctx.createLinearGradient(
          sheenCenter - sheenWidth,
          0,
          sheenCenter + sheenWidth,
          0
        );
        sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        sheenGrad.addColorStop(0.45, rgba([255, 255, 255], 0.32 * b.depth));
        sheenGrad.addColorStop(0.55, rgba([245, 248, 252], 0.24 * b.depth));
        sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(sheenCenter - sheenWidth, glideY - halfW, sheenWidth * 2, w);

        // 4. Micro-brushed grain hairlines inside thicker brushed aluminum blades
        if (b.brushed && b.depth > 0.55) {
          ctx.strokeStyle = rgba([255, 255, 255], 0.28 * b.depth);
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-halfLen, glideY - w * 0.22);
          ctx.lineTo(halfLen, glideY - w * 0.22);
          ctx.moveTo(-halfLen, glideY + w * 0.08);
          ctx.lineTo(halfLen, glideY + w * 0.08);
          ctx.stroke();

          ctx.strokeStyle = rgba(meta.accent, 0.1 * b.depth);
          ctx.beginPath();
          ctx.moveTo(-halfLen, glideY + w * 0.28);
          ctx.lineTo(halfLen, glideY + w * 0.28);
          ctx.stroke();
        }

        // 5. Razor-crisp specular leading lip & anodized trailing bevel edge
        ctx.strokeStyle = rgba([255, 255, 255], 0.78 * b.depth);
        ctx.lineWidth = b.depth > 0.8 ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.moveTo(-halfLen, glideY - halfW + 0.5);
        ctx.lineTo(halfLen, glideY - halfW + 0.5);
        ctx.stroke();

        ctx.strokeStyle = rgba(meta.deep, 0.26 * b.depth);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-halfLen, glideY + halfW);
        ctx.lineTo(halfLen, glideY + halfW);
        ctx.stroke();
      }
      ctx.restore();
    };

    // 8. bloom — Silk Guilloché: couture parametric Lissajous silk ribbons + subtle diamond glints
    const drawBloom = (meta, _dt) => {
      // Layer 1: Quiet warm blush satin sheen wash
      const rWash = Math.max(W, H) * 0.56;
      drawSprite(spriteCache.secondaryGlow, W * 0.18 + mouse.nx * 18, H * 0.26 + mouse.ny * 12, rWash, 0.16);
      drawSprite(spriteCache.accentGlow, W * 0.84 - mouse.nx * 16, H * 0.72 - mouse.ny * 10, rWash * 0.9, 0.1);

      // Layer 2: Unfurling parametric silk guilloché ribbon loops
      ctx.save();
      ctx.lineCap = "round";
      const steps = W < 640 ? 96 : 140;
      for (const rib of entities) {
        const cx = W * rib.cx + mouse.nx * 20;
        const cy = H * rib.cy + mouse.ny * 14 - (smoothScroll * 0.025);
        const col = rib.tone === "accent" ? meta.accent : rib.tone === "deep" ? meta.deep : meta.secondary;
        const rot = t * rib.rotSpeed + rib.phase;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);

        for (let k = 0; k < rib.threads; k++) {
          const frac = (k / Math.max(1, rib.threads - 1)) - 0.5;
          const phaseOffset = rib.phase + t * rib.speed + frac * rib.spread * 3.8;
          const scaleMod = 1 + frac * 0.11;
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = (i / steps) * Math.PI * 2;
            const x = Math.sin(rib.p * u + phaseOffset) * rib.rx * scaleMod;
            const y = Math.sin(rib.q * u + phaseOffset * 0.52) * rib.ry * scaleMod;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          const threadAlpha = rib.alpha * (1 - Math.abs(frac) * 0.92);
          ctx.strokeStyle = rgba(col, Math.max(0.03, threadAlpha));
          ctx.lineWidth = k === Math.floor(rib.threads / 2) ? 1.35 : 0.85;
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // Layer 3: Delicate four-point satin diamond glints (zero petals!)
      for (const g of secondaryEntities) {
        const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * g.speed + g.phase), 2);
        const px = g.x + mouse.nx * 14;
        const py = g.y + mouse.ny * 10;
        const r = g.r * (0.7 + 0.35 * pulse);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(g.rot + t * 0.08);
        ctx.fillStyle = rgba(meta.accent, 0.22 * pulse);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.45);
        ctx.quadraticCurveTo(0, 0, r * 1.45, 0);
        ctx.quadraticCurveTo(0, 0, 0, r * 1.45);
        ctx.quadraticCurveTo(0, 0, -r * 1.45, 0);
        ctx.quadraticCurveTo(0, 0, 0, -r * 1.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };

    // 9. forge — Carbon Ember: bottom magma horizon glow + curling embers & incandescent ash sparks
    const drawForge = (meta, dt) => {
      // Layer 1: Breathing bottom magma horizon glow
      const breath = 0.88 + 0.12 * Math.sin(t * 0.42);
      const glow = ctx.createLinearGradient(0, H, 0, H * 0.28);
      glow.addColorStop(0, rgba(meta.accent, 0.22 * breath));
      glow.addColorStop(0.32, rgba(meta.deep, 0.11 * breath));
      glow.addColorStop(0.75, rgba(meta.deep, 0.025));
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      drawSprite(spriteCache.accentGlow, W * 0.5 + mouse.nx * 30, H * 1.02, W * 0.55, 0.22 * breath);

      // Layer 2 & 3: Curling embers & incandescent ash sparks with heat-drift curves
      for (const e of entities) {
        e.y += e.vy * dt * 56;
        if (e.y < -28) {
          e.y = H + rand(8, 52);
          e.x = rand(0, W);
        }
        const progress = clamp(e.y / H, 0, 1); // 1 near bottom, 0 near top
        const sway = Math.sin(t * e.wobble + e.phase + (1 - progress) * 3.2) * e.amp;
        const ex = e.x + sway + mouse.nx * 16 * e.depth;
        const fade = Math.pow(progress, 0.72) * (0.5 + 0.5 * e.depth);

        if (e.spark) {
          // Elongated incandescent micro-spark along rising heat vector
          const dx = Math.cos(t * e.wobble + e.phase + (1 - progress) * 3.2) * e.amp * 0.07;
          ctx.strokeStyle = rgba(progress > 0.4 ? meta.secondary : meta.accent, fade * 0.85);
          ctx.lineWidth = Math.max(0.7, e.r * 0.55);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(ex, e.y);
          ctx.lineTo(ex - dx, e.y + 4 + e.r * 2.2);
          ctx.stroke();
        } else {
          // Glowing ember core + cooling soft halo
          drawSprite(e.ember ? spriteCache.accentGlow : spriteCache.secondaryGlow, ex, e.y, e.r * 4.4, fade * 0.78);
          drawSprite(spriteCache.warmCore, ex, e.y, e.r * 1.5, fade * (e.ember ? 0.92 : 0.65));
        }
      }
    };

    // 10. breeze — Arctic Icefall: sweeping crystalline glacial silk veils + diamond-facet bokeh + rising ice-mist shimmer
    const drawBreeze = (meta, dt) => {
      // Layer 1: Cool glacial zenith skylight + lower frost-mist horizon bed
      const rTop = Math.max(W, H) * 0.62;
      drawSprite(spriteCache.secondaryGlow, W * 0.22 + mouse.nx * 18, H * 0.04, rTop, 0.28);
      drawSprite(spriteCache.accentGlow, W * 0.78 - mouse.nx * 16, H * 0.14, rTop * 0.85, 0.15);

      // Soft back-layer glacial mist glow near lower horizon
      const mistGrad = ctx.createLinearGradient(0, H * 0.56, 0, H);
      mistGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      mistGrad.addColorStop(0.6, rgba([255, 255, 255], 0.34));
      mistGrad.addColorStop(1, rgba(meta.secondary, 0.18));
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, H * 0.56, W, H * 0.44);

      // Layer 2: Back-depth diamond-facet refraction bokeh (behind front silk veils)
      for (const b of secondaryEntities) {
        if (b.depth >= 0.62) continue;
        b.x += b.vx * dt * 45;
        b.y += b.vy * dt * 45;
        b.rot += b.vrot * dt * 0.8;
        if (b.y < -b.r * 1.4) { b.y = H + b.r * 1.2; b.x = rand(0, W); }
        if (b.x < -b.r * 1.4) b.x = W + b.r * 1.2;
        if (b.x > W + b.r * 1.4) b.x = -b.r * 1.2;

        const sp = b.kind === 0 ? spriteCache.diamondWhite : b.kind === 1 ? spriteCache.diamondCyan : spriteCache.diamondAccent;
        const pulse = 0.72 + 0.28 * Math.sin(t * 0.75 + b.phase);
        ctx.save();
        ctx.translate(b.x + mouse.nx * 18 * b.depth, b.y + mouse.ny * 12 * b.depth);
        ctx.rotate(b.rot);
        ctx.globalAlpha = b.alpha * pulse;
        ctx.drawImage(sp, -b.r, -b.r, b.r * 2, b.r * 2);
        ctx.restore();
      }

      // Layer 3: Sweeping translucent crystalline glacial silk veils
      const steps = W < 700 ? 18 : 26;
      for (const v of entities) {
        const cx = W * v.xFrac + mouse.nx * (24 * v.depth);
        const veilW = W * v.width;
        const veilH = H * v.len;
        const leftPts = [];
        const rightPts = [];
        const creasePts = [];

        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          const y = -28 + f * (veilH + 28);
          const taper = 1 - f * 0.22;
          const drift =
            Math.sin(f * Math.PI * 1.7 + t * v.speed + v.phase) * v.sway +
            Math.cos(f * Math.PI * 0.9 - t * v.speed * 0.65 + v.phase) * (v.sway * 0.45) +
            f * W * 0.08;
          const hw = veilW * 0.5 * taper * (0.86 + 0.14 * Math.sin(f * 3.1 + t * 0.3 + v.phase));
          leftPts.push([cx + drift - hw, y]);
          rightPts.push([cx + drift + hw, y]);
          creasePts.push([cx + drift - hw * 0.22 + Math.sin(f * 4.5 + t * 0.45 + v.phase) * 8, y]);
        }

        // Cross-silk gradient weighted vertically so icefall cascades clearly from zenith
        const topP = leftPts[0];
        const botP = rightPts[steps];
        const vg = ctx.createLinearGradient(topP[0], 0, botP[0], veilH);
        vg.addColorStop(0, rgba(meta.accent, 0.22 * v.alpha));
        vg.addColorStop(0.28, rgba(meta.secondary, 0.26 * v.alpha));
        vg.addColorStop(0.62, rgba([255, 255, 255], 0.34 * v.alpha));
        vg.addColorStop(1, rgba(meta.secondary, 0));

        ctx.beginPath();
        ctx.moveTo(leftPts[0][0], leftPts[0][1]);
        for (let i = 1; i <= steps; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
        for (let i = steps; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
        ctx.closePath();
        ctx.fillStyle = vg;
        ctx.fill();

        // Crisp crystalline cyan leading-edge refraction shadow
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          if (i === 0) ctx.moveTo(leftPts[i][0] + 2, leftPts[i][1]);
          else ctx.lineTo(leftPts[i][0] + 2, leftPts[i][1]);
        }
        const edgeFade = ctx.createLinearGradient(0, 0, 0, veilH);
        edgeFade.addColorStop(0, rgba(meta.deep, 0.24 * v.alpha));
        edgeFade.addColorStop(0.55, rgba(meta.accent, 0.16 * v.alpha));
        edgeFade.addColorStop(1, rgba(meta.accent, 0));
        ctx.strokeStyle = edgeFade;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Crisp frosted white ridge highlight along leading silk fold
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          if (i === 0) ctx.moveTo(leftPts[i][0], leftPts[i][1]);
          else ctx.lineTo(leftPts[i][0], leftPts[i][1]);
        }
        const hiFade = ctx.createLinearGradient(0, 0, 0, veilH);
        hiFade.addColorStop(0, rgba([255, 255, 255], 0.78 * v.alpha));
        hiFade.addColorStop(0.5, rgba([255, 255, 255], 0.48 * v.alpha));
        hiFade.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.strokeStyle = hiFade;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Delicate secondary inner silk crease
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          if (i === 0) ctx.moveTo(creasePts[i][0], creasePts[i][1]);
          else ctx.lineTo(creasePts[i][0], creasePts[i][1]);
        }
        ctx.strokeStyle = hiFade;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Layer 4: Foreground diamond-facet refraction bokeh (in front of silk veils)
      for (const b of secondaryEntities) {
        if (b.depth < 0.62) continue;
        b.x += b.vx * dt * 45;
        b.y += b.vy * dt * 45;
        b.rot += b.vrot * dt * 0.8;
        if (b.y < -b.r * 1.4) { b.y = H + b.r * 1.2; b.x = rand(0, W); }
        if (b.x < -b.r * 1.4) b.x = W + b.r * 1.2;
        if (b.x > W + b.r * 1.4) b.x = -b.r * 1.2;

        const sp = b.kind === 0 ? spriteCache.diamondWhite : b.kind === 1 ? spriteCache.diamondCyan : spriteCache.diamondAccent;
        const pulse = 0.72 + 0.28 * Math.sin(t * 0.75 + b.phase);
        ctx.save();
        ctx.translate(b.x + mouse.nx * 24 * b.depth, b.y + mouse.ny * 16 * b.depth);
        ctx.rotate(b.rot);
        ctx.globalAlpha = b.alpha * pulse;
        ctx.drawImage(sp, -b.r, -b.r, b.r * 2, b.r * 2);
        ctx.restore();
      }

      // Layer 5: Gentle rising ice-mist shimmer motes + delicate diamond-dust flashes
      for (const m of ripples) {
        m.x += (m.vx + Math.sin(t * 0.8 + m.phase) * 0.18) * dt * 46;
        m.y += m.vy * dt * 46;
        if (m.y < -16) { m.y = H + 14; m.x = rand(0, W); }
        if (m.x < -16) m.x = W + 14;
        if (m.x > W + 16) m.x = -14;

        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * m.twinkle + m.phase), 2.1);
        const px = m.x + mouse.nx * 14 * m.depth;
        const py = m.y + mouse.ny * 10 * m.depth;
        drawSprite(spriteCache.secondaryGlow, px, py, m.r * 4.2, m.alpha * (0.28 + tw * 0.45));

        ctx.fillStyle = rgba([255, 255, 255], m.alpha * (0.42 + tw * 0.58));
        ctx.beginPath();
        ctx.arc(px, py, m.r * 0.65, 0, Math.PI * 2);
        ctx.fill();

        if (tw > 0.72) {
          const ray = m.r * (2.6 + tw * 2.2);
          ctx.strokeStyle = rgba(meta.accent, (tw - 0.72) * 1.45);
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(px - ray, py);
          ctx.lineTo(px + ray, py);
          ctx.moveTo(px, py - ray);
          ctx.lineTo(px, py + ray);
          ctx.stroke();
        }
      }
    };

    // 11. sage — Canopy Light: dappled canopy sunbeams + curved botanical leaf silhouettes with fine center veins
    const drawSage = (meta, dt) => {
      // Layer 1: Soft botanical skylight glow
      drawSprite(spriteCache.secondaryGlow, W * 0.16 + mouse.nx * 14, H * 0.12, Math.max(W, H) * 0.56, 0.22);

      // Layer 2: Canopy sunlight dappled beams
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(t * 0.2 + i * 1.7) * 44;
        const x0 = W * (0.04 + i * 0.24) + sway + mouse.nx * (10 + i * 3);
        const w = 110 + (i % 2) * 48;
        const slant = H * 0.42;
        const g = ctx.createLinearGradient(x0, 0, x0 + slant, H * 0.92);
        g.addColorStop(0, rgba(meta.secondary, 0.11));
        g.addColorStop(0.55, rgba(meta.accent, 0.032));
        g.addColorStop(1, rgba(meta.accent, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0 - w * 0.5, 0);
        ctx.lineTo(x0 + w * 0.5, 0);
        ctx.lineTo(x0 + slant + w * 1.15, H);
        ctx.lineTo(x0 + slant - w * 0.85, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Layer 3: Gently turning curved botanical leaves with fine center veins
      for (const e of entities) {
        e.y += e.vy * dt * 46;
        e.x += (e.vx + Math.sin(t * 0.62 + e.phase) * 0.42) * dt * 46;
        e.rot += e.vrot * dt * 46;
        if (e.y > H + 46) { e.y = -46; e.x = rand(-40, W); }
        if (e.x > W + 46) e.x = -46;

        const flip = 0.68 + 0.32 * Math.sin(t * 0.9 + e.tiltPhase);
        const px = e.x + mouse.nx * 16 * e.depth;
        const py = e.y + mouse.ny * 10 * e.depth;
        const s = e.size;
        const c = e.curve;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(e.rot);
        ctx.scale(1, flip);

        ctx.fillStyle = rgba(meta.secondary, e.alpha * 0.82);
        ctx.strokeStyle = rgba(meta.deep, e.alpha * 0.72);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(-s, 0);
        ctx.bezierCurveTo(-s * 0.45, -s * 0.48 * c, s * 0.35, -s * 0.42 * c, s, -s * 0.04);
        ctx.bezierCurveTo(s * 0.4, s * 0.46 * c, -s * 0.45, s * 0.44 * c, -s, 0);
        ctx.closePath();
        ctx.fill();

        // Fine center vein + subtle lateral veins
        ctx.beginPath();
        ctx.moveTo(-s * 0.92, 0);
        ctx.quadraticCurveTo(0, -s * 0.06, s * 0.9, -s * 0.03);
        ctx.stroke();

        if (e.depth > 0.55) {
          ctx.lineWidth = 0.55;
          ctx.strokeStyle = rgba(meta.deep, e.alpha * 0.42);
          ctx.beginPath();
          ctx.moveTo(-s * 0.3, -s * 0.01);
          ctx.lineTo(s * 0.02, -s * 0.22 * c);
          ctx.moveTo(-s * 0.12, -s * 0.02);
          ctx.lineTo(s * 0.2, s * 0.21 * c);
          ctx.moveTo(s * 0.25, -s * 0.03);
          ctx.lineTo(s * 0.52, -s * 0.17 * c);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    // 12. slate — Boreal Aurora: undulating vertical-shimmer aurora curtains + cursor star constellation
    const drawSlate = (meta, dt) => {
      // Layer 1: Calm sub-arctic zenith wash
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
      skyGrad.addColorStop(0, rgba(meta.deep, 0.2));
      skyGrad.addColorStop(0.55, rgba(meta.deep, 0.06));
      skyGrad.addColorStop(1, "rgba(16, 21, 28, 0)");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H * 0.72);

      // Layer 2: Crisp parallax stars + subtle Nordic constellation lines near cursor
      const starPts = [];
      for (const s of secondaryEntities) {
        s.x += s.vx * dt * 40;
        if (s.x < -6) s.x = W + 6;
        if (s.x > W + 6) s.x = -6;
        const px = s.x + mouse.nx * 14 * s.depth;
        const py = s.y + mouse.ny * 10 * s.depth;
        const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * s.twinkle + s.phase), 1.6);

        ctx.fillStyle = rgba(meta.secondary, tw * (0.35 + 0.4 * s.depth));
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();

        const dMouse = Math.hypot(px - mouse.x, py - mouse.y);
        if (dMouse < 185) {
          starPts.push({ x: px, y: py, w: 1 - dMouse / 185 });
        }
      }
      if (starPts.length > 1) {
        ctx.save();
        ctx.lineWidth = 0.75;
        for (let i = 0; i < starPts.length; i++) {
          for (let j = i + 1; j < starPts.length; j++) {
            const dist = Math.hypot(starPts[i].x - starPts[j].x, starPts[i].y - starPts[j].y);
            if (dist < 130) {
              const a = (1 - dist / 130) * Math.min(starPts[i].w, starPts[j].w) * 0.34;
              ctx.strokeStyle = rgba(meta.secondary, a);
              ctx.beginPath();
              ctx.moveTo(starPts[i].x, starPts[i].y);
              ctx.lineTo(starPts[j].x, starPts[j].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // Layer 3: Seamless undulating Aurora Borealis silk ribbons (ZERO vertical pinstripe seams!)
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const segStep = W < 640 ? 22 : 26;
      for (const cur of entities) {
        const col = cur.col === "secondary" ? meta.secondary : cur.col === "accent" ? meta.accent : meta.deep;
        const sprite = cur.col === "secondary" ? spriteCache.secondaryGlow : cur.col === "accent" ? spriteCache.accentGlow : spriteCache.deepGlow;
        const baseY = H * cur.baseY - (smoothScroll * 0.02);
        const h = cur.height;

        // Soft glowing luminescence lobes drifting organically along the curtain wave
        const lobeCount = W < 640 ? 4 : 6;
        for (let l = 0; l < lobeCount; l++) {
          const lx = ((l + 0.5) / lobeCount) * W + Math.sin(t * cur.speed * 1.1 + l * 1.7 + cur.phase) * W * 0.07 + mouse.nx * 18;
          const wave =
            Math.sin(lx * cur.freq + t * cur.speed + cur.phase) * cur.amp +
            Math.cos(lx * cur.freq * 1.9 - t * cur.speed * 0.65 + cur.phase) * (cur.amp * 0.36);
          const ly = baseY + wave + mouse.ny * 10 - h * 0.16;
          drawSprite(sprite, lx, ly, h * 0.85, cur.alpha * (0.58 + 0.32 * Math.sin(t * 0.5 + l * 2.1 + cur.phase)));
        }

        // Smooth continuous filled silk curtain band (top dissolved, bottom edge softly luminous)
        ctx.beginPath();
        const topPts = [];
        for (let x = -segStep; x <= W + segStep; x += segStep) {
          const wave =
            Math.sin(x * cur.freq + t * cur.speed + cur.phase) * cur.amp +
            Math.cos(x * cur.freq * 2.05 - t * cur.speed * 0.72 + cur.phase) * (cur.amp * 0.38);
          const lowerY = baseY + wave + mouse.ny * 12;
          const upperY = lowerY - h * (0.62 + 0.24 * Math.sin(x * 0.004 + t * 0.3 + cur.phase));
          topPts.push([x, upperY]);
          if (x === -segStep) ctx.moveTo(x, lowerY);
          else ctx.lineTo(x, lowerY);
        }
        for (let i = topPts.length - 1; i >= 0; i--) {
          ctx.lineTo(topPts[i][0], topPts[i][1]);
        }
        ctx.closePath();

        const ribbonGrad = ctx.createLinearGradient(0, baseY + cur.amp, 0, baseY - h * 0.82);
        ribbonGrad.addColorStop(0, rgba(col, 0));
        ribbonGrad.addColorStop(0.24, rgba(col, cur.alpha * 0.92));
        ribbonGrad.addColorStop(0.58, rgba(meta.secondary, cur.alpha * 0.44));
        ribbonGrad.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = ribbonGrad;
        ctx.fill();

        // Delicate glowing bottom silk fold edge line
        ctx.beginPath();
        for (let x = -segStep; x <= W + segStep; x += segStep) {
          const wave =
            Math.sin(x * cur.freq + t * cur.speed + cur.phase) * cur.amp +
            Math.cos(x * cur.freq * 2.05 - t * cur.speed * 0.72 + cur.phase) * (cur.amp * 0.38);
          const edgeY = baseY + wave + mouse.ny * 12 - h * 0.12;
          if (x === -segStep) ctx.moveTo(x, edgeY);
          else ctx.lineTo(x, edgeY);
        }
        ctx.strokeStyle = rgba(meta.secondary, cur.alpha * 0.72);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    };

    // 13. meadow (Bordeaux Velvet) — Velvet Eclipse: deep merlot silk halo + counter-rotating rose-gold/ruby orbital arcs + champagne starlight
    const drawMeadow = (meta, dt) => {
      const mx = mouse.nx * 24;
      const my = mouse.ny * 16 - smoothScroll * 0.02;

      // Layer 1: Rich velvet ruby-merlot atmospheric glows (left & portrait corona)
      const glowMax = Math.max(W, H);
      drawSprite(spriteCache.deepGlow, W * 0.72 + mx * 0.8, H * 0.42 + my * 0.5, glowMax * 0.58, 0.42);
      drawSprite(spriteCache.accentGlow, W * 0.22 - mx * 0.6, H * 0.68 + my * 0.4, glowMax * 0.52, 0.22);
      drawSprite(spriteCache.secondaryGlow, W * 0.58 + mx * 0.4, H * 0.18, glowMax * 0.34, 0.14);

      // Layer 2: Soft translucent diagonal velvet light fold across the dark backdrop
      ctx.save();
      ctx.translate(W * 0.52 + mx * 0.45, H * 0.5 + my * 0.25);
      ctx.rotate(-0.34 + Math.sin(t * 0.14) * 0.02);
      const foldGrad = ctx.createLinearGradient(-W * 0.45, 0, W * 0.45, 0);
      foldGrad.addColorStop(0, "rgba(148, 36, 66, 0)");
      foldGrad.addColorStop(0.45, "rgba(162, 42, 74, 0.09)");
      foldGrad.addColorStop(0.55, "rgba(228, 191, 151, 0.05)");
      foldGrad.addColorStop(1, "rgba(148, 36, 66, 0)");
      ctx.fillStyle = foldGrad;
      ctx.fillRect(-W * 0.65, -H * 0.85, W * 1.3, H * 1.7);
      ctx.restore();

      // Layer 3: Sculptural counter-rotating tilted rose-gold & ruby orbital eclipse rings
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.lineCap = "round";
      for (const ring of entities) {
        const cx = W * ring.cx + mx * (0.45 + ring.width * 0.25);
        const cy = H * ring.cy + my * 0.35;
        const col = ring.isGold ? meta.secondary : meta.accent;

        // Subtle continuous satin ring hairline
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt + Math.sin(t * 0.16 + ring.phase) * 0.025);
        ctx.strokeStyle = rgba(col, ring.alpha * 0.42);
        ctx.lineWidth = ring.width * 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Traveling luminous eclipse shimmer arc
        const head = t * ring.speed + ring.phase;
        const arcSpan = 0.82;
        const segs = 8;
        for (let s = 0; s < segs; s++) {
          const f0 = s / segs;
          const f1 = (s + 1) / segs;
          ctx.strokeStyle = rgba(col, ring.alpha * Math.pow(f1, 1.65) * 1.35);
          ctx.lineWidth = ring.width * (0.9 + f1 * 1.25);
          ctx.beginPath();
          ctx.ellipse(0, 0, ring.rx, ring.ry, 0, head - arcSpan * (1 - f0), head - arcSpan * (1 - f1));
          ctx.stroke();
        }

        // Crisp glowing orbital bead at leading shimmer tip
        const tx = Math.cos(head) * ring.rx;
        const ty = Math.sin(head) * ring.ry;
        drawSprite(spriteCache.warmCore, tx, ty, 12, ring.alpha * 1.15);
        ctx.fillStyle = rgba([255, 244, 236], Math.min(0.95, ring.alpha * 2.1));
        ctx.beginPath();
        ctx.arc(tx, ty, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Layer 4: Delicate floating champagne-rose micro-stardust
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const p of secondaryEntities) {
        p.y -= p.speed * dt;
        if (p.y < -0.04) {
          p.y = 1.04;
          p.x = Math.random();
        }
        const px = p.x * W + Math.sin(t * 0.4 + p.phase) * 8 + mx * 0.3;
        const py = p.y * H + my * 0.25;
        const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * p.twinkle + p.phase));
        const col = p.gold ? meta.secondary : meta.accent;
        drawSprite(spriteCache.warmCore, px, py, p.r * 4.2, pulse * 0.32);
        ctx.fillStyle = rgba(col, pulse * 0.62);
        ctx.beginPath();
        ctx.arc(px, py, p.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const RENDERERS = {
      dark: drawDark,
      light: drawLight,
      ocean: drawOcean,
      sunrise: drawSunrise,
      dune: drawDune,
      lavender: drawLavender,
      platinum: drawPlatinum,
      bloom: drawBloom,
      forge: drawForge,
      breeze: drawBreeze,
      sage: drawSage,
      slate: drawSlate,
      meadow: drawMeadow
    };

    const renderFrame = (dt) => {
      const meta = SCENE_META[theme] || SCENE_META.dark;
      smoothScroll += (scrollY - smoothScroll) * 0.08;
      mouse.x += (mouse.tx - mouse.x) * 0.075;
      mouse.y += (mouse.ty - mouse.y) * 0.075;
      mouse.nx = W > 0 ? clamp((mouse.x / W) * 2 - 1, -1, 1) : 0;
      mouse.ny = H > 0 ? clamp((mouse.y / H) * 2 - 1, -1, 1) : 0;

      ctx.clearRect(0, 0, W, H);
      if (sceneFade < 1) {
        sceneFade = Math.min(1, sceneFade + dt * 2.6);
        ctx.save();
        ctx.globalAlpha = 1 - Math.pow(1 - sceneFade, 3);
        (RENDERERS[theme] || drawDark)(meta, dt);
        ctx.restore();
      } else {
        (RENDERERS[theme] || drawDark)(meta, dt);
      }
    };

    const loop = (now) => {
      if (isPaused()) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      const osRM =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const scale = osRM ? 0.35 : 1.0;
      t += dt * scale;
      renderFrame(dt * scale);
      rafId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (rafId || isPaused()) return;
      polish.resume();
      lastNow = performance.now();
      rafId = requestAnimationFrame(loop);
    };

    const stop = () => {
      polish.pause();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncTheme = () => {
      const next = document.documentElement.getAttribute("data-theme") || "dark";
      if (next !== theme) {
        theme = next;
        sceneFade = 0.08;
        buildEntities();
        renderFrame(0.016);
      }
    };

    let resizePending = false;
    window.addEventListener(
      "resize",
      () => {
        if (resizePending) return;
        resizePending = true;
        requestAnimationFrame(() => {
          resizePending = false;
          resize();
        });
      },
      { passive: true }
    );
    window.addEventListener(
      "scroll",
      () => {
        scrollY = window.scrollY || 0;
      },
      { passive: true }
    );
    window.addEventListener(
      "pointermove",
      (e) => {
        mouse.tx = e.clientX;
        mouse.ty = e.clientY;
        mouse.active = true;
      },
      { passive: true }
    );
    document.addEventListener("visibilitychange", () =>
      document.hidden ? stop() : start()
    );
    new MutationObserver(syncTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
    new MutationObserver(() => (isPaused() ? stop() : start())).observe(
      document.body,
      { attributes: true, attributeFilter: ["class"] }
    );
    new MutationObserver(() => (isPaused() ? stop() : start())).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ["data-motion"] }
    );

    window.plexusPause = stop;
    window.plexusResume = () => {
      syncTheme();
      start();
    };
    window.auroraPause = () => {};
    window.auroraResume = () => {};

    resize();
    renderFrame(0.016);
    start();
  }

  // ========================================================================
  // 13-THEME FOOTER SIGNATURE RIBBON (Distinct micro-art per theme,
  // pauses cleanly when scrolled out of view via IntersectionObserver)
  // ========================================================================
  function initFooterSceneEngine() {
    const canvas = document.getElementById("footerSceneCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let t = 0;
    let rafId = null;
    let visible = false;
    let theme = document.documentElement.getAttribute("data-theme") || "dark";
    let lastNow = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawWaves = (meta, count, ampBase, freq, speed, filled, alphaBase, widthBase = 1.3) => {
      for (let l = 0; l < count; l++) {
        const yMid = H * (0.42 + l * (0.48 / Math.max(1, count)));
        const col = l % 3 === 0 ? meta.accent : l % 3 === 1 ? meta.secondary : meta.deep;
        const alpha = alphaBase * (0.65 + (l / Math.max(1, count)) * 0.55);
        ctx.beginPath();
        for (let x = 0; x <= W + 16; x += 14) {
          const y =
            yMid +
            Math.sin(x * freq + t * speed * (1 + l * 0.18) + l * 1.35) * (ampBase + l * 3) +
            Math.cos(x * freq * 0.52 - t * speed * 0.6 + l) * (ampBase * 0.4);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        if (filled) {
          ctx.lineTo(W + 16, H + 4);
          ctx.lineTo(0, H + 4);
          ctx.closePath();
          const g = ctx.createLinearGradient(0, yMid - ampBase, 0, H);
          g.addColorStop(0, rgba(col, alpha * 0.72));
          g.addColorStop(1, rgba(col, alpha * 0.14));
          ctx.fillStyle = g;
          ctx.fill();
        } else {
          ctx.strokeStyle = rgba(col, alpha);
          ctx.lineWidth = widthBase;
          ctx.stroke();
        }
      }
    };

    const renderFooter = () => {
      const meta = SCENE_META[theme] || SCENE_META.dark;
      ctx.clearRect(0, 0, W, H);

      if (theme === "dark") {
        // Golden champagne silk waves + rising gold dust glints
        drawWaves(meta, 4, 10, 0.0085, 0.85, true, 0.24);
        for (let i = 0; i < 16; i++) {
          const px = ((i * 97 + t * (14 + (i % 4) * 6)) % (W + 20)) - 10;
          const py = H * (0.28 + 0.6 * Math.abs(Math.sin(i * 1.7 + t * 0.7)));
          const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.3), 2);
          ctx.fillStyle = rgba(meta.accent, tw * 0.65);
          ctx.beginPath();
          ctx.arc(px, py, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === "light") {
        // Sunlit Atrium: diagonal warm skylight shafts with mullion shadow bars & clipped golden motes
        ctx.fillStyle = rgba(meta.secondary, 0.1);
        ctx.fillRect(0, 0, W, H);
        const cols = W < 640 ? 3 : 5;
        const slant = H * 0.62;
        const step = (W + slant) / cols;
        ctx.save();
        for (let i = -1; i <= cols; i++) {
          const x0 = i * step + Math.sin(t * 0.28) * 26;
          const pw = step * 0.72;
          const g = ctx.createLinearGradient(x0, 0, x0 + slant, H);
          g.addColorStop(0, rgba([255, 248, 224], 0.76));
          g.addColorStop(0.55, rgba([255, 238, 198], 0.44));
          g.addColorStop(1, rgba(meta.deep, 0.16));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0 + pw, 0);
          ctx.lineTo(x0 + pw + slant, H);
          ctx.lineTo(x0 + slant, H);
          ctx.closePath();
          ctx.fill();
        }
        // Clip dust motes strictly inside sunlit bands
        ctx.beginPath();
        for (let i = -1; i <= cols; i++) {
          const x0 = i * step + Math.sin(t * 0.28) * 26;
          const pw = step * 0.72;
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0 + pw, 0);
          ctx.lineTo(x0 + pw + slant, H);
          ctx.lineTo(x0 + slant, H);
          ctx.closePath();
        }
        ctx.clip();
        for (let i = 0; i < 20; i++) {
          const mx = ((i * 89 + t * (9 + (i % 3) * 4)) % (W + 16)) - 8;
          const my = H * (0.14 + 0.76 * ((i * 53) % 100) / 100) + Math.sin(t * 1.1 + i) * 6;
          const tw = 0.4 + 0.6 * Math.sin(t * 2.1 + i * 1.7);
          ctx.fillStyle = rgba(meta.accent, tw * 0.55);
          ctx.beginPath();
          ctx.arc(mx, my, 1.3 + (i % 2) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (theme === "ocean") {
        // Deep bioluminescent rolling tidal wave ribbons + luminous crest dots
        drawWaves(meta, 4, 12, 0.0075, 1.05, true, 0.28);
        drawWaves(meta, 2, 12, 0.0075, 1.05, false, 0.5, 1.2);
      } else if (theme === "sunrise") {
        // Radiant horizon arcs expanding softly upward
        const cx = W * 0.5;
        const cy = H * 1.12;
        for (let i = 1; i <= 5; i++) {
          const r = (Math.min(W * 0.55, H * 2.6) * (i / 5)) + Math.sin(t * 0.75 + i) * 6;
          ctx.strokeStyle = rgba(i % 2 === 0 ? meta.accent : meta.secondary, 0.24 - i * 0.025);
          ctx.lineWidth = i === 1 ? 2 : 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
        }
        drawWaves(meta, 2, 7, 0.006, 0.6, true, 0.16);
      } else if (theme === "dune") {
        // Sculptural desert sand dune contours
        drawWaves(meta, 4, 14, 0.0055, 0.42, true, 0.3);
      } else if (theme === "lavender") {
        // Soft floating iridescent prism bubbles over pastel ribbon
        drawWaves(meta, 2, 9, 0.007, 0.7, true, 0.16);
        for (let i = 0; i < 12; i++) {
          const px = (i / 11) * W + Math.sin(t * 0.5 + i * 1.3) * 18;
          const py = H * 0.62 + Math.sin(t * 0.9 + i * 2.1) * H * 0.22;
          const r = 6 + (i % 4) * 5;
          ctx.strokeStyle = rgba(meta.accent, 0.26);
          ctx.fillStyle = rgba(meta.secondary, 0.14);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (theme === "platinum") {
        // Chrome Louvers: angled brushed-aluminum louver slats gliding with specular edge highlights
        const slats = W < 640 ? 5 : 8;
        const slant = H * 0.48;
        const spacing = (W + slant + 120) / slats;
        for (let i = -1; i <= slats; i++) {
          const shift = ((t * 16 + i * spacing) % (W + slant + spacing)) - spacing * 0.5 - slant * 0.3;
          const bw = spacing * (i % 2 === 0 ? 0.52 : 0.36);
          const g = ctx.createLinearGradient(shift, 0, shift + bw, 0);
          g.addColorStop(0, rgba([255, 255, 255], 0.62));
          g.addColorStop(0.28, rgba(meta.secondary, 0.24));
          g.addColorStop(0.82, rgba(meta.accent, 0.18));
          g.addColorStop(1, rgba(meta.deep, 0.24));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(shift, 0);
          ctx.lineTo(shift + bw, 0);
          ctx.lineTo(shift + bw + slant, H);
          ctx.lineTo(shift + slant, H);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = rgba([255, 255, 255], 0.85);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(shift, 0);
          ctx.lineTo(shift + slant, H);
          ctx.stroke();

          ctx.strokeStyle = rgba(meta.deep, 0.28);
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(shift + bw, 0);
          ctx.lineTo(shift + bw + slant, H);
          ctx.stroke();
        }
      } else if (theme === "bloom") {
        // Delicate rose silk guilloché infinity braids
        drawWaves(meta, 6, 12, 0.0085, 0.62, false, 0.28, 1.05);
      } else if (theme === "forge") {
        // Warm glowing ember horizon + drifting sparks
        const glow = ctx.createLinearGradient(0, H, 0, 0);
        glow.addColorStop(0, rgba(meta.accent, 0.28));
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
        drawWaves(meta, 3, 9, 0.009, 1.1, true, 0.22);
        for (let i = 0; i < 18; i++) {
          const x = ((i * 83) % W) + Math.sin(t * 1.4 + i) * 14;
          const y = H - ((t * (22 + (i % 4) * 9) + i * 29) % H);
          ctx.fillStyle = rgba(meta.secondary, (y / H) * 0.72);
          ctx.beginPath();
          ctx.arc(x, y, 1.2 + (i % 2) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === "breeze") {
        // Arctic Icefall: cascading translucent glacial silk waves + shimmering diamond glints & rising ice mist
        drawWaves(meta, 3, 14, 0.0085, 0.72, true, 0.28);
        drawWaves(meta, 2, 14, 0.0085, 0.72, false, 0.58, 1.25);
        const diamonds = W < 640 ? 5 : 9;
        for (let i = 0; i < diamonds; i++) {
          const px = ((i + 0.5) / diamonds) * W + Math.sin(t * 0.65 + i * 1.6) * 14;
          const py = H * (0.28 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.85 + i * 2.1)));
          const r = 6 + (i % 3) * 3.5;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.sin(t * 0.4 + i) * 0.22);
          ctx.fillStyle = rgba([255, 255, 255], 0.46);
          ctx.strokeStyle = rgba(meta.accent, 0.42);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.25);
          ctx.lineTo(r * 0.9, 0);
          ctx.lineTo(0, r * 1.25);
          ctx.lineTo(-r * 0.9, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        for (let i = 0; i < 16; i++) {
          const mx = ((i * 79) % W) + Math.sin(t * 0.9 + i) * 10;
          const my = H - ((t * (12 + (i % 4) * 5) + i * 23) % H);
          ctx.fillStyle = rgba([255, 255, 255], 0.72 * (my / H));
          ctx.beginPath();
          ctx.arc(mx, my, 1.1 + (i % 2) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === "sage") {
        // Gentle swaying botanical meadow blades
        const blades = W < 640 ? 28 : 54;
        ctx.lineCap = "round";
        for (let i = 0; i < blades; i++) {
          const bx = (i / Math.max(1, blades - 1)) * W;
          const bh = 24 + ((i * 37) % Math.max(20, Math.round(H * 0.56)));
          const sway = Math.sin(t * 0.95 + i * 0.35) * 11;
          ctx.strokeStyle = rgba(i % 2 === 0 ? meta.accent : meta.secondary, 0.34);
          ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.3;
          ctx.beginPath();
          ctx.moveTo(bx, H);
          ctx.quadraticCurveTo(bx + sway * 0.5, H - bh * 0.55, bx + sway, H - bh);
          ctx.stroke();
        }
      } else if (theme === "slate") {
        // Miniature Boreal Aurora ribbon gliding softly across the footer
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        drawWaves(meta, 3, 15, 0.0065, 0.85, true, 0.34);
        ctx.restore();
      } else {
        // meadow (Bordeaux Velvet) — Velvet Eclipse: cresting rose-gold & ruby orbital arcs + champagne glints
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const glow = ctx.createRadialGradient(W * 0.5, H * 1.05, 8, W * 0.5, H * 1.05, Math.max(W * 0.48, 220));
        glow.addColorStop(0, rgba(meta.deep, 0.34));
        glow.addColorStop(0.55, rgba(meta.accent, 0.12));
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
        ctx.lineCap = "round";
        for (let i = 0; i < 4; i++) {
          const cx = W * (0.28 + i * 0.15);
          const cy = H * 1.24;
          const rx = W * (0.24 + i * 0.11);
          const ry = H * (0.82 + i * 0.22);
          const col = i % 2 === 0 ? meta.secondary : meta.accent;
          ctx.strokeStyle = rgba(col, 0.28 - i * 0.04);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, -0.06 + i * 0.04, Math.PI * 1.04, Math.PI * 1.96);
          ctx.stroke();

          const a = Math.PI + ((t * (0.28 + i * 0.05) + i * 0.4) % Math.PI);
          const rot = -0.06 + i * 0.04;
          const lx = Math.cos(a) * rx;
          const ly = Math.sin(a) * ry;
          const gx = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
          const gy = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
          ctx.fillStyle = rgba([255, 240, 228], 0.85);
          ctx.beginPath();
          ctx.arc(gx, gy, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const tick = (now) => {
      if (!visible || document.hidden) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      t += dt;
      renderFooter();
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || !visible || document.hidden) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    resize();
    renderFooter();

    if (typeof IntersectionObserver !== "undefined") {
      new IntersectionObserver(
        (entries) => {
          visible = Boolean(entries[0] && entries[0].isIntersecting);
          if (visible) start();
        },
        { threshold: 0.01 }
      ).observe(canvas);
    } else {
      visible = true;
      start();
    }

    window.addEventListener("resize", () => { resize(); renderFooter(); }, { passive: true });
    new MutationObserver(() => {
      theme = document.documentElement.getAttribute("data-theme") || "dark";
      renderFooter();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) start(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initThemeSceneEngine();
      initFooterSceneEngine();
    }, { once: true });
  } else {
    initThemeSceneEngine();
    initFooterSceneEngine();
  }
})();
