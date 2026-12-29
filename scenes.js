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
      name: "Ink Contours",
      accent: [140, 98, 57],
      secondary: [46, 42, 37],
      deep: [180, 148, 112],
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
      name: "Brushed Matrix",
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
      name: "Glacial Prism",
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
      name: "Kinetic Mobile",
      accent: [75, 130, 61],
      secondary: [140, 178, 126],
      deep: [196, 164, 58],
      dark: false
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
        // Archival ink motes floating over liquid-ink contour ribbons
        const d = mobile ? 18 : 34;
        for (let i = 0; i < d; i++) {
          const depth = rand(0.25, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 1.0 + depth * 2.2,
            vx: rand(-0.12, 0.16),
            vy: rand(-0.18, -0.04),
            depth,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.08, 0.22)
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
        // Diagonal brushed-titanium light sweep planes
        const n = mobile ? 3 : 5;
        for (let i = 0; i < n; i++) {
          entities.push({
            x: (i / n) * (W + H * 0.5) - H * 0.3,
            speed: rand(0.45, 0.9),
            width: rand(95, 220),
            alpha: rand(0.045, 0.095)
          });
        }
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
        // Geometric ice-crystal prisms (mid/near) + soft snow depth (far/mid)
        const n = mobile ? 14 : 26;
        for (let i = 0; i < n; i++) {
          const depth = rand(0.35, 1);
          entities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: (mobile ? 5 : 6) + depth * 9,
            vy: rand(0.28, 0.72) * (0.5 + depth * 0.55),
            vx: rand(-0.22, 0.28),
            rot: rand(0, Math.PI * 2),
            vrot: rand(-0.012, 0.012),
            depth,
            phase: rand(0, Math.PI * 2),
            sides: Math.random() > 0.45 ? 6 : 4,
            alpha: rand(0.2, 0.44) * (0.55 + depth * 0.45)
          });
        }
        const s = mobile ? 24 : 46;
        for (let i = 0; i < s; i++) {
          const depth = rand(0.2, 0.9);
          secondaryEntities.push({
            x: rand(0, W),
            y: rand(0, H),
            r: 1.4 + depth * 3.4,
            vy: rand(0.35, 0.95) * (0.45 + depth * 0.6),
            vx: rand(-0.24, 0.24),
            depth,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.16, 0.36) * depth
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
        // Kinetic Mobile: Calder-inspired sculptural hanging mobiles framing outer margins cleanly
        const s = Math.min(W, H);
        entities = [
          {
            anchorX: mobile ? 0.14 : 0.085,
            stemLen: H * (mobile ? 0.13 : 0.17),
            barSpan: s * (mobile ? 0.24 : 0.2),
            armDropL: s * (mobile ? 0.11 : 0.12),
            armDropR: s * (mobile ? 0.17 : 0.18),
            subSpan: s * (mobile ? 0.14 : 0.115),
            phase: 0.2,
            freq: 0.42,
            amp: 0.1,
            depth: 1
          },
          {
            anchorX: mobile ? 0.87 : 0.905,
            stemLen: H * (mobile ? 0.18 : 0.23),
            barSpan: s * (mobile ? 0.22 : 0.21),
            armDropL: s * (mobile ? 0.15 : 0.18),
            armDropR: s * (mobile ? 0.11 : 0.12),
            subSpan: s * (mobile ? 0.12 : 0.115),
            phase: 2.3,
            freq: 0.34,
            amp: 0.09,
            depth: 0.86
          }
        ];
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

    // 2. light — Gallery Paper Ink: breathing radial warmth + undulating liquid-ink ribbon contours
    const drawLight = (meta, dt) => {
      // Layer 1: Soft breathing gallery paper radial warmth
      const rWash = Math.max(W, H) * 0.56;
      const breath = 0.9 + 0.1 * Math.sin(t * 0.28);
      drawSprite(spriteCache.deepGlow, W * 0.2 + Math.sin(t * 0.15) * 60 + mouse.nx * 18, H * 0.26 + mouse.ny * 14, rWash * breath, 0.12);
      drawSprite(spriteCache.accentGlow, W * 0.8 + Math.cos(t * 0.14) * 55 - mouse.nx * 16, H * 0.72 - mouse.ny * 12, rWash * 0.92, 0.09);

      // Layer 2: Slow undulating liquid-ink contour ribbons
      ctx.save();
      ctx.lineCap = "round";
      const ribbonCount = 7;
      for (let r = 0; r < ribbonCount; r++) {
        const baseY = H * (0.1 + r * 0.13);
        const isPrimary = r % 2 === 0;
        const col = isPrimary ? meta.accent : meta.secondary;
        const scrollShift = smoothScroll * (0.015 + r * 0.004);

        ctx.beginPath();
        for (let x = -24; x <= W + 24; x += 18) {
          const dx = x - mouse.x;
          const dy = baseY - mouse.y;
          const dist = Math.hypot(dx, dy);
          const ripple = dist < 240 ? Math.sin(dist * 0.018 - t * 1.4) * (1 - dist / 240) * 14 : 0;
          const y =
            baseY +
            Math.sin(x * 0.0028 + t * (0.38 + r * 0.055) + r * 1.15) * (32 + r * 5) +
            Math.cos(x * 0.0014 - t * 0.28 + scrollShift * 0.02 + r) * 22 +
            ripple;
          if (x === -24) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(col, isPrimary ? 0.115 : 0.075);
        ctx.lineWidth = isPrimary ? 1.8 : 0.95;
        ctx.stroke();

        // Subtle companion hairline contour echo for luxury engraved feel
        if (isPrimary) {
          ctx.beginPath();
          for (let x = -24; x <= W + 24; x += 24) {
            const y =
              baseY +
              11 +
              Math.sin(x * 0.0028 + t * (0.38 + r * 0.055) + r * 1.15 - 0.18) * (32 + r * 5) +
              Math.cos(x * 0.0014 - t * 0.28 + scrollShift * 0.02 + r) * 22;
            if (x === -24) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = rgba(meta.deep, 0.055);
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
      }
      ctx.restore();

      // Layer 3: Archival drifting dust motes
      for (const e of entities) {
        e.x += e.vx * dt * 45;
        e.y += e.vy * dt * 45;
        if (e.y < -12) { e.y = H + 12; e.x = rand(0, W); }
        if (e.x < -12) e.x = W + 12;
        if (e.x > W + 12) e.x = -12;
        const tw = 0.55 + 0.45 * Math.sin(t * 1.1 + e.phase);
        ctx.fillStyle = rgba(meta.accent, e.alpha * tw);
        ctx.beginPath();
        ctx.arc(e.x + mouse.nx * 10 * e.depth, e.y + mouse.ny * 8 * e.depth, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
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

    // 7. platinum — Brushed Matrix: reactive architectural dot-matrix + diagonal brushed-titanium light sweep
    const drawPlatinum = (meta, dt) => {
      // Layer 1: Quiet studio silver glow following pointer very softly
      drawSprite(spriteCache.secondaryGlow, mouse.x, mouse.y, Math.max(W, H) * 0.36, 0.11);

      // Layer 2: Precision architectural dot-matrix reacting smoothly to cursor proximity
      const gap = W < 640 ? 40 : 48;
      const radius = 210;
      const radiusSq = radius * radius;
      const offsetX = -mouse.nx * 5;
      const offsetY = -mouse.ny * 4;

      for (let y = gap * 0.5 + offsetY; y < H + gap; y += gap) {
        for (let x = gap * 0.5 + offsetX; x < W + gap; x += gap) {
          const dx = x - mouse.x;
          const dy = y - mouse.y;
          const dSq = dx * dx + dy * dy;
          let r = 1.15;
          let a = 0.16;
          if (dSq < radiusSq) {
            const p = 1 - Math.sqrt(dSq) / radius;
            const eased = p * p;
            r += eased * 2.1;
            a += eased * 0.34;
          }
          ctx.fillStyle = rgba(dSq < radiusSq ? meta.deep : meta.accent, a);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Layer 3: Diagonal brushed-titanium light sweep planes
      for (const b of entities) {
        b.x += b.speed * dt * 52;
        if (b.x > W + b.width * 2 + H * 0.45) b.x = -b.width * 2 - H * 0.4;
        const slant = H * 0.38;
        const g = ctx.createLinearGradient(b.x - b.width, 0, b.x + b.width, 0);
        g.addColorStop(0, rgba(meta.secondary, 0));
        g.addColorStop(0.45, rgba([255, 255, 255], b.alpha * 1.45));
        g.addColorStop(0.55, rgba(meta.secondary, b.alpha * 1.1));
        g.addColorStop(1, rgba(meta.secondary, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(b.x - b.width, 0);
        ctx.lineTo(b.x + b.width, 0);
        ctx.lineTo(b.x + b.width - slant, H);
        ctx.lineTo(b.x - b.width - slant, H);
        ctx.closePath();
        ctx.fill();
      }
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

    // 10. breeze — Glacial Prism: cool skylight wash + geometric ice-crystal prisms + soft snow depth
    const drawBreeze = (meta, dt) => {
      // Layer 1: Cool glacial skylight wash
      const rTop = Math.max(W, H) * 0.58;
      drawSprite(spriteCache.secondaryGlow, W * 0.24 + mouse.nx * 18, H * 0.08, rTop, 0.22);
      drawSprite(spriteCache.accentGlow, W * 0.78 - mouse.nx * 16, H * 0.14, rTop * 0.82, 0.1);

      // Layer 2: Soft snow depth spheres (far/mid)
      for (const s of secondaryEntities) {
        s.y += s.vy * dt * 48;
        s.x += (s.vx + Math.sin(t * 0.75 + s.phase) * 0.28) * dt * 48;
        if (s.y > H + 16) { s.y = -16; s.x = rand(0, W); }
        if (s.x > W + 16) s.x = -16;
        if (s.x < -16) s.x = W + 16;
        drawSprite(spriteCache.secondaryGlow, s.x + mouse.nx * 12 * s.depth, s.y, s.r * 2.4, s.alpha * 0.9);
      }

      // Layer 3: Drifting faceted geometric ice-crystal prisms
      for (const e of entities) {
        e.y += e.vy * dt * 50;
        e.x += (e.vx + Math.sin(t * 0.65 + e.phase) * 0.34) * dt * 50;
        e.rot += e.vrot * dt * 50;
        if (e.y > H + 26) { e.y = -26; e.x = rand(0, W); }
        if (e.x > W + 26) e.x = -26;
        if (e.x < -26) e.x = W + 26;

        const px = e.x + mouse.nx * 18 * e.depth;
        const py = e.y + mouse.ny * 12 * e.depth;
        const glint = 0.7 + 0.3 * Math.sin(t * 1.4 + e.phase);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(e.rot);
        ctx.beginPath();
        for (let i = 0; i < e.sides; i++) {
          const a = (i / e.sides) * Math.PI * 2;
          const rad = e.sides === 4 ? (i % 2 === 0 ? e.r * 1.15 : e.r * 0.65) : e.r;
          const vx = Math.cos(a) * rad;
          const vy = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = rgba(meta.secondary, e.alpha * 0.32 * glint);
        ctx.strokeStyle = rgba(meta.accent, e.alpha * 0.72 * glint);
        ctx.lineWidth = 0.9;
        ctx.fill();
        ctx.stroke();

        // Crisp internal bevel facet line
        ctx.strokeStyle = rgba([255, 255, 255], e.alpha * 0.85 * glint);
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -e.r * 0.82);
        ctx.lineTo(0, e.r * 0.82);
        if (e.sides === 6) {
          ctx.moveTo(-e.r * 0.72, -e.r * 0.42);
          ctx.lineTo(e.r * 0.72, e.r * 0.42);
        }
        ctx.stroke();
        ctx.restore();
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

    // 13. meadow — Kinetic Mobile: Calder-inspired hanging brass arcs & swaying jade/gold counterweights
    const drawMeadow = (meta, _dt) => {
      // Layer 1: Warm sunlit gallery wash
      drawSprite(spriteCache.deepGlow, W * 0.78 + mouse.nx * 14, H * 0.12, Math.max(W, H) * 0.48, 0.11);
      drawSprite(spriteCache.secondaryGlow, W * 0.22 - mouse.nx * 14, H * 0.85, Math.max(W, H) * 0.5, 0.12);

      const brass = meta.deep;       // Antique sunlit gold wire (#c4a43a)
      const jade = meta.accent;      // Botanical leaf green (#4b823d)
      const sage = meta.secondary;   // Translucent soft sage (#8cb27e)

      const drawWeightDisc = (x, y, r, color, alpha, isCrescent = false) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = rgba(color, alpha);
        ctx.strokeStyle = rgba(color, Math.min(0.65, alpha * 1.4));
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (isCrescent) {
          ctx.arc(0, 0, r, Math.PI * 0.25, Math.PI * 1.45, false);
          ctx.quadraticCurveTo(-r * 0.35, -r * 0.1, Math.cos(Math.PI * 0.25) * r, Math.sin(Math.PI * 0.25) * r);
        } else {
          ctx.ellipse(0, 0, r, r * 0.78, Math.sin(t * 0.35 + x * 0.01) * 0.22, 0, Math.PI * 2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      // Layer 2 & 3: Coupled harmonic pendulum sculpture mobiles framing left & right edges
      ctx.save();
      ctx.lineCap = "round";
      for (const m of entities) {
        const ax = W * m.anchorX;
        const ay = -12;
        const breeze = mouse.nx * 0.14;
        const tilt1 = Math.sin(t * m.freq + m.phase) * m.amp + breeze * 0.6;
        const tilt2 = Math.sin(t * (m.freq * 1.38) + m.phase + 1.4) * (m.amp * 1.35) + breeze;

        const pivotY = ay + m.stemLen - (smoothScroll * 0.018 * m.depth);

        // Main vertical suspension wire
        ctx.strokeStyle = rgba(brass, 0.38 * m.depth);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax, pivotY);
        ctx.stroke();

        // Primary curved balance beam
        const span = m.barSpan;
        const lx = ax - Math.cos(tilt1) * span * 0.56;
        const ly = pivotY - Math.sin(tilt1) * span * 0.56;
        const rx = ax + Math.cos(tilt1) * span * 0.44;
        const ry = pivotY + Math.sin(tilt1) * span * 0.44;

        ctx.strokeStyle = rgba(brass, 0.44 * m.depth);
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(ax, pivotY - 18, rx, ry);
        ctx.stroke();

        // Brass pivot node
        ctx.fillStyle = rgba(brass, 0.65);
        ctx.beginPath();
        ctx.arc(ax, pivotY, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Left hanger dropping to large translucent sage disc
        const dropLX = lx + Math.sin(tilt2 * 0.6) * 14;
        const dropLY = ly + m.armDropL;
        ctx.strokeStyle = rgba(brass, 0.34 * m.depth);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(dropLX, dropLY);
        ctx.stroke();
        drawWeightDisc(dropLX, dropLY, span * 0.16, sage, 0.28 * m.depth, false);

        // Right hanger dropping to secondary sub-beam
        const subPX = rx + Math.sin(tilt2 * 0.45) * 10;
        const subPY = ry + m.armDropR;
        ctx.strokeStyle = rgba(brass, 0.34 * m.depth);
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(subPX, subPY);
        ctx.stroke();

        const sub = m.subSpan;
        const slx = subPX - Math.cos(tilt2) * sub * 0.52;
        const sly = subPY - Math.sin(tilt2) * sub * 0.52;
        const srx = subPX + Math.cos(tilt2) * sub * 0.48;
        const sry = subPY + Math.sin(tilt2) * sub * 0.48;

        ctx.strokeStyle = rgba(brass, 0.4 * m.depth);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(slx, sly);
        ctx.quadraticCurveTo(subPX, subPY - 10, srx, sry);
        ctx.stroke();

        ctx.fillStyle = rgba(brass, 0.58);
        ctx.beginPath();
        ctx.arc(subPX, subPY, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Sub-weights: deep botanical jade disc + delicate golden crescent
        drawWeightDisc(slx, sly + 18, sub * 0.17, jade, 0.24 * m.depth, false);
        drawWeightDisc(srx, sry + 16, sub * 0.15, brass, 0.24 * m.depth, true);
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
        // Engraved fine-line fountain-pen ribbon curves
        drawWaves(meta, 5, 11, 0.007, 0.55, false, 0.34, 1.15);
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
        // Architectural dot equalizer bar gently breathing across the footer
        const gap = W < 640 ? 22 : 28;
        const cols = Math.floor(W / gap);
        for (let i = 0; i <= cols; i++) {
          const x = i * gap + 8;
          const h = 10 + (Math.sin(i * 0.42 + t * 1.6) * 0.5 + 0.5) * (H * 0.52);
          const col = i % 2 === 0 ? meta.accent : meta.secondary;
          ctx.fillStyle = rgba(col, 0.26);
          ctx.fillRect(x, H - h, 2.5, h);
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
        // Crystalline geometric frost peaks softly shimmering
        const seg = W < 640 ? 48 : 68;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W + seg; x += seg) {
          const y = H * 0.45 + Math.sin(x * 0.015 + t * 0.9) * 18 + ((Math.round(x / seg) % 2 === 0) ? -10 : 12);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W + seg, H);
        ctx.closePath();
        ctx.fillStyle = rgba(meta.secondary, 0.22);
        ctx.strokeStyle = rgba(meta.accent, 0.36);
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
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
        // meadow — Golden kinetic harmonic pendulum arcs
        const count = W < 640 ? 5 : 9;
        for (let i = 0; i < count; i++) {
          const cx = ((i + 0.5) / count) * W;
          const ang = Math.sin(t * 0.8 + i * 0.7) * 0.45;
          const r = 24 + (i % 3) * 10;
          const px = cx + Math.sin(ang) * r * 1.4;
          const py = H - 22 - Math.cos(ang) * r * 0.85;
          ctx.strokeStyle = rgba(meta.deep, 0.36);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx, H);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.fillStyle = rgba(i % 2 === 0 ? meta.accent : meta.secondary, 0.42);
          ctx.beginPath();
          ctx.arc(px, py, 7 + (i % 2) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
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
