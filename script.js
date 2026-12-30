// ============================================================
// REAL-TIME CACHE-BUSTING & LIVE DATA ENGINE
// Configured with cache: "no-store", no-cache headers, and dynamic
// query param busting so all external/JSON data is pulled live.
// ============================================================
window.freshFetch = async function (url, options = {}) {
  const separator = url.includes("?") ? "&" : "?";
  const cacheBustUrl = `${url}${separator}_cb=${Date.now()}`;
  const defaultHeaders = {
    "Cache-Control": "no-cache, no-store, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0"
  };
  const fetchOptions = {
    ...options,
    cache: "no-store",
    headers: {
      ...defaultHeaders,
      ...(options.headers || {})
    }
  };
  return fetch(cacheBustUrl, fetchOptions);
};

// Purge any stale or legacy Service Workers that might trap cached assets
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (let registration of registrations) {
      registration.unregister();
    }
  }).catch(() => {});
}

// ============================================================
// INTERACTIVE PLEXUS PARTICLE BACKGROUND ENGINE
// Dots + Lines + Triangulated Polygon fills
// Mouse + Touch interactive magnetic attraction
// ============================================================
// HIGH-PERFORMANCE INTERACTIVE PLEXUS PARTICLE BACKGROUND ENGINE
// Dots + Connecting Lines + Triangulated Mesh + Cursor/Touch Reactivity
// Smooth scroll-driven parallax with wraparound & toned brightness
// ============================================================
(function plexusEngine() {
  // Superseded by standalone 13-scene engine in scenes.js when loaded.
  if (typeof window !== "undefined" && (window.THEME_SCENE_NAMES || document.querySelector('script[src*="scenes.js"]'))) {
    return;
  }
  const initEngine = () => {
    const canvas = document.getElementById("plexusCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    let osReducedMotion = Boolean(reducedMotionQuery && reducedMotionQuery.matches);
    const isMotionPausedByUser = () =>
      document.documentElement.getAttribute("data-motion") === "paused";
    // When user hasn't paused motion, run silky full speed (or gentle calm speed if OS reduced-motion is on)
    const getMotionScale = () => (isMotionPausedByUser() ? 0 : osReducedMotion ? 0.58 : 1);

    let particles = [];
    let animId = null;
    let resizeRafId = null;
    let isRunning = false;

    // Cached offscreen radial gradient for cursor glow (zero per-frame allocations)
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const glowCtx = glowCanvas.getContext("2d");

    const mouse = {
      x: -9999,
      y: -9999,
      targetX: -9999,
      targetY: -9999,
      active: false,
      opacity: 0,
      radius: 230
    };

    const config = {
      particleCount: 120,
      particleMaxRadius: 2.3,
      particleMinRadius: 0.85,
      lineLength: 165,
      lineWidth: 0.5,
      rayLineWidth: 0.85,
      particleSpeed: 0.48,
      dotColor: "rgba(232, 197, 158, 0.68)",
      lineColor: "rgba(232, 197, 158, 0.16)",
      polyColor: "rgba(232, 197, 158, 0.025)",
      rayRgb: "232, 197, 158"
    };

    const THEME_PARTICLE_PALETTES = {
      dark:     { dot: "rgba(232, 197, 158, 0.68)", line: "rgba(232, 197, 158, 0.16)", poly: "rgba(212, 163, 115, 0.024)", ray: "232, 197, 158" },
      light:    { dot: "rgba(58, 54, 48, 0.56)",    line: "rgba(58, 54, 48, 0.14)",    poly: "rgba(58, 54, 48, 0.018)",    ray: "58, 54, 48" },
      ocean:    { dot: "rgba(145, 213, 234, 0.66)", line: "rgba(145, 213, 234, 0.16)", poly: "rgba(93, 184, 214, 0.024)",  ray: "145, 213, 234" },
      sunrise:  { dot: "rgba(184, 83, 27, 0.58)",   line: "rgba(184, 83, 27, 0.15)",   poly: "rgba(184, 83, 27, 0.020)",   ray: "184, 83, 27" },
      dune:     { dot: "rgba(148, 62, 33, 0.58)",   line: "rgba(148, 62, 33, 0.15)",   poly: "rgba(148, 62, 33, 0.020)",   ray: "148, 62, 33" },
      lavender: { dot: "rgba(102, 69, 168, 0.56)",  line: "rgba(102, 69, 168, 0.14)",  poly: "rgba(102, 69, 168, 0.018)",  ray: "102, 69, 168" },
      platinum: { dot: "rgba(60, 70, 84, 0.56)",    line: "rgba(60, 70, 84, 0.14)",    poly: "rgba(60, 70, 84, 0.018)",    ray: "60, 70, 84" },
      bloom:    { dot: "rgba(156, 47, 83, 0.56)",   line: "rgba(156, 47, 83, 0.14)",   poly: "rgba(156, 47, 83, 0.018)",   ray: "156, 47, 83" },
      forge:    { dot: "rgba(224, 130, 98, 0.66)",  line: "rgba(224, 130, 98, 0.16)",  poly: "rgba(224, 130, 98, 0.024)",  ray: "224, 130, 98" },
      breeze:   { dot: "rgba(13, 104, 140, 0.56)",  line: "rgba(13, 104, 140, 0.14)",  poly: "rgba(13, 104, 140, 0.018)",  ray: "13, 104, 140" },
      sage:     { dot: "rgba(42, 94, 58, 0.56)",    line: "rgba(42, 94, 58, 0.14)",    poly: "rgba(42, 94, 58, 0.018)",    ray: "42, 94, 58" },
      slate:    { dot: "rgba(138, 176, 204, 0.64)", line: "rgba(138, 176, 204, 0.16)", poly: "rgba(138, 176, 204, 0.022)", ray: "138, 176, 204" },
      meadow:   { dot: "rgba(216, 132, 136, 0.56)", line: "rgba(228, 191, 151, 0.14)", poly: "rgba(154, 42, 72, 0.025)", ray: "216, 132, 136" }
    };

    function rebuildGlowSprite() {
      if (!glowCtx) return;
      const half = glowCanvas.width / 2;
      glowCtx.clearRect(0, 0, glowCanvas.width, glowCanvas.height);
      const grad = glowCtx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, `rgba(${config.rayRgb}, 0.28)`);
      grad.addColorStop(1, `rgba(${config.rayRgb}, 0)`);
      glowCtx.fillStyle = grad;
      glowCtx.fillRect(0, 0, glowCanvas.width, glowCanvas.height);
    }

    function updateThemeColors() {
      const theme = document.documentElement.getAttribute("data-theme") || "dark";
      const palette = THEME_PARTICLE_PALETTES[theme] || THEME_PARTICLE_PALETTES.dark;
      config.dotColor = palette.dot;
      config.lineColor = palette.line;
      config.polyColor = palette.poly;
      config.rayRgb = palette.ray;
      rebuildGlowSprite();
    }

    const scaleConfigForViewport = () => {
      const w = window.innerWidth;
      if (w < 768) {
        config.particleCount = 42;
        config.lineLength = 120;
        config.particleSpeed = 0.32;
        mouse.radius = 140;
      } else if (w < 1024) {
        config.particleCount = 76;
        config.lineLength = 148;
        config.particleSpeed = 0.40;
        mouse.radius = 180;
      } else {
        config.particleCount = 120;
        config.lineLength = 165;
        config.particleSpeed = 0.48;
        mouse.radius = 215;
      }
    };

    class Particle {
      constructor(w, h) {
        this.x = Math.random() * w;
        this.y = Math.random() * h;
        const angle = Math.random() * Math.PI * 2;
        const speed = (Math.random() * 0.5 + 0.5) * config.particleSpeed;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.radius = Math.random() * (config.particleMaxRadius - config.particleMinRadius) + config.particleMinRadius;
      }
      update(w, h, speedScale = 1) {
        this.x += this.vx * speedScale;
        this.y += this.vy * speedScale;
        if (this.x < 0) this.x += w;
        if (this.x > w) this.x -= w;
        if (this.y < 0) this.y += h;
        if (this.y > h) this.y -= h;
      }
      getScreenPos(yOffset, h, speedDrift = 0) {
        let sy = (this.y - yOffset - speedDrift) % h;
        if (sy < 0) sy += h;
        return { x: this.x, y: sy, radius: this.radius };
      }
    }

    let targetScrollY = window.scrollY || 0;
    let currentScrollY = targetScrollY;
    let wheelImpulse = 0;

    window.addEventListener("scroll", () => {
      targetScrollY = window.scrollY || 0;
    }, { passive: true });

    window.addEventListener("wheel", (e) => {
      if (isMotionPausedByUser()) return;
      wheelImpulse += e.deltaY * 0.035;
      wheelImpulse = Math.max(-25, Math.min(25, wheelImpulse));
    }, { passive: true });

    // Brand-new Architectural Topographic Silk Contour Wave & Floating Micro-Dust Engine
    // (Zero spiderweb triangles — ultra-calm, flowing harmonic ribbons reacting to cursor & scroll)
    let waveTime = 0;

    function renderNetwork(staticFrame = false) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 0 || h <= 0) return;

      const speedScale = staticFrame ? 0 : getMotionScale();
      if (!staticFrame) {
        const scrollDiff = targetScrollY - currentScrollY;
        const absDiff = Math.abs(scrollDiff);
        const adaptiveLerp = Math.min(0.24, Math.max(0.08, absDiff * 0.0005 + 0.10));
        currentScrollY += scrollDiff * adaptiveLerp;
        wheelImpulse *= 0.92;
        waveTime += 0.0085 * (speedScale || 0.0001);

        if (mouse.active) {
          mouse.opacity = Math.min(1, mouse.opacity + 0.10);
          mouse.x += (mouse.targetX - mouse.x) * 0.12;
          mouse.y += (mouse.targetY - mouse.y) * 0.12;
        } else {
          mouse.opacity = Math.max(0, mouse.opacity - 0.03);
        }
      }

      const isDarkTheme = ["dark", "ocean", "forge", "slate", "meadow"].includes(
        document.documentElement.getAttribute("data-theme") || "dark"
      );
      const scrollPhase = currentScrollY * 0.0014;
      const lineCount = w < 640 ? 12 : w < 1024 ? 17 : 22;
      const stepX = w < 640 ? 28 : 22;
      const topPad = h * 0.08;
      const spanH = h * 0.84;

      // 1. Soft atmospheric topographic silk contours
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 0; i < lineCount; i++) {
        const norm = i / Math.max(1, lineCount - 1);
        const baseY = topPad + norm * spanH;
        const freq = 0.0021 + norm * 0.0011;
        const amp = (w < 640 ? 18 : 30) + Math.sin(norm * Math.PI) * (w < 640 ? 16 : 34);
        const phase = waveTime * (0.85 + norm * 0.55) + norm * 2.6 + scrollPhase * (0.6 + norm * 0.8);

        // Edge fade so middle lines read strongest & edges dissolve cleanly
        const depthAlpha = (isDarkTheme ? 0.05 : 0.055) + Math.sin(norm * Math.PI) * (isDarkTheme ? 0.14 : 0.125);
        ctx.strokeStyle = `rgba(${config.rayRgb}, ${depthAlpha.toFixed(3)})`;
        ctx.lineWidth = i % 5 === 0 ? 1.15 : 0.65;

        ctx.beginPath();
        let started = false;
        for (let x = -stepX; x <= w + stepX; x += stepX) {
          let y = baseY
            + Math.sin(x * freq + phase) * amp
            + Math.cos(x * freq * 0.52 - phase * 0.65 + i * 0.4) * (amp * 0.42);

          // Gentle liquid wave bend around cursor/touch
          if (mouse.opacity > 0.01 && !staticFrame) {
            const dx = x - mouse.x;
            const dy = y - mouse.y;
            const dist2 = dx * dx + dy * dy;
            const r = mouse.radius * 1.15;
            if (dist2 < r * r) {
              const t = 1 - Math.sqrt(dist2) / r;
              const pull = t * t * (isDarkTheme ? 42 : 34) * mouse.opacity;
              y += (dy >= 0 ? 1 : -1) * pull;
            }
          }

          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // 2. Sparse, ultra-refined floating micro-dust particles (no spiderweb lines!)
      const dustLimit = Math.min(particles.length, w < 640 ? 18 : 34);
      const yOffset = ((currentScrollY * 0.28) % h + h) % h;
      ctx.beginPath();
      for (let i = 0; i < dustLimit; i++) {
        if (!staticFrame) particles[i].update(w, h, speedScale * 0.45);
        const node = particles[i].getScreenPos(yOffset, h, 0);
        const r = Math.min(1.65, node.radius * 0.65);
        ctx.moveTo(node.x + r, node.y);
        ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      }
      ctx.fillStyle = `rgba(${config.rayRgb}, ${isDarkTheme ? "0.42" : "0.34"})`;
      ctx.fill();

      // Subtle soft halo on 6 hero focal motes
      for (let i = 0; i < dustLimit; i += 6) {
        const node = particles[i].getScreenPos(yOffset, h, 0);
        const hr = 14 + Math.sin(waveTime * 1.5 + i) * 4;
        ctx.save();
        ctx.globalAlpha = isDarkTheme ? 0.35 : 0.22;
        ctx.drawImage(glowCanvas, node.x - hr, node.y - hr, hr * 2, hr * 2);
        ctx.restore();
      }

      // Soft ambient cursor sheen (no jagged ray burst)
      if (mouse.opacity > 0.02 && !staticFrame) {
        const cg = isDarkTheme ? 150 : 120;
        ctx.save();
        ctx.globalAlpha = (isDarkTheme ? 0.32 : 0.22) * mouse.opacity;
        ctx.drawImage(glowCanvas, mouse.x - cg, mouse.y - cg, cg * 2, cg * 2);
        ctx.restore();
      }
    }

    function init() {
      particles = [];
      const displayWidth = window.innerWidth;
      const displayHeight = window.innerHeight;
      for (let i = 0; i < config.particleCount; i++) {
        particles.push(new Particle(displayWidth, displayHeight));
      }
    }

    function isModalOrFullscreenActive() {
      const certFull = document.getElementById("certificationsFullView");
      const projFull = document.getElementById("projectsFullView");
      const modal = document.getElementById("modalBackdrop");
      return Boolean(
        (certFull && certFull.classList.contains("active")) ||
        (projFull && projFull.classList.contains("active")) ||
        (modal && modal.classList.contains("active")) ||
        document.body.classList.contains("modal-open")
      );
    }

    function shouldLoop() {
      return !isMotionPausedByUser() && !document.hidden && !isModalOrFullscreenActive();
    }

    function drawStaticFrame() {
      const displayWidth = window.innerWidth;
      const displayHeight = window.innerHeight;
      ctx.clearRect(0, 0, displayWidth, displayHeight);
      renderNetwork(true);
    }

    function animate() {
      if (!isRunning || !shouldLoop()) {
        stopAnimation();
        return;
      }
      const displayWidth = window.innerWidth;
      const displayHeight = window.innerHeight;
      ctx.clearRect(0, 0, displayWidth, displayHeight);
      renderNetwork(false);
      animId = requestAnimationFrame(animate);
    }

    function startAnimation() {
      if (!shouldLoop()) {
        if (isMotionPausedByUser()) drawStaticFrame();
        return;
      }
      if (isRunning) return;
      isRunning = true;
      animId = requestAnimationFrame(animate);
    }

    function stopAnimation() {
      isRunning = false;
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    }

    let lastWidth = 0;
    let lastHeight = 0;

    function resize() {
      const isMobile = window.innerWidth < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      const displayWidth = window.innerWidth;
      const displayHeight = window.innerHeight;

      canvas.width = Math.round(displayWidth * dpr);
      canvas.height = Math.round(displayHeight * dpr);
      canvas.style.width = displayWidth + "px";
      canvas.style.height = displayHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const widthChanged = Math.abs(displayWidth - lastWidth) > 8;
      const heightChanged = Math.abs(displayHeight - lastHeight) > 120;
      if (widthChanged || heightChanged || particles.length === 0) {
        lastWidth = displayWidth;
        lastHeight = displayHeight;
        scaleConfigForViewport();
        updateThemeColors();
        init();
      }

      drawStaticFrame();
    }

    const scheduleResize = () => {
      if (resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        resize();
      });
    };

    const updatePointer = (clientX, clientY) => {
      mouse.targetX = clientX;
      mouse.targetY = clientY;
      if (!mouse.active) {
        mouse.x = clientX;
        mouse.y = clientY;
      }
      mouse.active = true;
    };

    window.addEventListener("mousemove", (e) => {
      if (!isMotionPausedByUser()) updatePointer(e.clientX, e.clientY);
    }, { passive: true });

    document.addEventListener("mouseleave", (e) => {
      if (!e.relatedTarget && !e.toElement) mouse.active = false;
    });

    window.addEventListener("touchstart", (e) => {
      if (!isMotionPausedByUser() && e.touches && e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!isMotionPausedByUser() && e.touches && e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener("touchend", () => { mouse.active = false; }, { passive: true });
    window.addEventListener("touchcancel", () => { mouse.active = false; }, { passive: true });

    window.addEventListener("resize", scheduleResize, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopAnimation();
      } else {
        startAnimation();
      }
    });

    if (reducedMotionQuery) {
      const onMotionChange = (e) => {
        osReducedMotion = e.matches;
        if (!isMotionPausedByUser()) startAnimation();
      };
      if (reducedMotionQuery.addEventListener) {
        reducedMotionQuery.addEventListener("change", onMotionChange);
      } else if (reducedMotionQuery.addListener) {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }

    const themeObserver = new MutationObserver(() => {
      updateThemeColors();
      if (!isRunning) drawStaticFrame();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // Pause rAF completely while any modal/fullscreen overlay is open
    const modalObserver = new MutationObserver(() => {
      if (isModalOrFullscreenActive()) {
        stopAnimation();
      } else {
        startAnimation();
      }
    });
    modalObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    window.plexusPause = stopAnimation;
    window.plexusResume = startAnimation;

    scaleConfigForViewport();
    updateThemeColors();
    resize();
    startAnimation();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEngine);
  } else {
    initEngine();
  }
})();

// ============================================================
// TIER 3 WEBGL1 LIQUID-SILK AURORA SHADER BACKDROP
// Flowing domain-warped fBM ribbons with luminous crest sheen,
// live cursor distortion, smooth 13-theme color morphing, and
// auto-pause on document.hidden, modal-open, context loss, or
// explicit user toggle (#motionToggleBtn -> data-motion="paused").
// ============================================================
(function auroraShaderEngine() {
  // Superseded by standalone 13-scene engine in scenes.js when loaded.
  if (typeof window !== "undefined" && (window.THEME_SCENE_NAMES || document.querySelector('script[src*="scenes.js"]'))) {
    return;
  }
  const isPausedByUser = () =>
    document.documentElement.getAttribute("data-motion") === "paused";
  const canRun = () => {
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    return !saveData && !isPausedByUser();
  };

  const parseColorToVec3 = (str) => {
    const clean = (str || "").trim();
    if (!clean) return [0.83, 0.64, 0.45];
    if (clean[0] === "#") {
      let hex = clean.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      const n = parseInt(hex.slice(0, 6), 16);
      if (!isNaN(n)) return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    const rgb = clean.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
    return [0.83, 0.64, 0.45];
  };

  const startAurora = () => {
    const canvas = document.getElementById("auroraShaderCanvas");
    if (!canvas || !canRun()) return;

    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl) return;

    const vertSrc = `
      attribute vec2 a_pos;
      void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
    `;
    const fragSrc = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_mouse;
      uniform vec3 u_c1;
      uniform vec3 u_c2;
      uniform vec3 u_c3;
      uniform vec3 u_bg;
      uniform float u_alpha;

      // Pure smooth trigonometric + Gaussian atmospheric mesh lights
      // ZERO grid/diamond value-noise seams — silky Apple/Linear/Stripe gradient!
      void main() {
        vec2 uv = gl_FragCoord.xy / max(u_res, vec2(1.0));
        float aspect = u_res.x / max(u_res.y, 1.0);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
        float t = u_time * 0.28;

        // Subtle fluid warp
        p.x += sin(p.y * 2.2 + t * 0.7) * 0.06;
        p.y += cos(p.x * 1.9 - t * 0.6) * 0.05;

        // 4 gracefully orbiting Gaussian light fields
        vec2 o1 = vec2(-0.42 + sin(t * 0.55) * 0.22,  0.22 + cos(t * 0.42) * 0.16);
        vec2 o2 = vec2( 0.44 + cos(t * 0.48) * 0.20, -0.14 + sin(t * 0.52) * 0.18);
        vec2 o3 = vec2( 0.05 + sin(t * 0.36 + 1.4) * 0.28, -0.34 + cos(t * 0.46) * 0.14);
        vec2 om = (u_mouse - 0.5) * vec2(aspect, 1.0);

        float g1 = exp(-dot(p - o1, p - o1) * 2.6);
        float g2 = exp(-dot(p - o2, p - o2) * 2.8);
        float g3 = exp(-dot(p - o3, p - o3) * 2.4);
        float gm = exp(-dot(p - om, p - om) * 4.2) * 0.55;

        vec3 col = u_bg;
        col = mix(col, mix(u_bg, u_c1, 0.72), clamp(g1 * 0.85, 0.0, 1.0));
        col = mix(col, mix(u_bg, u_c2, 0.68), clamp(g2 * 0.75, 0.0, 1.0));
        col = mix(col, mix(u_bg, u_c3, 0.58), clamp(g3 * 0.65, 0.0, 1.0));
        col = mix(col, mix(u_bg, u_c2, 0.75), clamp(gm, 0.0, 1.0));

        float intensity = clamp(g1 + g2 + g3 + gm * 0.8, 0.0, 1.0);
        float vig = 1.0 - smoothstep(0.45, 1.35, length((uv - 0.5) * vec2(1.08, 1.02)));
        // Tiny sub-LSB dither eliminates 8-bit gradient banding
        float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(col + dither, intensity * u_alpha * (0.55 + 0.45 * vig));
      }
    `;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const locPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uC1 = gl.getUniformLocation(prog, "u_c1");
    const uC2 = gl.getUniformLocation(prog, "u_c2");
    const uC3 = gl.getUniformLocation(prog, "u_c3");
    const uBg = gl.getUniformLocation(prog, "u_bg");
    const uAlpha = gl.getUniformLocation(prog, "u_alpha");

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    window.addEventListener("pointermove", (e) => {
      pointer.tx = e.clientX / Math.max(window.innerWidth, 1);
      pointer.ty = 1.0 - (e.clientY / Math.max(window.innerHeight, 1));
    }, { passive: true });

    const readThemeTargets = () => {
      const cs = getComputedStyle(document.documentElement);
      const bg = parseColorToVec3(cs.getPropertyValue("--background"));
      const lum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
      return {
        c1: parseColorToVec3(cs.getPropertyValue("--p1")),
        c2: parseColorToVec3(cs.getPropertyValue("--p2")),
        c3: parseColorToVec3(cs.getPropertyValue("--p3")),
        bg,
        alpha: lum > 0.5 ? 0.24 : 0.28
      };
    };

    let target = readThemeTargets();
    let cur = {
      c1: target.c1.slice(),
      c2: target.c2.slice(),
      c3: target.c3.slice(),
      bg: target.bg.slice(),
      alpha: target.alpha
    };

    let rafId = null;
    let resizeRaf = null;
    let contextLost = false;
    let elapsed = 0;
    let lastNow = performance.now();

    const resize = () => {
      const scale = window.innerWidth < 768 ? 0.38 : 0.55;
      const w = Math.max(1, Math.round(window.innerWidth * scale));
      const h = Math.max(1, Math.round(window.innerHeight * scale));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    };

    const lerpArr = (a, b, f) => {
      a[0] += (b[0] - a[0]) * f;
      a[1] += (b[1] - a[1]) * f;
      a[2] += (b[2] - a[2]) * f;
    };

    const isPaused = () =>
      contextLost ||
      document.hidden ||
      document.body.classList.contains("modal-open") ||
      !canRun();

    const stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const renderOnce = (dt) => {
      elapsed += dt;
      lerpArr(cur.c1, target.c1, 0.055);
      lerpArr(cur.c2, target.c2, 0.055);
      lerpArr(cur.c3, target.c3, 0.055);
      lerpArr(cur.bg, target.bg, 0.055);
      cur.alpha += (target.alpha - cur.alpha) * 0.055;
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, pointer.x, pointer.y);
      gl.uniform3f(uC1, cur.c1[0], cur.c1[1], cur.c1[2]);
      gl.uniform3f(uC2, cur.c2[0], cur.c2[1], cur.c2[2]);
      gl.uniform3f(uC3, cur.c3[0], cur.c3[1], cur.c3[2]);
      gl.uniform3f(uBg, cur.bg[0], cur.bg[1], cur.bg[2]);
      gl.uniform1f(uAlpha, cur.alpha);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const frame = (now) => {
      if (isPaused()) {
        stop();
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      const osRM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderOnce(rawDt * (osRM ? 0.6 : 1.0));
      rafId = requestAnimationFrame(frame);
    };

    const start = () => {
      if (rafId || isPaused()) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(frame);
    };

    window.auroraPause = stop;
    window.auroraResume = () => {
      target = readThemeTargets();
      canvas.style.opacity = "1";
      start();
    };

    resize();
    canvas.style.opacity = "1";
    renderOnce(0.016);
    start();

    window.addEventListener("resize", () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        resize();
      });
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      contextLost = true;
      stop();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      contextLost = false;
      resize();
      start();
    });

    new MutationObserver(() => {
      target = readThemeTargets();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    new MutationObserver(() => {
      if (isPaused()) stop();
      else start();
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    new MutationObserver(() => {
      if (isPausedByUser()) {
        stop();
      } else if (canRun()) {
        canvas.style.opacity = "1";
        start();
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAurora, { once: true });
  } else {
    startAurora();
  }
})();

// ============================================================
// BACKGROUND MOTION ALWAYS ON (no footer pause button)
// ============================================================
(function ensureBackgroundMotionOn() {
  try { localStorage.removeItem("portfolio_motion_pref"); } catch (e) {}
  document.documentElement.setAttribute("data-motion", "on");
  if (window.plexusResume) window.plexusResume();
  if (window.auroraResume) window.auroraResume();
})();

// Dynamic 13-Theme Palette Engine with rich dark/light variety:
// dark → light → ocean → sunrise → dune → lavender → platinum → bloom
// → forge → breeze → sage → slate → meadow → (loop to dark)
const THEME_ORDER = ["dark", "light", "ocean", "sunrise", "dune", "lavender", "platinum", "bloom", "forge", "breeze", "sage", "slate", "meadow"];
const THEME_LABELS = {
  dark: "Obsidian Champagne",
  light: "Warm Gallery Paper",
  ocean: "Abyssal Slate",
  sunrise: "Sunlit Linen",
  dune: "Desert Terracotta",
  lavender: "Soft Iris Mist",
  platinum: "Architectural Silver",
  bloom: "Dusty Rose Atelier",
  forge: "Carbon Ember",
  breeze: "Glacial Mist",
  sage: "Botanical Sage",
  slate: "Nordic Concrete",
  meadow: "Bordeaux Velvet"
};

// 24-Hour Automatic Theme Changer Engine (Indian Standard Time - IST 12:00 Midnight)
function getISTDateString(d = new Date()) {
  try {
    return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  } catch (e) {
    const now = d;
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const ist = new Date(utc + (3600000 * 5.5));
    return `${ist.getFullYear()}-${String(ist.getMonth() + 1).padStart(2, "0")}-${String(ist.getDate()).padStart(2, "0")}`;
  }
}

function getDailyISTTheme() {
  const istDate = getISTDateString();
  const [y, m, d] = istDate.split("-").map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return THEME_ORDER[Math.abs(days) % THEME_ORDER.length];
}

function updateThemeButtonLabels(currentTheme) {
  const toggleBtn = document.getElementById("themeToggleBtn");
  if (!toggleBtn) return;
  const current = currentTheme || document.documentElement.getAttribute("data-theme") || "dark";
  const currentIndex = THEME_ORDER.indexOf(current);
  const activeIndex = currentIndex === -1 ? 0 : currentIndex;
  const nextName = THEME_LABELS[THEME_ORDER[(activeIndex + 1) % THEME_ORDER.length]];
  toggleBtn.setAttribute("aria-label", `Switch theme — next: ${nextName}`);
  toggleBtn.setAttribute("title", `Theme: ${THEME_LABELS[current] || current} — click to switch`);
}

function scheduleMidnightThemeCheck() {
  try {
    const now = new Date();
    const istStr = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const istNow = new Date(istStr);
    const istNextMidnight = new Date(istNow);
    istNextMidnight.setHours(24, 0, 1, 0);
    const msUntilMidnight = Math.max(1000, istNextMidnight.getTime() - istNow.getTime());

    setTimeout(() => {
      const manualDate = localStorage.getItem("theme_manual_date");
      const todayIST = getISTDateString();
      if (manualDate !== todayIST) {
        const nextDailyTheme = getDailyISTTheme();
        const html = document.documentElement;
        html.classList.add("theme-transition");
        html.setAttribute("data-theme", nextDailyTheme);
        setTimeout(() => html.classList.remove("theme-transition"), 450);
        updateThemeButtonLabels(nextDailyTheme);
      }
      scheduleMidnightThemeCheck();
    }, msUntilMidnight);
  } catch (e) {
    setInterval(() => {
      const manualDate = localStorage.getItem("theme_manual_date");
      const todayIST = getISTDateString();
      if (manualDate !== todayIST) {
        const currentTheme = document.documentElement.getAttribute("data-theme");
        const nextDailyTheme = getDailyISTTheme();
        if (currentTheme !== nextDailyTheme) {
          document.documentElement.setAttribute("data-theme", nextDailyTheme);
          updateThemeButtonLabels(nextDailyTheme);
        }
      }
    }, 300000);
  }
}

function initThemeToggle() {
  const toggleBtn = document.getElementById("themeToggleBtn");
  if (!toggleBtn) return;

  const current = document.documentElement.getAttribute("data-theme") || "dark";
  updateThemeButtonLabels(current);
  scheduleMidnightThemeCheck();

  toggleBtn.addEventListener("click", () => {
    const active = document.documentElement.getAttribute("data-theme") || "dark";
    const idx = THEME_ORDER.indexOf(active);
    const next = THEME_ORDER[(idx === -1 ? 0 : idx + 1) % THEME_ORDER.length];
    const html = document.documentElement;
    const isReduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    const applyTheme = () => {
      html.setAttribute("data-theme", next);
      const todayIST = getISTDateString();
      localStorage.setItem("theme_manual", next);
      localStorage.setItem("theme_manual_date", todayIST);
      localStorage.setItem("theme", next);
      updateThemeButtonLabels(next);
    };

    if (!isReduced && typeof document.startViewTransition === "function") {
      const rect = toggleBtn.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      html.style.setProperty("--vt-x", `${x}px`);
      html.style.setProperty("--vt-y", `${y}px`);
      html.style.setProperty("--vt-r", `${endRadius}px`);
      document.startViewTransition(applyTheme);
      showThemeCelebration(next, true);
    } else {
      if (!isReduced) html.classList.add("theme-transition");
      applyTheme();
      if (!isReduced) setTimeout(() => html.classList.remove("theme-transition"), 450);
      showThemeCelebration(next, false);
    }
  });
}

function showThemeCelebration(theme, skipWave = false) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const wave = document.getElementById("themeWave");
  const badge = document.getElementById("themeBadge");
  if (!badge) return;
  if (wave && !skipWave) {
    const toggleBtn = document.getElementById("themeToggleBtn");
    if (toggleBtn) {
      const rect = toggleBtn.getBoundingClientRect();
      wave.style.setProperty("--wave-x", `${rect.left + rect.width / 2}px`);
      wave.style.setProperty("--wave-y", `${rect.top + rect.height / 2}px`);
    }
    wave.classList.remove("anim");
  }
  badge.classList.remove("anim");
  const badgeName = document.getElementById("themeBadgeName");
  if (badgeName) badgeName.textContent = THEME_LABELS[theme] || theme;
  const badgeScene = document.getElementById("themeBadgeScene");
  if (badgeScene) {
    const sceneName = (window.THEME_SCENE_NAMES && window.THEME_SCENE_NAMES[theme]) || "";
    badgeScene.textContent = sceneName ? `· ${sceneName}` : "";
  }
  // Double-rAF cleanly restarts CSS animations with zero forced reflow
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (wave && !skipWave) wave.classList.add("anim");
      badge.classList.add("anim");
    });
  });
}

// SVG Vector Icon Definitions for Professional UI
const icons = {
  graduation: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  lightbulb: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`,
  chart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  users: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  heart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  external: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`,
  file: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  info: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  chevronDown: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  chevronUp: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  github: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5A11.5 11.5 0 0 0 .5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.06-.72.08-.7.08-.7 1.17.08 1.78 1.2 1.78 1.2 1.04 1.79 2.74 1.27 3.4.97.11-.76.41-1.27.74-1.56-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.5 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.67.42.36.8 1.07.8 2.17v3.22c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z"/></svg>`
};

// Certifications Data matching certifications.ts
const certCategories = [
  {
    id: "hr",
    label: "HR",
    provider: "LinkedIn Learning",
    mainCert: "HR Certifications",
    iconKey: "users",
    subGroups: [
      {
        heading: "Microsoft HR Manager",
        name: "Microsoft HR Manager Professional",
        provider: "Microsoft — Coursera",
        mainCertUrl: "https://coursera.org/share/3a37e4cc7fc6e45877ac27045e9a37c7",
        courses: [
          { name: "HR Data and Technology", certUrl: "https://coursera.org/share/0a4e7519d4351602098323e625477331" },
          { name: "Process & Policy Execution", certUrl: "https://coursera.org/share/e9e80406cc7cbb1e4cd90b4266ad9055" },
          { name: "Employee Development & Well-Being", certUrl: "https://coursera.org/share/85bf276ebb6236639704cb5820e324fc" },
          { name: "AI-Driven HR Operations", certUrl: "https://coursera.org/share/7d1425ceacf2dddf9ad6be3a0666426a" },
          { name: "Strategic HR Leadership", certUrl: "https://coursera.org/share/f7a50640c6abec8f15a1fb9cf8b70837" }
        ],
        description: "Comprehensive Microsoft professional certification covering HR data & technology systems, policy and process execution, employee development & well-being, AI-driven HR operations, and strategic HR leadership."
      },
      {
        heading: "HRCI Human Resource Associate",
        name: "Human Resource Associate Professional",
        provider: "HRCI — Coursera",
        mainCertUrl: "https://coursera.org/share/0677f1802c28bdf8f8ea40a0dc930750",
        courses: [
          { name: "Talent Acquisition", certUrl: "https://coursera.org/share/ec4c4ccc79accbd5900ae2da4f575235" },
          { name: "Learning and Development", certUrl: "https://coursera.org/share/8d80ad7e85a056d1aeeeae01e434a674" },
          { name: "Compensation and Benefits", certUrl: "https://coursera.org/share/d862fc715256db3c57e65c3bf85b9baa" },
          { name: "Employee Relations", certUrl: "https://coursera.org/share/7cf06002f79dc207504f2bcd1dfdaa79" },
          { name: "Compliance and Risk Management", certUrl: "https://coursera.org/share/0b221ec09e359b730570a38bc038689b" }
        ],
        description: "Comprehensive HRCI professional certification covering talent acquisition, learning & development, total rewards, employee relations, and compliance & risk management."
      },
      {
        heading: "Managing Organizational Change for HR Professionals",
        provider: "SHRM — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/6a758a5ef9ca2ed64b8a26393c9c5b032c74ab4365e990d067fa6da5062cb92b?trk=share_certificate",
        courses: [],
        description: "Focused on how HR professionals can lead and support organizational change initiatives. Covers change models, employee communication, and reducing resistance during transitions."
      },
      {
        heading: "Generative AI in HR",
        provider: "SHRM — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/c25f3a120f6adf4b4bf48854e1f44485a8b6362933f8b33bb533e37f999b8c44?trk=share_certificate",
        courses: [],
        description: "Explores practical use cases of generative AI across core HR functions. Covers policy drafting, employee communication, and everyday HR workflows."
      },
      {
        heading: "Generative AI: Recruiting and Talent Acquisition",
        provider: "NASBA — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/c41db3e9cb5342ac05bcbdbc85ece86db1cfcf974db6be852549e9a28a275177?trk=share_certificate",
        courses: [],
        description: "Covers how generative AI is reshaping recruiting and talent acquisition, candidate screening, and candidate experience."
      },
      {
        heading: "Leveraging Agentic AI in HR",
        provider: "SHRM — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/d7810c38ccb3af32748d4828b827466005ab4bae11136afa7ceec51a8bb2343f?trk=share_certificate",
        courses: [],
        description: "Explores how agentic AI systems and autonomous AI agents can support HR workflows — automating multi-step people processes, assisting decision-making, and reshaping HR operations."
      },
      {
        heading: "Data-Driven HR: AI-Powered People Analytics for Workforce Planning and Employee Experience",
        provider: "SHRM — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/d309c26775d59ac3aab3da08894c1457f8b1e67861e5ffe8c033d1d187969c56?trk=share_certificate",
        courses: [],
        description: "Covers AI-powered people analytics for workforce planning, talent forecasting, and elevating employee experience through data-driven HR decisions."
      }
    ],
    description: "HR-focused certifications covering Microsoft HR management, HRCI associate competencies, people-side change management, and generative AI in HR operations."
  },
  {
    id: "project-management",
    label: "Advanced Management",
    provider: "Coursera",
    mainCert: "Google Project Management",
    mainCertUrl: "https://www.credly.com/badges/f464ef88-cf24-4903-b934-62b937ae0eb4/linked_in_profile",
    iconKey: "chart",
    subGroups: [
      {
        heading: "Google Project Management",
        name: "Google Project Management Professional",
        provider: "Google — Coursera",
        mainCertUrl: "https://www.credly.com/badges/f464ef88-cf24-4903-b934-62b937ae0eb4/linked_in_profile",
        courses: [
          { name: "Foundations of Project Management", certUrl: "https://coursera.org/share/7d12077924b4d7c0aa386afc03d13542" },
          { name: "Project Initiation: Starting a Successful Project", certUrl: "https://coursera.org/share/ad0a89f52ff940eed1f9fac1e6a4b433" },
          { name: "Project Planning: Putting It All Together", certUrl: "https://coursera.org/share/1531ede393ffb408bdf2a23da19a8731" },
          { name: "Project Execution: Running the Project", certUrl: "https://coursera.org/share/e5b5d318e753692204f5823a27a9e9f3" },
          { name: "Agile Project Management", certUrl: "https://coursera.org/share/a3488fb4b77d771b92f67739a930e582" },
          { name: "Capstone: Applying Project Management in the Real World", certUrl: "https://coursera.org/share/b9128d055dc1d052d0e434b7cedb0a48" }
        ]
      },
      {
        heading: "Google People Management",
        provider: "Google — Coursera",
        mainCertUrl: "https://coursera.org/share/91475a0160cfc5c5ca48985966accb09",
        courses: [
          { name: "Create a High-Performing Team", certUrl: "https://coursera.org/share/9e8651ebdc8e1d337252050ffb14f99f" },
          { name: "Set and Achieve Team Goals", certUrl: "https://coursera.org/share/2a389054e5020d93444ce6222fe1a3e6" },
          { name: "Support Individual Growth and Development", certUrl: "https://coursera.org/share/b96d445a71d502d5ce6da56af212227c" },
          { name: "Grow as a Manager", certUrl: "https://coursera.org/share/0ad21312a768928a7afab27ad7be9dfc" }
        ]
      },
      {
        heading: "Introduction to Risk Management",
        provider: "NASBA — LinkedIn Learning",
        mainCertUrl: "https://www.linkedin.com/learning/certificates/17b9bc3bdf92f6f869be2177296a5558a1e62c34e0319c5563707c9e2670dea1?trk=share_certificate",
        courses: [],
        description: "Introductory course on identifying, assessing, and mitigating organizational risks. Covers core risk management frameworks and how to apply them in day-to-day business decisions."
      }
    ],
    description: "Developed practical knowledge in project planning, stakeholder coordination, risk management, and team leadership."
  },
  {
    id: "artificial-intelligence",
    label: "AI & Technical Skills",
    provider: "Coursera",
    mainCert: "Google Prompting Essentials",
    iconKey: "lightbulb",
    subGroups: [
      {
        heading: "Google AI Essentials",
        provider: "Google — Coursera",
        mainCertUrl: "https://coursera.org/share/76947c58b085a4ad9addaf64fed98064",
        courses: [
          { name: "Introduction to AI", certUrl: "https://coursera.org/share/072518e57748c25ad453a4ea80307e10" },
          { name: "Maximize Productivity With AI Tools", certUrl: "https://coursera.org/share/ccd8ecc7f7509dad4083f27dd9cfb26b" },
          { name: "Discover the Art of Prompting", certUrl: "https://coursera.org/share/5c3f9ff973057e969378da6318eeb6e2" },
          { name: "Use AI Responsibly", certUrl: "https://coursera.org/share/e3db2c7274175f976322e38fa0158977" },
          { name: "Stay Ahead of the AI Curve", certUrl: "https://coursera.org/share/1bd232b9a54bf6af1ca3961248408e13" }
        ]
      },
      {
        heading: "Google Prompting Essentials",
        provider: "Google — Coursera",
        mainCertUrl: "https://www.credly.com/badges/a2bb066f-ecb9-4412-9e8a-dd63e1843c9d/linked_in_profile",
        courses: [
          { name: "Start Writing Prompts Like a Pro", certUrl: "https://coursera.org/share/538ec42f165d6a592b3512e88409acae" },
          { name: "Design Prompts for Everyday Work Tasks", certUrl: "https://coursera.org/share/13ef475b624eaf9b30e21d0abbe64699" },
          { name: "Speed Up Data Analysis and Presentation Building", certUrl: "https://coursera.org/share/16366880714aab81e43b8e0f10cf68d0" },
          { name: "Use AI as a Creative or Expert Partner", certUrl: "https://coursera.org/share/d43552bf86631558d7917da101ab305e" }
        ]
      },
      {
        heading: "Google AI Professional",
        provider: "Google — Coursera",
        mainCertUrl: "https://www.coursera.org/account/accomplishments/professional-cert/PF2G8XYT596M",
        courses: [
          { name: "AI Fundamentals", certUrl: "https://coursera.org/share/6e448ace7434ff8b204263a399677d4b" },
          { name: "AI for Brainstorming and Planning", certUrl: "https://coursera.org/share/d9d48c1a9f65b63a843f51c1accd401d" },
          { name: "AI for Research and Insights", certUrl: "https://coursera.org/share/445b33b978a074c7ce444639dbe35f27" },
          { name: "AI for Writing and Communicating", certUrl: "https://coursera.org/share/19307886df66fc8c08e49f5a5667e41d" },
          { name: "AI for Content Creation", certUrl: "https://coursera.org/share/060c2c87dc7d55d7bdba7e01e32ef8a3" },
          { name: "AI for Data Analytics", certUrl: "https://coursera.org/share/b5eba89bdaaa6d3b9d124f50b2fbce68" },
          { name: "AI for App Building", certUrl: "https://coursera.org/share/7e6286ec4b266f036f0c1683aefa483d" },
          { name: "AI for App Deployment", certUrl: "https://coursera.org/share/fe82bb2692bb5051de0965f91ecba3b9" }
        ]
      },
      {
        heading: "Generative AI for Executives and Business Leaders",
        provider: "IBM — Coursera",
        mainCertUrl: "https://coursera.org/share/abb271ff47e79bbb482ff9d7887be85e",
        courses: [
          { name: "GenAI for Executives & Business Leaders: An Introduction", certUrl: "https://coursera.org/share/b6120c2a10a01d688707206820544088" },
          { name: "GenAI for Execs & Business Leaders: Integration Strategy", certUrl: "https://coursera.org/share/5b142b7c6c4e1211df292db52b7f80f6" },
          { name: "GenAI for Execs & Business Leaders: Formulate Your Use Case", certUrl: "https://coursera.org/share/fbe5fe481fb9236d8f8e9af5ff1bfe7e" }
        ]
      },
      {
        heading: "Cyber Security Overview",
        provider: "Infosys",
        mainCertUrl: "pdfs/Cyber Security Overview.pdf",
        courses: [],
        description: "Infosys foundational course covering essential cybersecurity principles, common threats, and best practices for safe digital behavior."
      },
      {
        heading: "Claude 101",
        provider: "Anthropic — Skilljar",
        mainCertUrl: "https://verify.skilljar.com/c/8wzvwcx4ckry",
        courses: [],
        description: "Anthropic's foundational course on Claude covering model capabilities, effective prompting, context management, and responsible AI usage."
      }
    ],
    description: "Focused on leveraging AI tools and core technology skills—including cybersecurity awareness—to enhance productivity, optimize workflows, and support smarter, safer decision-making."
  },
  {
    id: "psychology",
    label: "Psychology & Human Behavior",
    provider: "Coursera",
    mainCert: "Positive Psychology Specialization",
    iconKey: "heart",
    subGroups: [
      {
        heading: "Foundations of Positive Psychology",
        provider: "University of Pennsylvania — Coursera",
        mainCertUrl: "https://coursera.org/share/d8f1d19f5e93488584d6df9091492414",
        courses: [
          { name: "Positive Psychology: Martin E. P. Seligman's Visionary Science", certUrl: "https://coursera.org/share/f44a14c01038af49365ef361c426f049" },
          { name: "Positive Psychology: Applications and Interventions", certUrl: "https://coursera.org/share/ce6f3b16de23225e0c0e43c172f16b97" },
          { name: "Positive Psychology: Character, Grit and Research Methods", certUrl: "https://coursera.org/share/9f6855467f85da4fb60da7f4c1e5018d" },
          { name: "Positive Psychology: Resilience Skills", certUrl: "https://coursera.org/share/31ab59f391efabf994b23619df97d5b2" },
          { name: "Positive Psychology Specialization Project: Design Your Life for Well-being", certUrl: "https://coursera.org/share/fd5b4181926c36f469e3f11edebf7767" }
        ],
        description: "Comprehensive 5-course specialization exploring positive psychological interventions, grit, resilience, and wellbeing science."
      },
      {
        heading: "Introduction to Psychology",
        provider: "Yale University — Coursera",
        mainCertUrl: "https://coursera.org/share/5db216560664adf14989daa0d8223e00",
        courses: [],
        description: "Foundational course on psychological science, exploring perception, memory, social behavior, and human mental processes."
      },
      {
        heading: "The Science of Well-Being",
        provider: "Yale University — Coursera",
        mainCertUrl: "https://coursera.org/share/801ab23d109b8c5cadc40efd7d098d6f",
        courses: [],
        description: "Explores evidence-based strategies for increasing happiness, building productive habits, and fostering personal well-being."
      },
      {
        heading: "Moralities of Everyday Life",
        provider: "Yale University — Coursera",
        mainCertUrl: "https://coursera.org/share/eef5e61a89328c4f7d3010a4ed59cc05",
        courses: [],
        description: "Examines the psychological foundations of moral judgment, empathy, altruism, and human moral behavior."
      },
      {
        heading: "Social Psychology",
        provider: "Wesleyan University — Coursera",
        mainCertUrl: "https://coursera.org/share/30d561587636338817b20598a55b1f84",
        courses: [],
        description: "In-depth study of social influence, interpersonal relationships, group dynamics, and how individuals think about and relate to others."
      }
    ],
    description: "Built a strong understanding of human behavior, motivation, resilience, collaboration, and workplace well-being."
  }
];

// Helper to count main certifications: each program or standalone cert counts as 1
const countSubGroup = (sg) => 1;
const countCategory = (cat) => {
  if (cat.subGroups && cat.subGroups.length > 0) {
    return cat.subGroups.reduce((sum, sg) => sum + countSubGroup(sg), 0);
  }
  return 1;
};
const getTotalCertCount = () => certCategories.reduce((sum, cat) => sum + countCategory(cat), 0);

// Projects Data matching projects.ts
const projectsData = [
  {
    id: "ta-starter-kit",
    title: "Talent Acquisition Starter Kit",
    subtitle: "Recruitment & Coordination Framework",
    description: "A practical starter kit for entry-level hiring support: sample job description, screening criteria, shortlisting format, interview questions, and candidate email templates.",
    category: "Human Resource",
    status: "Completed",
    live: "projects/talent-acquisition-starter-kit.html",
    headerStyle: "linear-gradient(135deg, #1e1b4b, #312e81)",
    skills: ["Recruitment Support", "Job Descriptions", "Candidate Rubrics", "Interviewing", "Candidate Outreach"],
    note: "Practical practice starter kit built for internship readiness and structured hiring support.",
    details: {
      overview: "A practical starter kit for entry-level hiring support: sample job description, screening criteria, shortlisting format, interview questions, and candidate email templates.",
      objective: "To standardize candidate screening, streamline interview coordination, and provide professional communication templates for an active hiring pipeline.",
      summary: "Includes sample JD drafts, must-have vs good-to-have criteria, CV shortlisting scorecard, phone screen questions, structured interview questions, email templates, and intern execution checklist."
    }
  },
  {
    id: "onboarding-checklist",
    title: "New Joiner Onboarding Checklist",
    subtitle: "People Operations Framework",
    description: "A complete onboarding checklist covering pre-joining, Day 1, first week, and 30-60-90 checkpoints for smooth new-hire coordination.",
    category: "Human Resource",
    status: "Completed",
    live: "projects/new-joiner-onboarding-checklist.html",
    headerStyle: "linear-gradient(135deg, #064e3b, #047857)",
    skills: ["HR Operations", "Onboarding", "Process Coordination", "Documentation", "Stakeholder Alignment"],
    note: "Practical workflow framework built for structured new-hire experience and operations coordination.",
    details: {
      overview: "A complete onboarding checklist covering pre-joining, Day 1, first week, and 30-60-90 checkpoints for smooth new-hire coordination.",
      objective: "To track documentation, coordinate orientation checkpoints, and deliver a welcoming, structured experience from pre-joining through the first 90 days.",
      summary: "Includes pre-joining checklist, Day 1 schedule, week-1 milestones, 30-60-90 review criteria, document tracker, and common pitfalls to avoid."
    }
  },
  {
    id: "people-metrics",
    title: "Mini People Metrics Snapshot",
    subtitle: "HR Analytics & Reporting",
    description: "A beginner-friendly people metrics sample with example trackers, definitions, insights, and recommended actions for hiring pipeline or engagement-style data.",
    category: "Human Resource",
    status: "Completed",
    live: "projects/mini-people-metrics-snapshot.html",
    headerStyle: "linear-gradient(135deg, #78350f, #92400e)",
    skills: ["People Analytics", "Spreadsheet Tracking", "HR Metrics", "Data Insights", "Reporting"],
    note: "Practice analytics snapshot with demo numbers demonstrating reporting hygiene and manager-ready summaries.",
    details: {
      overview: "A beginner-friendly people metrics sample with example trackers, definitions, insights, and recommended actions for hiring pipeline or engagement-style data.",
      objective: "To establish standard metric definitions, maintain weekly status trackers, and generate concise 1-minute briefing notes for HR leadership.",
      summary: "Includes time-to-screen and offer conversion calculations, sample demo trackers, 5 plain-language insights, and 3 recommended management actions."
    }
  },
  {
    id: "peoplecore-hris",
    title: "PeopleCore — Enterprise HR Simulator & Academy",
    subtitle: "Hands-on HR Software Simulation & Practical Workforce Training",
    description: "A free, interactive HR software simulator designed to help HR students, job seekers, and people operations teams practice real-world HR tasks in a safe, risk-free environment directly in the browser.",
    category: "Human Resource",
    status: "Completed",
    live: "https://nitishkashyapr.github.io/peoplecore-hris-sandbox/",
    github: "https://github.com/NitishKashyapR/peoplecore-hris-sandbox",
    headerStyle: "linear-gradient(135deg, #042f2e, #0e7490)",
    skills: ["HR Software Simulation", "Global Payroll", "Recruitment Pipeline", "HR Compliance", "Workforce Training"],
    note: "Free, interactive HR software simulator providing hands-on operational practice across payroll, recruitment pipelines, org structures, and compliance calculators.",
    details: {
      about: "PeopleCore is a free, interactive HR software simulator designed to help HR students, job seekers, and people operations teams practice real-world HR tasks in a safe, risk-free environment. Instead of just reading about HR theory, users get hands-on experience using modern HR software directly in their browser.",
      practiceList: [
        { label: "Global Payroll Operations", text: "Run payroll calculations and see real deductions for employees across the US, UK, Germany, and India." },
        { label: "Hiring & Recruitment", text: "Track candidates through an interactive recruiting pipeline, from job posting to offer letter." },
        { label: "Org Charts & Team Management", text: "Manage company hierarchies, promotions, manager changes, and open headcount." },
        { label: "HR Compliance Tools", text: "Use built-in calculators to measure workplace absence patterns, fair-hiring rates, and contractor risks." },
        { label: "Two-Tier Learning Academy", text: "Complete 10 step-by-step training modules to earn a certification, unlocking an exclusive executive audio masterclass." }
      ],
      whyItMatters: "Most enterprise HR software (like Workday or SAP) requires expensive company subscriptions, making it difficult for newcomers to practice. PeopleCore gives anyone instant access to realistic HR workflows with zero setup required.",
      overview: "PeopleCore is a free, interactive HR software simulator designed to help HR students, job seekers, and people operations teams practice real-world HR tasks in a safe, risk-free environment. Instead of just reading about HR theory, users get hands-on experience using modern HR software directly in their browser.",
      objective: "To enable risk-free practical workforce training across multi-jurisdiction payroll, recruiting pipelines, org chart management, and compliance calculations directly in the browser.",
      summary: "Features global payroll for 4 countries (US, UK, DE, IN), interactive recruiting pipeline, hierarchy management, built-in compliance calculators, and a 10-module academy with certification and executive masterclass."
    }
  },
  {
    id: "digicolibri",
    title: "DigiColibri",
    subtitle: "Business Promotion Design",
    description: "Led design and prototyping in a 12-member team for a college Shark Tank-style competition. Coordinated workflows, prepared the pitch, and delivered a live prototype under deadline. Result: 1st place.",
    category: "Academic",
    status: "Completed",
    live: "https://digicolibri.lovable.app/",
    headerStyle: "linear-gradient(135deg, #1e1b4b, #4338ca)",
    skills: ["Business Model", "Market Strategy", "Digital Marketing"],
    note: "Undertaken during my 1st semester of MBA as part of an academic initiative. Our team of 12 members won 1st place in a Shark Tank-style college competition. I took on the website design and created a live working prototype using modern tools.",
    details: {
      overview: "DigiColibri is a conceptual business model built around helping small and medium-sized brands grow their digital presence through strategic outreach and creative content.",
      objective: "To create an accessible and affordable digital promotion service that empowers emerging brands to compete online.",
      summary: "The project explores the end-to-end process of brand promotion — from identifying a client's unique value proposition to crafting compelling campaigns."
    }
  },
  {
    id: "ai-project-memory",
    title: "AI Project Memory Framework",
    subtitle: "Autonomous Agentic Memory",
    description: "A robust, drift-free persistent memory architecture for AI coding assistants using living markdown knowledge bases, sandboxed subagents, and session lifecycle hooks.",
    category: "Innovation",
    status: "Completed",
    live: "projects/ai-project-memory-framework.html",
    headerStyle: "linear-gradient(135deg, #090d16, #1e1b4b)",
    skills: ["Agentic AI", "Subagent Sandboxing", "Workflow Automation", "System Architecture", "Prompt Engineering"],
    note: "Production-grade autonomous AI memory architecture pattern engineered for persistent context alignment across Claude Code, Antigravity, Cursor, and OpenCode.",
    details: {
      overview: "A robust, drift-free persistent memory architecture framework designed to eliminate session amnesia, context drift, and hallucinated decisions across multi-session AI coding projects.",
      objective: "To establish a reproducible 3-pillar autonomous memory system: durable human-auditable markdown artifacts (rules vs. session logs), a permission-locked sandboxed subagent, and deterministic session lifecycle hooks.",
      summary: "Includes complete PROJECT_MEMORY.md and PROJECT_LOGS.md two-file schema, memory-keeper subagent YAML configuration with strict two-file permission masks, session lifecycle protocols (start/active/cascade/end), 5 architecture invariants, and a 4-step quick setup recipe."
    }
  },
  {
    id: "seva-setu",
    title: "Seva Setu",
    subtitle: "Public Services App Proposal",
    description: "Team proposal for a digital channel connecting citizens with local administration for issue reporting and follow-up. Focused on process flow, clarity of roles, and practical escalation steps.",
    category: "Innovation",
    status: "Completed",
    headerStyle: "linear-gradient(135deg, #064e3b, #059669)",
    skills: ["Civic Tech", "App Design", "Public Policy"],
    pdf: "pdfs/Seva Satu.pdf",
    note: "Undertaken during my 1st semester of MBA as part of an academic initiative with four team members. I conceptualized the core idea for civic problem reporting and emergency response.",
    details: {
      overview: "Seva Setu is a digital platform concept designed to bridge the gap between citizens and government bodies.",
      objective: "To establish a seamless digital bridge for civic problem reporting, engineer assessment, public job creation, and emergency response.",
      summary: "The app features two core pillars: Civic Problem Resolution and Critical Emergency Response."
    }
  },
  {
    id: "union-bank",
    title: "Market Research Study",
    subtitle: "Union Bank & Semiconductor Industry",
    description: "Led structured research projects, including a consumer study for Union Bank of India and a detailed industry analysis of India’s semiconductor ecosystem. Strengthened skills in data review, writing, and recommendation quality.",
    category: "Research",
    status: "Completed",
    headerStyle: "linear-gradient(135deg, #78350f, #b45309)",
    skills: ["Market Research", "Industry Analysis", "PESTLE", "Data Analysis"],
    pdf: "pdfs/Union bank of India.pdf",
    note: "Academic research initiatives undertaken during my 1st and 2nd semesters of MBA."
  },
  {
    id: "portfolio",
    title: "This Portfolio Website",
    subtitle: "Personal Professional Portfolio",
    description: "Personal professional website designed and built to present education, credentials, and work samples in a clear format.",
    category: "Personal",
    status: "Live",
    headerStyle: "linear-gradient(135deg, #4a1942, #9b59b6)",
    skills: ["Web Architecture", "UI Design", "Clean Code"],
    details: {
      overview: "A fully responsive, modern portfolio website built from the ground up.",
      objective: "To create a polished, professional online presence that reflects my skills, personality, and growth.",
      summary: "Features smooth animations, dynamic certification listings, interactive project cards, and a clean aesthetic."
    }
  }
];

// Testimonials Data matching Screenshot 2
const testimonialsData = [
  { initial: "S", bg: "linear-gradient(135deg, #6366f1, #8b5cf6)", stars: 5, text: "Working with Nitish on our HR case study was smooth — he helps break the problem into smaller parts so the team can move forward.", name: "Case Study Partner", role: "MBA Classmate" },
  { initial: "D", bg: "linear-gradient(135deg, #2563eb, #3b82f6)", stars: 5, text: "Nitish brings a positive energy to group work and keeps things organised when we're prepping for presentations.", name: "Presentation Teammate", role: "MBA Group Member" },
  { initial: "K", bg: "linear-gradient(135deg, #d946ef, #a855f7)", stars: 5, text: "Reliable and curious about the subject — Nitish does his part well and is easy to work alongside.", name: "Coursework Partner", role: "MBA Peer" },
  { initial: "M", bg: "linear-gradient(135deg, #059669, #10b981)", stars: 5, text: "He often shows the team simple ways to use AI tools in our HR assignments, which has been genuinely helpful.", name: "Study Group Member", role: "MBA Colleague" },
  { initial: "R", bg: "linear-gradient(135deg, #f59e0b, #d97706)", stars: 5, text: "Nitish is a good listener in group discussions and is open to other people's ideas before settling on a direction.", name: "Research Partner", role: "Academic Collaborator" },
  { initial: "A", bg: "linear-gradient(135deg, #ec4899, #f43f5e)", stars: 5, text: "Nitish is curious and keeps learning new things, and he's usually happy to share what he picks up with the rest of us.", name: "Assignment Partner", role: "MBA Peer" }
];

// Digital Badges Catalog (23 Official Verified Badges)
const badgesData = [
  {
    "id": "google-prompting-essentials",
    "title": "Google Prompting Essentials",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-prompting-essentials-badge.png",
    "badgeUrl": "https://www.credly.com/badges/a2bb066f-ecb9-4412-9e8a-dd63e1843c9d/linked_in_profile",
    "description": "Demonstrates core expertise in designing effective prompts, context management, multi-turn AI workflows, and optimizing Generative AI tools for professional productivity.",
    "skills": [
      "Prompt Engineering",
      "Generative AI",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "google-project-management",
    "title": "Google Project Management Professional",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-project-management-badge.png",
    "badgeUrl": "https://www.credly.com/badges/f464ef88-cf24-4903-b934-62b937ae0eb4/linked_in_profile",
    "description": "Verified professional qualification in traditional and Agile project management, project documentation, risk management, strategic planning, and team leadership.",
    "skills": [
      "Project Management",
      "Agile & Scrum",
      "Risk Management"
    ],
    "verified": true
  },
  {
    "id": "google-people-management-essentials-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google People Management Essentials",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-people-management-essentials-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/b5d6d8b1-789d-4b75-81d7-5b19abb02844/public_url",
    "description": "Those who earn the Google People Management Essentials Certificate have demonstrated their competence in foundational people management skills. Through hands-on activities and a...",
    "skills": [
      "HR Management",
      "People Strategy",
      "Organizational Change"
    ],
    "verified": true
  },
  {
    "id": "human-resource-associate-professional-certificate-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Human Resource Associate Professional Certificate",
    "issuer": "HRCI",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/human-resource-associate-professional-certificate-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/8b78593b-64fc-403d-9b90-7f0d4e00d6ad/public_url",
    "description": "Human Resource professionals have a significant impact on an organization\u2019s success. They play a vital role in hiring the right people, developing employee policies, and creatin...",
    "skills": [
      "HR Management",
      "People Strategy",
      "Organizational Change"
    ],
    "verified": true
  },
  {
    "id": "artificial-intelligence-fundamentals-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r",
    "title": "Artificial Intelligence Fundamentals",
    "issuer": "IBM",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/artificial-intelligence-fundamentals-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/37fee686-d4a0-4ad6-9c4a-d3aecf7a4683/public_url",
    "description": "This credential earner demonstrates knowledge of artificial intelligence (AI) concepts, such as natural language processing, computer vision, machine learning, deep learning, ch...",
    "skills": [
      "Professional Skills",
      "Certified Credential"
    ],
    "verified": true
  },
  {
    "id": "genai-for-execs-business-leaders-formulate-your-use-case-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "GenAI for Execs & Business Leaders: Formulate Your Use Case",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/genai-for-execs-business-leaders-formulate-your-use-case-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/afe55edb-02dd-4069-b252-16f25b8e6ed6/public_url",
    "description": "The badge earner can use Generative AI (GenAI) to support business goals by crafting effective prompts, identifying pain points, and selecting appropriate GenAI applications to ...",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "genai-for-execs-business-leaders-integration-strategy-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "GenAI for Execs & Business Leaders: Integration Strategy",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/genai-for-execs-business-leaders-integration-strategy-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/36a0781a-3935-4536-94ba-d82bea2233c3/public_url",
    "description": "The badge earner understands factors to consider when choosing a business case for scaling AI to drive ROI. They can explain complexities in relation to AI regulations. They can...",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "genai-for-executives-business-leaders-an-introduction-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "GenAI for Executives & Business Leaders: An Introduction",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/genai-for-executives-business-leaders-an-introduction-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/8dac2b42-f543-46e8-9abd-de5818831543/public_url",
    "description": "This credential earner can demonstrate a foundation level understanding of Generative AI (GenAI) as it relates to a business leader or executive's expected level of knowledge. T...",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "generative-ai-for-business-leaders-executives-specialization-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Generative AI for Business Leaders & Executives Specialization",
    "issuer": "IBM",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/generative-ai-for-business-leaders-executives-specialization-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/d1ab23b2-2d9a-41fe-bae9-646069a9a84e/public_url",
    "description": "The badge earner has foundational knowledge of generative AI governance and applications, and can effectively align AI strategies with organizational goals. Using IBM watsonx or...",
    "skills": [
      "Generative AI",
      "LLM Strategy",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-app-building-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for App Building",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-app-building-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/b7fc1d97-b0ea-41c1-844d-6286624fd88e/public_url",
    "description": "Those who earn the AI for App Building badge from Google can apply \"vibe coding\"\u2014a technique where natural language is used to generate fully functioning code. They have mapped ...",
    "skills": [
      "Vibe Coding",
      "AI App Building",
      "Prompt Engineering"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-app-deployment-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for App Deployment",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-app-deployment-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/3e49905b-a55e-4eb3-acac-c2b4cc79ca00/public_url",
    "description": "Those who earn the AI for App Deployment badge from Google can vibe code a user-friendly tool that they can share with others. They have built a plan for their app before generating any code, tested and debugged their app prototype, and deployed their app so others can use it with confidence.",
    "skills": [
      "Vibe Coding",
      "AI App Deployment",
      "Prompt Engineering"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-brainstorming-and-planning-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for Brainstorming and Planning",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-brainstorming-and-planning-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/dd0518b2-21bb-4fec-bd22-4153c1b018cf/public_url",
    "description": "Those who earn the AI for Brainstorming and Planning badge from Google can transform abstract ideas into actionable project plans using AI. They have demonstrated the ability to...",
    "skills": [
      "AI Planning",
      "Brainstorming",
      "Project Strategy"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-content-creation-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for Content Creation",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-content-creation-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/381716eb-4d8b-4bae-bef0-f16b69d677e3/public_url",
    "description": "Those who earn the AI for Content Creation badge from Google can use AI to generate and transform multimedia content. They have demonstrated the ability to create marketing asse...",
    "skills": [
      "AI Content Creation",
      "Generative Media"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-data-analysis-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for Data Analysis",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-data-analysis-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/afde94f8-6ed5-4733-9ac6-12177b87cd93/public_url",
    "description": "Those who earn the AI for Data Analysis badge from Google can use AI to clean, analyze, and visualize complex data. They have acquired the skills to convert messy, unstructured ...",
    "skills": [
      "AI Data Analysis",
      "Insights & Analytics"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-research-and-insights-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for Research and Insights",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-research-and-insights-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/540fbe0c-a890-42af-8163-6a509b9c3ad1/public_url",
    "description": "Those who earn the AI for Research and Insights badge from Google can leverage AI to increase the speed and depth of their research. They have the skills to synthesize complex, ...",
    "skills": [
      "AI Research",
      "Web Insights",
      "Prompting"
    ],
    "verified": true
  },
  {
    "id": "google-ai-for-writing-and-communicating-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI for Writing and Communicating",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-for-writing-and-communicating-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/1d8bb157-fe8c-41ef-8d26-26cc21eb903d/public_url",
    "description": "Those who earn the AI for Writing and Communicating badge from Google can use AI to refine communication strategies and produce high-quality writing. They are proficient in tran...",
    "skills": [
      "AI Writing",
      "Executive Communication"
    ],
    "verified": true
  },
  {
    "id": "google-ai-fundamentals-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI Fundamentals",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-fundamentals-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/4abf1d14-5e75-401d-9735-af736b94677b/public_url",
    "description": "Those who earn the AI Fundamentals badge from Google have adopted the \"AI as a Collaborator\" mindset and developed an understanding of the AI ecosystem, including models, featur...",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "google-ai-professional-certificate-was-issued-by-coursera-to-nitish-kashyap-r",
    "title": "Google AI Professional Certificate",
    "issuer": "Google",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/google-ai-professional-certificate-was-issued-by-coursera-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/cc579c24-d587-42c5-a1f6-a26c57c48d20/public_url",
    "description": "Those who earn the Google AI Professional Certificate are fluent in AI, and have completed 7 courses demonstrating their ability to apply AI to the skills where AI is transformi...",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "skillsbuild-customer-engagement-communication-and-personality-dynamics-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r",
    "title": "SkillsBuild - Customer Engagement: Communication and Personality Dynamics",
    "issuer": "IBM",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/skillsbuild-customer-engagement-communication-and-personality-dynamics-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/bb3973c5-83f6-4cbc-9a70-eeccf1d2e9bc/public_url",
    "description": "This credential earner understands methodologies and best practices for building rapport and engaging in productive communication. The individual knows communication skills that...",
    "skills": [
      "Customer Success",
      "Personality Dynamics"
    ],
    "verified": true
  },
  {
    "id": "skillsbuild-customer-engagement-problem-solving-and-process-controls-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r",
    "title": "SkillsBuild - Customer Engagement: Problem Solving and Process Controls",
    "issuer": "IBM",
    "platform": "Credly Verified Badge",
    "badgeImg": "assets/badges/skillsbuild-customer-engagement-problem-solving-and-process-controls-was-issued-by-ibm-skillsbuild-to-nitish-kashyap-r.png",
    "badgeUrl": "https://www.credly.com/badges/ef61a031-eb22-41f8-b8f0-7b5beed4975a/public_url",
    "description": "This credential earner knows best practices essential to resolving client problems through organization, retrieval, and usage of resources and information essential to customer ...",
    "skills": [
      "Customer Success",
      "Personality Dynamics"
    ],
    "verified": true
  },
  {
    "id": "gen-ai-unlock-foundational-concepts",
    "title": "Gen AI: Unlock Foundational Concepts",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/gen-ai-unlock-foundational-concepts.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/26176113",
    "description": "",
    "skills": [
      "Generative AI",
      "LLM Strategy",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "attention-mechanism",
    "title": "Attention Mechanism",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/attention-mechanism.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/26131538",
    "description": "",
    "skills": [
      "Transformer Models",
      "Deep Learning",
      "GenAI Architecture"
    ],
    "verified": true
  },
  {
    "id": "gen-ai-beyond-the-chatbot",
    "title": "Gen AI: Beyond the Chatbot",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/gen-ai-beyond-the-chatbot.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/25790700",
    "description": "",
    "skills": [
      "Generative AI",
      "LLM Strategy",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "ai-boost-bites-your-personal-feedback-agent",
    "title": "AI Boost Bites: Your Personal Feedback Agent",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/ai-boost-bites-your-personal-feedback-agent.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/25777975",
    "description": "",
    "skills": [
      "Generative AI",
      "Prompting",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "gen-ai-navigate-the-landscape",
    "title": "Gen AI: Navigate the Landscape",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/gen-ai-navigate-the-landscape.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/26181315",
    "description": "",
    "skills": [
      "Generative AI",
      "LLM Strategy",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "gen-ai-apps-transform-your-work",
    "title": "Gen AI Apps: Transform Your Work",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/gen-ai-apps-transform-your-work.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/26182097",
    "description": "",
    "skills": [
      "Generative AI",
      "AI Apps",
      "AI Productivity"
    ],
    "verified": true
  },
  {
    "id": "gen-ai-agents-transform-your-organization",
    "title": "Gen AI Agents: Transform Your Organization",
    "issuer": "Google",
    "platform": "Google Cloud Skills Boost",
    "badgeImg": "assets/badges/gen-ai-agents-transform-your-organization.png",
    "badgeUrl": "https://www.skills.google/public_profiles/03ba0724-ae09-42e2-96fb-c86b3101827c/badges/26898888",
    "description": "Gen AI Agents: Transform Your Organization explores how organizations can use custom gen AI agents to help tackle specific business challenges. Includes hands-on practice building a gen AI agent, exploring models, reasoning loops, and tools.",
    "skills": [
      "Generative AI",
      "AI Agents",
      "AI Productivity"
    ],
    "verified": true
  }
];

// Education Data (single source of truth)
const educationData = [
  {
    degree: "Master of Business Administration (MBA)",
    institution: "VIMTECH, Tumkur",
    specialization: "HR Specialization",
    period: "2025 — Present",
    status: "Pursuing",
    focus: "People strategy, leadership development, and organizational effectiveness."
  },
  {
    degree: "Bachelor of Commerce (B.Com) – Accounting and Finance",
    institution: "Vidyavahini First Grade College",
    period: "2022 — 2025",
    status: "Completed",
    focus: "Accounting, finance, and core business principles."
  },
  {
    degree: "Pre-University Course (Commerce)",
    institution: "Sri Vani PU College",
    period: "2020 — 2022",
    status: "Completed",
    focus: "Commerce stream with a focus on foundational business subjects."
  }
];

// Experience Data (single source of truth)
const experienceData = [
  {
    id: "ienergizer-hr-intern",
    role: "Human Resources Intern",
    company: "iEnergizer",
    employmentType: "Full-time",
    startYear: 2026,
    startMonth: 12, // 1-indexed (Dec = 12)
    endYear: null,  // null = Present
    endMonth: null,
    location: "AKR Tech Park, Kudlugate, Bengaluru",
    workMode: "On-site",
    logo: "assets/logos/ienergizer.svg",
    logoAlt: "iEnergizer logo",
    skills: ["HR Operations", "Talent Acquisition", "Employee Coordination", "On-site"]
  }
];

const EXP_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const getISTYearMonth = (date = new Date()) => {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "numeric"
    }).formatToParts(date);
    const year = Number(parts.find(p => p.type === "year").value);
    const month = Number(parts.find(p => p.type === "month").value);
    if (Number.isFinite(year) && Number.isFinite(month) && month >= 1 && month <= 12) {
      return { year, month };
    }
  } catch (e) {
    // Fallback to manual UTC+5:30 offset if Intl timeZone is unavailable
  }
  const utcMs = date.getTime() + (date.getTimezoneOffset() * 60000);
  const ist = new Date(utcMs + (3600000 * 5.5));
  return { year: ist.getFullYear(), month: ist.getMonth() + 1 };
};

const calculateLinkedInDuration = (startYear, startMonth, endYear = null, endMonth = null, nowDate = new Date()) => {
  const istNow = getISTYearMonth(nowDate);
  const effEndYear = endYear != null ? endYear : istNow.year;
  const effEndMonth = endMonth != null ? endMonth : istNow.month;

  const rawMonths = (effEndYear - startYear) * 12 + (effEndMonth - startMonth) + 1;
  const totalMonths = Math.max(1, rawMonths);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "yr" : "yrs"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "mo" : "mos"}`);

  return {
    months: totalMonths,
    label: parts.join(" ")
  };
};

const formatExperienceDateRange = (exp, nowDate = new Date()) => {
  const startLabel = `${EXP_MONTH_NAMES[exp.startMonth - 1]} ${exp.startYear}`;
  const isPresent = exp.endYear == null || exp.endMonth == null;
  const endLabel = isPresent ? "Present" : `${EXP_MONTH_NAMES[exp.endMonth - 1]} ${exp.endYear}`;
  const dur = calculateLinkedInDuration(exp.startYear, exp.startMonth, exp.endYear, exp.endMonth, nowDate);
  return {
    startLabel,
    endLabel,
    isPresent,
    duration: dur,
    text: `${startLabel} – ${endLabel} · ${dur.label}`
  };
};

// ============================================================
// CENTRALIZED PORTFOLIO DATA STORE
// Single source of truth for ALL professional content:
// Profile, Experience, Certifications, Digital Badges, Projects, Education.
// Every UI renderer AND the hidden LLM plaintext fallback
// (#llm-profile-data) is generated from this one object.
// Add or update an entry here and it automatically flows
// into the visible UI and the machine-readable plaintext area.
// ============================================================
const PORTFOLIO_DATA = {
  profile: {
    name: "Nitish Kashyap R",
    // TEMPORARILY HIDDEN: title: "MBA (HR) Student | Open to HR Internships",
    title: "Human Resources Intern at iEnergizer | MBA (HR) Student",
    email: "nitishkashyapr4@gmail.com",
    location: "Tumkur / Bengaluru, Karnataka, India",
    linkedin: "https://www.linkedin.com/in/nitishkashyapr",
    github: "https://github.com/NitishKashyapR",
    website: "https://nitishkashyapr.github.io/nitishkashyapr.com/"
  },
  experience: experienceData,
  certifications: certCategories,
  badges: badgesData,
  projects: projectsData,
  education: educationData
};

const escapeExpHtml = (str) => String(str || "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

const updateExperienceDurations = () => {
  const nowDate = new Date();
  const list = PORTFOLIO_DATA.experience || [];
  list.forEach((exp) => {
    const info = formatExperienceDateRange(exp, nowDate);
    const durEl = document.querySelector(`[data-exp-duration="${exp.id}"]`);
    if (durEl) durEl.textContent = info.text;
  });

  const primaryExp = list.find(e => e.endYear == null) || list[0];
  const heroDurEl = document.getElementById("heroExpDuration");
  if (primaryExp && heroDurEl) {
    const dur = calculateLinkedInDuration(
      primaryExp.startYear,
      primaryExp.startMonth,
      primaryExp.endYear,
      primaryExp.endMonth,
      nowDate
    );
    heroDurEl.textContent = `${primaryExp.company} · ${dur.label}`;
  }
};

const renderExperienceSection = () => {
  const container = document.getElementById("experienceList");
  const list = PORTFOLIO_DATA.experience || [];
  if (!container || !list.length) {
    updateExperienceDurations();
    return;
  }

  const nowDate = new Date();
  container.innerHTML = list.map((exp, idx) => {
    const info = formatExperienceDateRange(exp, nowDate);
    const delayClass = idx > 0 ? ` delay-${Math.min(idx + 1, 4)}` : " delay-1";
    const metaSuffix = exp.workMode ? ` <span class="exp-mode-inline"><span class="exp-mode-sep" aria-hidden="true">· </span>${escapeExpHtml(exp.workMode)}</span>` : "";
    const statusBadgeHtml = info.isPresent
      ? `<span class="experience-present-pill"><span class="animate-pulse-dot status-dot" aria-hidden="true"></span>Present</span>`
      : `<span class="status-badge-muted">Completed</span>`;
    const pillsHtml = (exp.skills || []).map(skill =>
      `<span class="pill-tag">${escapeExpHtml(skill)}</span>`
    ).join("");

    return `
      <article class="experience-card ed-exp-band spotlight-surface reveal-on-scroll revealed${delayClass}" data-exp-id="${escapeExpHtml(exp.id)}">
        <div class="experience-top-row">
          <div class="experience-identity">
            <div class="experience-logo-frame">
              <img src="${escapeExpHtml(exp.logo)}" alt="${escapeExpHtml(exp.logoAlt || exp.company)}" loading="lazy" decoding="async" width="64" height="64" />
            </div>
            <div class="experience-info">
              <h3 class="experience-role">${escapeExpHtml(exp.role)}</h3>
              <div class="experience-company-row">
                <span class="experience-company">${escapeExpHtml(exp.company)}</span>
                <span class="experience-sep" aria-hidden="true">·</span>
                <span class="experience-type">${escapeExpHtml(exp.employmentType)}</span>
              </div>
              <div class="experience-location">${escapeExpHtml(exp.location)}${metaSuffix}</div>
            </div>
          </div>
          <div class="experience-status-col">
            ${statusBadgeHtml}
            <span class="experience-duration" data-exp-duration="${escapeExpHtml(exp.id)}">${escapeExpHtml(info.text)}</span>
          </div>
        </div>
        <div class="experience-divider" aria-hidden="true"></div>
        <div class="experience-footer-row">
          <div class="experience-pills">
            ${pillsHtml}
          </div>
        </div>
      </article>
    `;
  }).join("");

  updateExperienceDurations();
};

// ============================================================
// LLM / AI CRAWLER PLAINTEXT DATA ENGINE
// Renders ALL profile data from PORTFOLIO_DATA into the hidden
// #llm-profile-data container so AI crawlers, resume parsers,
// and non-JS agents can read it straight from the DOM without
// any external file fetches. Every entry is placed on its own
// distinct line under clearly labeled sub-headings.
// ============================================================
const renderLLMProfileData = () => {
  const container = document.getElementById("llm-profile-data");
  if (!container) return;

  const certifications = PORTFOLIO_DATA.certifications.flatMap(cat =>
    (cat.subGroups || []).map(sg => ({
      name: sg.name || sg.heading,
      category: cat.label,
      provider: sg.provider,
      url: sg.mainCertUrl
    }))
  );

  const certificationsHtml = certifications.map(c =>
    `        <li><strong>${c.name}</strong> — Category: ${c.category} — Issuer: ${c.provider}${c.url ? ` — <a tabindex="-1" href="${c.url}">Verify Certification</a>` : ''}</li>`
  ).join("\n");

  const badgesHtml = PORTFOLIO_DATA.badges.map(b =>
    `        <li><strong>${b.title}</strong> — Issuer: ${b.issuer} — Platform: ${b.platform} — <a tabindex="-1" href="${b.badgeUrl}">Verify Badge</a></li>`
  ).join("\n");

  const projectsHtml = PORTFOLIO_DATA.projects.map(p =>
    `        <li><strong>${p.title}</strong> — Status: ${p.status || "Completed"} — ${p.description}</li>`
  ).join("\n");

  const experienceHtml = (PORTFOLIO_DATA.experience || []).map(exp => {
    const info = formatExperienceDateRange(exp);
    const meta = [exp.employmentType, exp.location, exp.workMode].filter(Boolean).join(" · ");
    return `        <li><strong>${escapeExpHtml(exp.role)}</strong> at <strong>${escapeExpHtml(exp.company)}</strong> (${info.startLabel} – ${info.endLabel})${meta ? ` — ${escapeExpHtml(meta)}` : ""}</li>`;
  }).join("\n");

  const educationHtml = PORTFOLIO_DATA.education.map(e =>
    `        <li><strong>${e.degree}</strong> — ${e.institution} — Period: ${e.period} — Status: ${e.status}${e.focus ? ` — ${e.focus}` : ''}</li>`
  ).join("\n");

  container.innerHTML = `
    <h3>Professional Experience</h3>
    <ul>
${experienceHtml}
    </ul>
    <h3>Verified Certifications Earned by Nitish Kashyap R</h3>
    <p>The following ${certifications.length} professional certifications were earned by Nitish Kashyap R across Coursera, LinkedIn Learning, HRCI, SHRM, NASBA, IBM, Infosys, and Google platforms:</p>
    <ol>
${certificationsHtml}
    </ol>
    <h3>Verified Digital Badges Earned by Nitish Kashyap R</h3>
    <p>The following ${PORTFOLIO_DATA.badges.length} verified digital badges were earned by Nitish Kashyap R across Credly and Google Cloud Skills Boost platforms:</p>
    <ol>
${badgesHtml}
    </ol>
    <h3>Featured Projects and Academic Innovations</h3>
    <p>The following projects were conceptualized, researched, and built by Nitish Kashyap R:</p>
    <ul>
${projectsHtml}
    </ul>
    <h3>Education and Academic Journey</h3>
    <ul>
${educationHtml}
    </ul>
  `;
};

// Document Ready
document.addEventListener("DOMContentLoaded", () => {
  // Mobile Navigation Toggle
  const toggleBtn = document.getElementById("mobileToggleBtn");
  const mobileOverlay = document.getElementById("mobileMenuOverlay");

  if (toggleBtn && mobileOverlay) {
    toggleBtn.addEventListener("click", () => {
      const isActive = mobileOverlay.classList.toggle("active");
      toggleBtn.classList.toggle("open", isActive);
      toggleBtn.setAttribute("aria-expanded", String(isActive));
      document.body.classList.toggle("menu-open", isActive);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 960 && mobileOverlay.classList.contains("active")) {
        closeMobileMenu();
      }
    });
  }

  const closeMobileMenu = () => {
    if (!mobileOverlay || !toggleBtn) return;
    mobileOverlay.classList.remove("active");
    toggleBtn.classList.remove("open");
    toggleBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  };

  window.scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      closeMobileMenu();
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Dynamic Certificate Counter Auto-Updater
  const updateDynamicCounts = () => {
    const total = getTotalCertCount();
    const aiCat = certCategories.find(c => c.id === "artificial-intelligence");
    const mgmtCat = certCategories.find(c => c.id === "project-management");
    const psychCat = certCategories.find(c => c.id === "psychology");
    const hrCat = certCategories.find(c => c.id === "hr");

    const aiCount = aiCat ? countCategory(aiCat) : 0;
    const mgmtCount = mgmtCat ? countCategory(mgmtCat) : 0;
    const psychCount = psychCat ? countCategory(psychCat) : 0;
    const hrCount = hrCat ? countCategory(hrCat) : 0;

    const heroEl = document.getElementById("heroCertCount");
    if (heroEl) {
      heroEl.dataset.target = String(total);
      heroEl.dataset.suffix = "+";
      heroEl.textContent = `${total}+`;
    }

    const aboutEl = document.getElementById("aboutCertCount");
    if (aboutEl) {
      aboutEl.dataset.target = String(total);
      aboutEl.dataset.suffix = "+";
      aboutEl.innerHTML = `${total}<span style="font-size: 1.8rem; color: var(--text-accent);">+</span>`;
    }

    const darkCardEl = document.getElementById("certDarkCardCount");
    if (darkCardEl) darkCardEl.innerText = `${total}+`;

    const certTotalEl = document.getElementById("certTotalStat");
    if (certTotalEl) certTotalEl.innerText = `${total}`;

    const certAiEl = document.getElementById("certAiStat");
    if (certAiEl) certAiEl.innerText = `${aiCount}`;

    const certMgmtEl = document.getElementById("certMgmtStat");
    if (certMgmtEl) certMgmtEl.innerText = `${mgmtCount}`;

    const certPsychEl = document.getElementById("certPsychStat");
    if (certPsychEl) certPsychEl.innerText = `${psychCount}`;

    const certHrEl = document.getElementById("certHrStat");
    if (certHrEl) certHrEl.innerText = `${hrCount}`;

    const badgeCount = badgesData.length;
    const heroBadgeEl = document.getElementById("heroBadgeCount");
    if (heroBadgeEl) heroBadgeEl.innerText = `${badgeCount}`;

    const darkCardBadgeEl = document.getElementById("badgeDarkCardCount");
    if (darkCardBadgeEl) darkCardBadgeEl.innerText = `${badgeCount}`;
  };

  updateDynamicCounts();

  // Render centralized profile data into the hidden plaintext
  // fallback container for LLM crawlers, parsers, and bots.
  renderLLMProfileData();

  // Render live Experience section & keep IST duration updated
  renderExperienceSection();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateExperienceDurations();
  });
  setInterval(updateExperienceDurations, 3600000);

  // Full Screen Certifications & Badges View Logic
  const certFullView = document.getElementById("certificationsFullView");
  const certFullContent = document.getElementById("certFullContent");
  let activeCertFilter = null;
  let activeCertTab = "certificates"; // "certificates" | "badges"
  let activeOpenBlock = null; // only one accordion block can be open at a time



  let savedScrollY = 0;
  let isScrollLocked = false;
  const mainContentEl = document.getElementById("main-content");
  const overlayStack = [];
  const overlayTriggers = new WeakMap();

  const getFocusableElements = (container) => {
    if (!container) return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll(selector)).filter((el) => {
      if (el.closest("[inert]") || el.closest("[aria-hidden='true']")) return false;
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && el.getClientRects().length > 0;
    });
  };

  const syncOverlayInert = () => {
    const top = overlayStack[overlayStack.length - 1] || null;
    if (mainContentEl) mainContentEl.inert = Boolean(top);
    const navEl = document.querySelector("nav.navbar");
    if (navEl) navEl.inert = Boolean(top);
    [certFullView, projectsFullView, modalBackdrop].forEach((ov) => {
      if (!ov) return;
      ov.inert = ov !== top;
    });
  };

  const pushOverlay = (ov, initialFocusEl) => {
    if (!ov) return;
    if (!overlayStack.includes(ov)) {
      overlayTriggers.set(ov, document.activeElement instanceof HTMLElement ? document.activeElement : null);
      overlayStack.push(ov);
    }
    ov.classList.add("active");
    syncOverlayInert();
    lockBodyScroll();
    requestAnimationFrame(() => {
      const target = initialFocusEl || getFocusableElements(ov)[0];
      if (target && typeof target.focus === "function") {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    });
  };

  const popOverlay = (ov) => {
    if (!ov) return;
    ov.classList.remove("active");
    const idx = overlayStack.lastIndexOf(ov);
    if (idx !== -1) overlayStack.splice(idx, 1);
    syncOverlayInert();
    if (overlayStack.length === 0) {
      unlockBodyScroll();
    }
    const trigger = overlayTriggers.get(ov);
    overlayTriggers.delete(ov);
    if (trigger && trigger.isConnected && typeof trigger.focus === "function") {
      requestAnimationFrame(() => {
        try { trigger.focus({ preventScroll: true }); } catch (e) { trigger.focus(); }
      });
    }
  };

  // Focus trap for the topmost open dialog overlay
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || overlayStack.length === 0) return;
    const top = overlayStack[overlayStack.length - 1];
    const focusables = getFocusableElements(top);
    if (!focusables.length) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !top.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !top.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  });

  const syncCertTabState = (tabName) => {
    const certBtn = document.getElementById("certTabBtn");
    const badgeBtn = document.getElementById("badgeTabBtn");
    const titleEl = document.getElementById("certFullViewTitle");
    const segmented = certBtn ? certBtn.closest(".segmented-control") : null;
    const contentEl = document.getElementById("certFullContent");
    const isBadges = tabName === "badges";

    if (segmented) segmented.setAttribute("data-active-tab", isBadges ? "badges" : "certificates");
    if (certBtn && badgeBtn) {
      certBtn.classList.toggle("active", !isBadges);
      badgeBtn.classList.toggle("active", isBadges);
      certBtn.setAttribute("aria-selected", String(!isBadges));
      badgeBtn.setAttribute("aria-selected", String(isBadges));
      certBtn.setAttribute("tabindex", !isBadges ? "0" : "-1");
      badgeBtn.setAttribute("tabindex", isBadges ? "0" : "-1");
    }
    if (titleEl) titleEl.innerText = isBadges ? "Earned Badges" : "All Certifications";
    const subEl = document.querySelector("#certFullViewSubtitle .internship-alt");
    if (subEl) {
      subEl.innerText = isBadges
        ? "Verified digital badges issued by Google, IBM, HRCI, and leading institutions — tap any badge to verify its credential."
        : "A complete catalog of verified HR, people leadership, behavioral psychology, and AI-enabled workplace credentials.";
    }
    if (contentEl) contentEl.setAttribute("aria-labelledby", isBadges ? "badgeTabBtn" : "certTabBtn");
  };

  // Keyboard arrow navigation for Certificates / Badges tablist
  const certTabBtnEl = document.getElementById("certTabBtn");
  const badgeTabBtnEl = document.getElementById("badgeTabBtn");
  [certTabBtnEl, badgeTabBtnEl].forEach((tabEl) => {
    if (!tabEl) return;
    tabEl.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const targetTab = e.key === "Home"
        ? "certificates"
        : e.key === "End"
          ? "badges"
          : (tabEl.id === "certTabBtn" ? "badges" : "certificates");
      window.switchCertTab(targetTab);
      const nextBtn = targetTab === "badges" ? badgeTabBtnEl : certTabBtnEl;
      if (nextBtn) nextBtn.focus();
    });
  });

  const lockBodyScroll = () => {
    if (isScrollLocked) return;
    savedScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    document.body.style.position = "fixed";
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    isScrollLocked = true;
  };

  const unlockBodyScroll = () => {
    if (!isScrollLocked) return;
    const restoreY = savedScrollY;
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    isScrollLocked = false;
    window.scrollTo({ top: restoreY, behavior: "instant" });
  };

  window.openCertificationsFullView = (initialTab = "certificates", skipHistory = false) => {
    if (!certFullView) return;
    activeCertTab = initialTab === "badges" ? "badges" : "certificates";
    syncCertTabState(activeCertTab);
    if (!skipHistory) {
      const targetHash = activeCertTab === "badges" ? "#badges" : "#certifications";
      if (window.location.hash !== targetHash) {
        history.pushState({ overlay: activeCertTab }, "", targetHash);
      }
    }
    pushOverlay(certFullView, document.getElementById("certBackBtn"));
    certFullView.scrollTo({ top: 0, behavior: "instant" });
    if (activeCertTab === "badges") {
      requestAnimationFrame(() => startBadgeShuffleAnimation());
    } else {
      renderCertFullView();
    }
  };

  window.closeCertificationsFullView = (skipHistory = false) => {
    if (!certFullView) return;
    popOverlay(certFullView);
    if (typeof closeBadgeAnimation === "function") {
      closeBadgeAnimation();
    }
    if (!skipHistory && (window.location.hash === "#certifications" || window.location.hash === "#badges")) {
      history.pushState({}, "", window.location.pathname + window.location.search);
    }
  };

  let activeBadgeIssuer = "All";

  window.setBadgeIssuerFilter = (issuer) => {
    activeBadgeIssuer = issuer;
    renderBadgesFullView(true);
    if (certFullView) certFullView.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.switchCertTab = (tabName) => {
    activeCertTab = tabName === "badges" ? "badges" : "certificates";
    syncCertTabState(activeCertTab);
    const targetHash = activeCertTab === "badges" ? "#badges" : "#certifications";
    if (window.location.hash !== targetHash) {
      history.replaceState({ overlay: activeCertTab }, "", targetHash);
    }
    activeOpenBlock = null;
    if (certFullView) {
      certFullView.scrollTo({ top: 0, behavior: "instant" });
      certFullView.scrollLeft = 0;
    }

    if (activeCertTab === "certificates") {
      if (typeof closeBadgeAnimation === "function") {
        closeBadgeAnimation();
      }
      renderCertFullView();
    } else {
      if (typeof startBadgeShuffleAnimation === "function") {
        startBadgeShuffleAnimation();
      } else {
        renderCertFullView();
      }
    }
  };

  window.setCertFilter = (catId) => {
    activeCertFilter = activeCertFilter === catId ? null : catId;
    activeOpenBlock = null;
    renderCertFullView();
  };

  // Buttery accordion engine: only one block open at a time.
  // Opening a new block smoothly collapses the previously open one,
  // then expands the clicked block with a silky spring-like ease.
  const openAccordionBlock = (card) => {
    const content = card.querySelector(".accordion-content");
    if (!content) return;
    card.classList.add("open");
    content.style.maxHeight = "0px";
    content.style.opacity = "0";
    content.style.padding = "0";
    void content.offsetHeight;
    content.style.maxHeight = content.scrollHeight + "px";
    content.style.opacity = "1";
    content.style.padding = "0 1.25rem 1.25rem 1.25rem";
  };

  const closeAccordionBlock = (card) => {
    const content = card.querySelector(".accordion-content");
    if (!content) return;
    content.style.maxHeight = content.scrollHeight + "px";
    content.style.opacity = "1";
    content.style.padding = "0 1.25rem 1.25rem 1.25rem";
    void content.offsetHeight;
    content.style.maxHeight = "0px";
    content.style.opacity = "0";
    content.style.padding = "0";
    card.classList.remove("open");
  };

  const refreshAccordionChevrons = () => {
    document.querySelectorAll(".glass-card[data-accordion-block]").forEach(card => {
      const isOpen = card.classList.contains("open");
      const chevron = card.querySelector(".accordion-chevron");
      if (chevron) {
        chevron.innerHTML = isOpen ? icons.chevronUp : icons.chevronDown;
        chevron.setAttribute("aria-expanded", String(isOpen));
      }
      const row = card.querySelector(".cert-accordion-header");
      if (row) row.setAttribute("aria-expanded", String(isOpen));
    });
  };

  window.toggleAccordionBlock = (blockId) => {
    const card = document.querySelector(`.glass-card[data-accordion-block="${blockId}"]`);
    if (!card) return;

    if (card.classList.contains("open")) {
      closeAccordionBlock(card);
      activeOpenBlock = null;
    } else {
      const openCard = document.querySelector(".glass-card.open[data-accordion-block]");
      if (openCard && openCard !== card) closeAccordionBlock(openCard);
      openAccordionBlock(card);
      activeOpenBlock = blockId;
    }
    refreshAccordionChevrons();
  };

  const getProviderLogo = (heading, provider) => {
    const text = `${heading} ${provider || ''}`.toLowerCase();
    const style = `width: 38px; height: 38px; border-radius: 10px; background: #fff; border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.06); flex-shrink: 0;`;
    const fb = `onerror="this.onerror=null; this.src='https://nitishkashyapr.github.io/nitishkashyapr.com/' + this.getAttribute('src');"`;
    if (text.includes("microsoft")) {
      return `<div style="${style}"><svg width="20" height="20" viewBox="0 0 21 21"><rect x="1" y="1" width="9" height="9" fill="#f25022"/><rect x="11" y="1" width="9" height="9" fill="#7fba00"/><rect x="1" y="11" width="9" height="9" fill="#00a4ef"/><rect x="11" y="11" width="9" height="9" fill="#ffb900"/></svg></div>`;
    }
    if (text.includes("hrci")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/HRCI.png" alt="HRCI" style="width: 28px; height: 28px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("shrm")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/SHRM logo.jpg" alt="SHRM" style="width: 30px; height: 30px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("nasba")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/NASBA.jpg" alt="NASBA" style="width: 30px; height: 24px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("ibm")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/ibm.png" alt="IBM" style="width: 26px; height: 26px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("infosys")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/infosys.png" alt="Infosys" style="width: 26px; height: 26px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("google")) {
      return `<div style="${style}"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg></div>`;
    }
    if (text.includes("yale")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/Yale university.jpg" alt="Yale University" style="width: 30px; height: 30px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("wesleyan")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/Wesleyan university.png" alt="Wesleyan University" style="width: 26px; height: 26px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("pennsylvania") || text.includes("penn")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/University of Pennsylvania.png" alt="University of Pennsylvania" style="width: 26px; height: 26px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("anthropic")) {
      return `<div style="${style}"><img loading="lazy" decoding="async" src="assets/logos/anthropic logo.png" alt="Anthropic" style="width: 30px; height: 30px; object-fit: contain;" ${fb} /></div>`;
    }
    if (text.includes("linkedin")) {
      return `<div style="width: 38px; height: 38px; border-radius: 10px; background: #0A66C2; display: flex; align-items: center; justify-content: center; color: #fff; box-shadow: 0 2px 6px rgba(10,102,194,0.3); flex-shrink: 0;"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg></div>`;
    }
    return `<div style="width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, var(--p1), var(--p2)); display: flex; align-items: center; justify-content: center; font-weight: 800; color: #fff; flex-shrink: 0;">${(provider || heading).charAt(0).toUpperCase()}</div>`;
  };

  // Helper for generating mobile reference vector thumbnails for projects
  const getProjectMobileThumbSVG = (id) => {
    if (id === 'ta-starter-kit') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#0C0D1C"/>
        <circle cx="50" cy="50" r="35" fill="url(#hrBlueGlow)" opacity="0.3"/>
        <circle cx="50" cy="40" r="14" fill="#312E81" stroke="#818CF8" stroke-width="2"/>
        <path d="M26 76C26 64 36 58 50 58C64 58 74 64 74 76" stroke="#818CF8" stroke-width="2" stroke-linecap="round"/>
        <circle cx="28" cy="44" r="8" fill="#1E1B4B" stroke="#6366F1" stroke-width="1.5"/>
        <path d="M14 74C14 66 20 62 28 62" stroke="#6366F1" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="72" cy="44" r="8" fill="#1E1B4B" stroke="#6366F1" stroke-width="1.5"/>
        <path d="M86 74C86 66 80 62 72 62" stroke="#6366F1" stroke-width="1.5" stroke-linecap="round"/>
        <defs>
          <radialGradient id="hrBlueGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#6366F1"/>
            <stop offset="1" stop-color="#6366F1" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'onboarding-checklist') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#061814"/>
        <circle cx="50" cy="50" r="35" fill="url(#onboardGreenGlow)" opacity="0.3"/>
        <rect x="28" y="24" width="44" height="54" rx="6" fill="#064E3B" stroke="#34D399" stroke-width="2"/>
        <rect x="40" y="18" width="20" height="8" rx="2" fill="#10B981"/>
        <path d="M38 40L44 46L54 34" stroke="#A7F3D0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="58" y1="40" x2="64" y2="40" stroke="#6EE7B7" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M38 56L44 62L54 50" stroke="#A7F3D0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="58" y1="56" x2="64" y2="56" stroke="#6EE7B7" stroke-width="1.5" stroke-linecap="round"/>
        <defs>
          <radialGradient id="onboardGreenGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#10B981"/>
            <stop offset="1" stop-color="#10B981" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'people-metrics') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1A1208"/>
        <circle cx="50" cy="50" r="35" fill="url(#metricsOrangeGlow)" opacity="0.3"/>
        <line x1="25" y1="75" x2="75" y2="75" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>
        <rect x="30" y="52" width="9" height="23" rx="2" fill="#D97706" stroke="#FBBF24" stroke-width="1.5"/>
        <rect x="45" y="38" width="9" height="37" rx="2" fill="#D97706" stroke="#FBBF24" stroke-width="1.5"/>
        <rect x="60" y="26" width="9" height="49" rx="2" fill="#D97706" stroke="#FBBF24" stroke-width="1.5"/>
        <polyline points="34 46 49 32 65 20" stroke="#FCD34D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="65" cy="20" r="3" fill="#FFF"/>
        <defs>
          <radialGradient id="metricsOrangeGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#F59E0B"/>
            <stop offset="1" stop-color="#F59E0B" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'digicolibri') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#090D16"/>
        <circle cx="50" cy="50" r="35" fill="url(#blueGlow)" opacity="0.25"/>
        <path d="M50 25C36.19 25 25 36.19 25 50C25 63.81 36.19 75 50 75C63.81 75 75 63.81 75 50C75 36.19 63.81 25 50 25Z" stroke="#3B82F6" stroke-width="1.5" stroke-dasharray="3 3"/>
        <circle cx="50" cy="50" r="18" fill="#1E3A8A" stroke="#60A5FA" stroke-width="2"/>
        <circle cx="35" cy="40" r="4" fill="#60A5FA"/>
        <circle cx="65" cy="40" r="4" fill="#60A5FA"/>
        <circle cx="50" cy="65" r="4" fill="#60A5FA"/>
        <line x1="35" y1="40" x2="50" y2="50" stroke="#93C5FD" stroke-width="1.5"/>
        <line x1="65" y1="40" x2="50" y2="50" stroke="#93C5FD" stroke-width="1.5"/>
        <line x1="50" y1="65" x2="50" y2="50" stroke="#93C5FD" stroke-width="1.5"/>
        <defs>
          <radialGradient id="blueGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#3B82F6"/>
            <stop offset="1" stop-color="#3B82F6" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'seva-setu') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#061A14"/>
        <circle cx="50" cy="50" r="35" fill="url(#greenGlow)" opacity="0.3"/>
        <circle cx="50" cy="50" r="28" stroke="#10B981" stroke-width="1.5" stroke-dasharray="4 2"/>
        <path d="M50 25C50 25 32 40 32 55C32 64.94 40.06 73 50 73C59.94 73 68 64.94 68 55C68 40 50 25 50 25Z" fill="url(#leafGrad)" stroke="#34D399" stroke-width="2"/>
        <path d="M50 35V65M50 48L40 42M50 54L60 48" stroke="#A7F3D0" stroke-width="1.5" stroke-linecap="round"/>
        <defs>
          <linearGradient id="leafGrad" x1="50" y1="25" x2="50" y2="73" gradientUnits="userSpaceOnUse">
            <stop stop-color="#059669"/>
            <stop offset="1" stop-color="#047857"/>
          </linearGradient>
          <radialGradient id="greenGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#10B981"/>
            <stop offset="1" stop-color="#10B981" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'union-bank') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#140D24"/>
        <circle cx="50" cy="50" r="35" fill="url(#purpleGlow)" opacity="0.3"/>
        <line x1="30" y1="40" x2="50" y2="30" stroke="#C084FC" stroke-width="2"/>
        <line x1="50" y1="30" x2="70" y2="40" stroke="#C084FC" stroke-width="2"/>
        <line x1="70" y1="40" x2="70" y2="65" stroke="#C084FC" stroke-width="2"/>
        <line x1="70" y1="65" x2="50" y2="75" stroke="#C084FC" stroke-width="2"/>
        <line x1="50" y1="75" x2="30" y2="65" stroke="#C084FC" stroke-width="2"/>
        <line x1="30" y1="65" x2="30" y2="40" stroke="#C084FC" stroke-width="2"/>
        <circle cx="30" cy="40" r="5" fill="#A855F7"/>
        <circle cx="50" cy="30" r="5" fill="#A855F7"/>
        <circle cx="70" cy="40" r="5" fill="#A855F7"/>
        <circle cx="70" cy="65" r="5" fill="#A855F7"/>
        <circle cx="50" cy="75" r="5" fill="#A855F7"/>
        <circle cx="30" cy="65" r="5" fill="#A855F7"/>
        <circle cx="50" cy="52" r="7" fill="#C084FC" stroke="#FFFFFF" stroke-width="1.5"/>
        <defs>
          <radialGradient id="purpleGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#A855F7"/>
            <stop offset="1" stop-color="#A855F7" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'ai-project-memory') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#090D16"/>
        <circle cx="50" cy="50" r="35" fill="url(#aiMemBlueGlow)" opacity="0.3"/>
        <rect x="22" y="24" width="56" height="52" rx="7" fill="#131B2E" stroke="#3B82F6" stroke-width="2"/>
        <rect x="28" y="32" width="20" height="4" rx="2" fill="#60A5FA"/>
        <rect x="28" y="40" width="44" height="3" rx="1.5" fill="#38BDF8" opacity="0.8"/>
        <rect x="28" y="46" width="36" height="3" rx="1.5" fill="#34D399" opacity="0.8"/>
        <rect x="28" y="52" width="40" height="3" rx="1.5" fill="#F472B6" opacity="0.8"/>
        <circle cx="64" cy="62" r="10" fill="#064E3B" stroke="#34D399" stroke-width="1.5"/>
        <path d="M60 62L63 65L68 59" stroke="#6EE7B7" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <defs>
          <radialGradient id="aiMemBlueGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#3B82F6"/>
            <stop offset="1" stop-color="#3B82F6" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else if (id === 'peoplecore-hris') {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#041E1C"/>
        <circle cx="50" cy="50" r="35" fill="url(#hrisTealGlow)" opacity="0.35"/>
        <rect x="24" y="24" width="52" height="52" rx="10" fill="#064E3B" stroke="#14B8A6" stroke-width="2"/>
        <rect x="32" y="32" width="16" height="14" rx="3" fill="#0D9488" stroke="#5EEAD4" stroke-width="1.2"/>
        <circle cx="40" cy="38" r="3" fill="#FFF"/>
        <path d="M35 44C35 41.5 37 41 40 41C43 41 45 41.5 45 44" stroke="#FFF" stroke-width="1.2" stroke-linecap="round"/>
        <rect x="52" y="32" width="16" height="14" rx="3" fill="#0D9488" stroke="#5EEAD4" stroke-width="1.2"/>
        <path d="M56 39L59 42L65 36" stroke="#FFF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="32" y="52" width="36" height="16" rx="4" fill="#0F766E" stroke="#2DD4BF" stroke-width="1.2"/>
        <line x1="38" y1="58" x2="52" y2="58" stroke="#A7F3D0" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="38" y1="62" x2="62" y2="62" stroke="#6EE7B7" stroke-width="1.2" stroke-linecap="round"/>
        <defs>
          <radialGradient id="hrisTealGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(50 50) rotate(90) scale(35)">
            <stop stop-color="#14B8A6"/>
            <stop offset="1" stop-color="#14B8A6" stop-opacity="0"/>
          </radialGradient>
        </defs>
      </svg>`;
    } else {
      return `<svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#1A120B"/>
        <path d="M0 100L25 60L50 85L80 40L100 100H0Z" fill="url(#mountGrad)"/>
        <circle cx="75" cy="22" r="10" fill="#FBBF24" opacity="0.9"/>
        <circle cx="20" cy="25" r="1.5" fill="#FFFFFF"/>
        <circle cx="45" cy="18" r="1" fill="#FFFFFF"/>
        <circle cx="85" cy="15" r="1" fill="#FFFFFF"/>
        <defs>
          <linearGradient id="mountGrad" x1="50" y1="40" x2="50" y2="100" gradientUnits="userSpaceOnUse">
            <stop stop-color="#78350F"/>
            <stop offset="1" stop-color="#291003"/>
          </linearGradient>
        </defs>
      </svg>`;
    }
  };

  // ==========================================================================
  // EASTER EGG BADGE SHUFFLING & CARDISTRY ANIMATION SYSTEM
  // 5 Distinct Cardistry / Magic Flourish Choreographies:
  // 1. "The Magician's Card Spring" (High-Arc Fountain)
  // 2. "The Giant Faro Fan" (Circular Radial Spread & Clockwise Peel)
  // 3. "The 3D Riffle & Cascade Waterfall" (Dual Packet Interlace)
  // 4. "The Orbital Deck Burst" (Cosmic 360° Scatter & 3D Flip)
  // 5. "The Casino Rapid Deal" (High-Speed Snap Deal)
  // ==========================================================================

  let badgeAnimationPhase = 'IDLE'; // 'IDLE' | 'SHUFFLING' | 'DEALING' | 'RESOLVED'
  let currentShuffleTimeline = null;
  let lastShuffleVariant = 0;

  const SHUFFLE_STYLES = [
    { id: 1, name: "360° Sunburst Wheel", short: "Sunburst", subtitle: "360° Card Rounding Pinwheel & Spin" },
    { id: 2, name: "Riffle Waterfall",    short: "Riffle",   subtitle: "Dual Packet Interlace & Waterfall Cascade" },
    { id: 3, name: "Overhand Mix",        short: "Overhand", subtitle: "Running Hand-to-Hand Packet Mix" },
    { id: 4, name: "Card Spring",         short: "Spring",   subtitle: "Parabolic High-Arc Aerial Stream" },
    { id: 5, name: "180° Pressure Fan",   short: "Fan",      subtitle: "Radial Peacock Spread & Snap-Close" },
    { id: 6, name: "Casino Table Wash",   short: "Wash",     subtitle: "Felt Scramble & Two-Handed Gather" },
    { id: 7, name: "Helix Ribbon",        short: "Helix",    subtitle: "3D Double-Helix Wave & Deck Lock" },
    { id: 8, name: "Origami Starburst",   short: "Starburst", subtitle: "Counter-Rotating Compass Mandala" }
  ];

  const getShuffleVariant = (seed) => {
    let chosen;
    if (typeof seed === "number" && seed >= 1 && seed <= SHUFFLE_STYLES.length) {
      chosen = seed;
    } else {
      const candidates = SHUFFLE_STYLES.map(s => s.id).filter(v => v !== lastShuffleVariant);
      chosen = candidates[Math.floor(Math.random() * candidates.length)] || 1;
    }
    lastShuffleVariant = chosen;
    return chosen;
  };

  const buildSingleBadgeCardHTML = (badge, index, isMobile = false) => {
    if (isMobile) {
      return `
        <article class="mobile-ref-card mobile-app-card" data-badge-index="${index}">
          <div class="mobile-app-card-head">
            <div class="mobile-ref-card-thumb mobile-ref-card-thumb-badge mobile-app-thumb-badge">
              <img loading="lazy" decoding="async" src="${badge.badgeImg}" alt="${badge.title}" onerror="this.onerror=null; this.src='https://nitishkashyapr.github.io/nitishkashyapr.com/' + this.getAttribute('src');" />
            </div>
            <div class="mobile-app-head-meta">
              <div class="mobile-ref-cat-badge mobile-ref-cat-verified">VERIFIED BADGE</div>
              <h3 class="mobile-app-card-title">${badge.title}</h3>
              <div class="mobile-app-issuer">${badge.issuer} · ${badge.platform.replace(' Verified Badge', '')}</div>
            </div>
          </div>
          <p class="mobile-app-card-desc">${badge.description}</p>
          ${(badge.skills && badge.skills.length) ? `
            <div class="mobile-app-skills">
              ${badge.skills.map(s => `<span class="mobile-ref-skill-tag">${s}</span>`).join('')}
            </div>
          ` : ''}
          <div class="mobile-app-actions">
            <a href="${badge.badgeUrl}" target="_blank" rel="noopener" class="btn-primary mobile-app-btn-full">
              Verify Badge ${icons.external}
            </a>
          </div>
        </article>
      `;
    }

    let imgScale = "scale(1.48)";
    if (badge.title.toLowerCase().includes("people management") || badge.title.toLowerCase().includes("project management") || badge.title.toLowerCase().includes("prompting")) {
      imgScale = "scale(1.58)";
    }

    return `
      <div class="glass-card badge-card" data-badge-index="${index}" style="padding: 2.25rem 1.6rem 2rem 1.6rem; border-radius: 140px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; border: 1.5px solid var(--border-strong); background: var(--card); overflow: hidden;">
        <div>
          <div class="badge-img-frame" style="width: 175px; height: 175px; border-radius: 50%; margin: 0 auto 1.35rem auto; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08); position: relative; overflow: hidden;">
            <img loading="lazy" decoding="async" src="${badge.badgeImg}" alt="${badge.title}" style="max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; transform: ${imgScale}; filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.12));" onerror="this.onerror=null; this.src='https://nitishkashyapr.github.io/nitishkashyapr.com/' + this.getAttribute('src');" />
          </div>
          <h3 style="font-family: var(--font-heading); font-size: 1.08rem; font-weight: 800; color: var(--foreground); line-height: 1.3; margin-bottom: 0.35rem;">
            ${badge.title}
          </h3>
          <div style="font-size: 0.8rem; font-weight: 600; color: var(--p1); margin-bottom: 0.75rem;">
            ${badge.issuer} • ${badge.platform}
          </div>
          <div style="margin-bottom: 0.85rem;">
            <span style="font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; padding: 0.32rem 0.75rem; border-radius: 9999px; background: rgba(16, 185, 129, 0.15); color: var(--g1); border: 1px solid rgba(16, 185, 129, 0.3); display: inline-flex; align-items: center; gap: 0.35rem;">
              <span style="width: 6px; height: 6px; border-radius: 50%; background: var(--g1); box-shadow: 0 0 8px var(--g1);"></span> Verified Badge
            </span>
          </div>
          <p style="font-size: 0.82rem; color: var(--ink-2); line-height: 1.6; margin-bottom: 1.15rem; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis;">
            ${badge.description}
          </p>
          <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; margin-bottom: 1.35rem;">
            ${(badge.skills || []).map(s => `<span style="font-size: 0.68rem; font-weight: 600; padding: 0.25rem 0.6rem; border-radius: 9999px; background: var(--surface-1); color: var(--ink-1); border: 1px solid var(--border);">${s}</span>`).join('')}
          </div>
        </div>
        <a href="${badge.badgeUrl}" target="_blank" rel="noopener" class="btn-primary" style="width: fit-content; min-width: 150px; max-width: 82%; margin: 0 auto 0.4rem auto; justify-content: center; font-size: 0.78rem; padding: 0.55rem 1.15rem; font-weight: 700; border-radius: 9999px;">
          Verify Badge ${icons.external}
        </a>
      </div>
    `;
  };

  const buildCardistryStageCardHTML = (badge, index) => {
    const isLightBg = badge.badgeImg && badge.badgeImg.toLowerCase().includes("google");
    const safeTitle = badge.title || "";
    const safeIssuer = badge.issuer || "";
    return `
      <div class="cardistry-face" data-cardistry-card="${index}">
        <div class="cardistry-face-top">
          <span class="cardistry-issuer-pill">${safeIssuer}</span>
          <span class="cardistry-verified-dot" aria-hidden="true"></span>
        </div>
        <div class="cardistry-thumb ${isLightBg ? 'is-google' : ''}">
          <img src="${badge.badgeImg}" alt="" decoding="async" loading="eager" />
        </div>
        <div class="cardistry-face-meta">
          <div class="cardistry-face-title">${safeTitle}</div>
          <div class="cardistry-face-sub">Verified Credential</div>
        </div>
      </div>
    `;
  };

  const buildBadgesGridHTML = () => {
    const issuers = ["All", ...Array.from(new Set(badgesData.map(b => b.issuer)))];
    const filteredBadges = activeBadgeIssuer === "All"
      ? badgesData
      : badgesData.filter(b => b.issuer === activeBadgeIssuer);

    const filterRowHtml = `
      <div class="badge-toolbar-row">
        <div class="mobile-ref-filter-row mobile-issuer-filters" role="group" aria-label="Filter badges by issuer">
          ${issuers.map(issuer => {
            const count = issuer === "All" ? badgesData.length : badgesData.filter(b => b.issuer === issuer).length;
            const isActive = activeBadgeIssuer === issuer;
            return `<button type="button" onclick="setBadgeIssuerFilter('${issuer}')" aria-pressed="${isActive}" class="mobile-ref-filter-btn ${isActive ? 'active' : ''}">${issuer} <span class="filter-count-pill">${count}</span></button>`;
          }).join('')}
        </div>
      </div>
    `;

    if (window.innerWidth <= 768) {
      let mobileHtml = `
        <div class="badge-header-intro mobile-badge-intro is-revealed">
          ${filterRowHtml}
        </div>
        <div class="mobile-ref-cards-container">
      `;
      filteredBadges.forEach((badge, index) => {
        mobileHtml += buildSingleBadgeCardHTML(badge, index, true);
      });
      mobileHtml += `</div>`;
      return mobileHtml;
    }

    let badgesHtml = `
      <div class="badge-header-intro is-revealed" style="margin-bottom: 2rem; text-align: center;">
        ${filterRowHtml}
      </div>
      <div class="badges-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(285px, 1fr)); gap: 1.75rem;">
    `;
    filteredBadges.forEach((badge, index) => {
      badgesHtml += buildSingleBadgeCardHTML(badge, index, false);
    });
    badgesHtml += `</div>`;
    return badgesHtml;
  };

  const finishBadgeAnimation = () => {
    badgeAnimationPhase = 'RESOLVED';
    if (currentShuffleTimeline) {
      currentShuffleTimeline.kill();
      currentShuffleTimeline = null;
    }

    const stage = document.getElementById("badgeShuffleStage");
    if (stage) stage.remove();

    const shuffleLabel = document.getElementById("badgeShuffleLabel");
    if (shuffleLabel) shuffleLabel.remove();

    const skipBtn = document.getElementById("badgeSkipBtn");
    if (skipBtn) skipBtn.remove();

    const gridContainer = document.getElementById("badgeGridContainer");
    if (gridContainer) {
      gridContainer.classList.remove("is-hidden");
      gridContainer.classList.add("is-visible");

      const introHeader = gridContainer.querySelector(".badge-header-intro");
      if (introHeader) {
        introHeader.classList.add("is-revealed");
        introHeader.style.opacity = "";
        introHeader.style.transform = "";
      }

      const targetCards = gridContainer.querySelectorAll(".badge-card, .mobile-ref-card");
      targetCards.forEach(tc => {
        tc.style.opacity = "";
        tc.style.visibility = "";
        tc.style.transform = "";
        tc.style.willChange = "";
      });
    }
  };

  window.skipBadgeAnimation = () => {
    if (badgeAnimationPhase === 'RESOLVED') return;
    if (currentShuffleTimeline) {
      currentShuffleTimeline.kill();
      currentShuffleTimeline = null;
    }
    finishBadgeAnimation();
  };

  window.playBadgeStyle = (styleId) => {
    if (typeof startBadgeShuffleAnimation === "function") {
      startBadgeShuffleAnimation(styleId, true);
    }
  };

  window.replayBadgeShuffle = () => {
    if (typeof startBadgeShuffleAnimation === "function") {
      startBadgeShuffleAnimation(null, true);
    }
  };

  const closeBadgeAnimation = () => {
    if (currentShuffleTimeline) {
      currentShuffleTimeline.kill();
      currentShuffleTimeline = null;
    }
    const stage = document.getElementById("badgeShuffleStage");
    if (stage) stage.remove();
    const shuffleLabel = document.getElementById("badgeShuffleLabel");
    if (shuffleLabel) shuffleLabel.remove();
    const skipBtn = document.getElementById("badgeSkipBtn");
    if (skipBtn) skipBtn.remove();
    badgeAnimationPhase = 'IDLE';
  };

  const dealCardsToGrid = () => {
    badgeAnimationPhase = 'DEALING';
    const stage = document.getElementById("badgeShuffleStage");
    const gridContainer = document.getElementById("badgeGridContainer");
    if (!gridContainer || typeof gsap === "undefined") {
      finishBadgeAnimation();
      return;
    }

    const targetCards = Array.from(gridContainer.querySelectorAll(".badge-card, .mobile-ref-card"));
    if (!targetCards.length) {
      finishBadgeAnimation();
      return;
    }

    const isMobile = window.innerWidth <= 768;

    // Initially hide target cards so they pour in one by one
    targetCards.forEach(tc => {
      tc.style.opacity = "0";
      tc.style.visibility = "hidden";
      tc.style.transform = `translateY(${isMobile ? "-32px" : "-42px"}) scale(0.93)`;
    });

    // Make grid container visible
    gridContainer.classList.remove("is-hidden");
    gridContainer.classList.add("is-visible");

    // Fade out and remove the shuffle stage smoothly
    if (stage) {
      gsap.to(stage, {
        opacity: 0,
        duration: 0.28,
        ease: "power2.inOut",
        onComplete: () => {
          if (stage) stage.remove();
        }
      });
    }

    const dealTimeline = gsap.timeline({
      onComplete: () => {
        finishBadgeAnimation();
      }
    });
    currentShuffleTimeline = dealTimeline;

    // Reveal the header text smoothly as cards begin pouring into the grid
    const introHeader = gridContainer.querySelector(".badge-header-intro");
    if (introHeader) {
      dealTimeline.fromTo(introHeader, {
        opacity: 0,
        y: -14
      }, {
        opacity: 1,
        y: 0,
        duration: 0.5,
        ease: "power2.out",
        onStart: () => {
          introHeader.classList.add("is-revealed");
        }
      }, 0.15);
    }

    // Deal cards ONE BY ONE ("someone poured the card one by one like this")
    // Especially first 3 cards are distinctly dealt one by one
    targetCards.forEach((targetCard, i) => {
      let delay;
      if (i === 0) {
        delay = 0.04;
      } else if (i === 1) {
        delay = 0.18;
      } else if (i === 2) {
        delay = 0.32;
      } else if (i === 3) {
        delay = 0.45;
      } else if (i === 4) {
        delay = 0.56;
      } else {
        delay = 0.56 + Math.min(i - 4, 14) * 0.036;
      }

      const slightTilt = isMobile
        ? (i % 2 === 0 ? -1.4 : 1.4)
        : (i % 3 === 0 ? -1.8 : (i % 3 === 1 ? 0 : 1.8));

      dealTimeline.fromTo(targetCard, {
        opacity: 0,
        y: isMobile ? -24 : -32,
        scale: 0.94,
        rotate: slightTilt,
        force3D: true
      }, {
        opacity: 1,
        y: 0,
        scale: 1,
        rotate: 0,
        duration: 0.38,
        ease: "power2.out",
        force3D: true,
        clearProps: "transform,willChange",
        onStart: () => {
          targetCard.style.visibility = "visible";
        },
        onComplete: () => {
          targetCard.classList.add("card-arrival-gleam");
        }
      }, delay);
    });
  };

  // --- STYLE 1: The 360° Sunburst Wheel (Card Rounding Pinwheel & Spin) ---
  // Inspired by the professional 360° circular card fan & wheel rotation trick
  const playStyle360Wheel = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;

    const baseScale = isMobile ? 0.54 : 0.68;
    const pivotOrigin = isMobile ? "50% 80%" : "50% 82%";

    // Initial stacked deck centered cleanly with physical layering
    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.4,
      z: (i) => i * 2,
      rotate: 0,
      rotateX: 0,
      rotateY: 0,
      scale: baseScale,
      transformOrigin: pivotOrigin,
      opacity: 1
    });

    const arena = document.getElementById("badgeDeckArena");
    if (arena) {
      gsap.set(arena, {
        transformOrigin: pivotOrigin,
        rotate: 0
      });
    }

    // BEAT 1: Pivot compression & tension build-up
    tl.to(stageCards, {
      scale: baseScale * 0.96,
      duration: 0.24,
      ease: "power2.in"
    });

    // BEAT 2: 360° Circular Card Rounding Spread (Clockwise Sunburst Wheel)
    const angleStep = 360 / total;
    stageCards.forEach((card, i) => {
      const targetAngle = i * angleStep;
      tl.to(card, {
        rotate: targetAngle,
        z: i * 3,
        scale: baseScale,
        duration: 0.78,
        ease: "power3.out"
      }, 0.24 + (i * 0.032));
    });

    // BEAT 3: 360° Wheel Rotation (Smooth, Buttery, Hypnotic Spin)
    const spinStart = 0.24 + (total * 0.028) + 0.32;
    if (arena) {
      tl.to(arena, {
        rotate: 360,
        duration: 1.25,
        ease: "power2.inOut",
        force3D: true
      }, spinStart);
    } else {
      stageCards.forEach((card) => {
        tl.to(card, {
          rotate: "+=360",
          duration: 1.25,
          ease: "power2.inOut",
          force3D: true
        }, spinStart);
      });
    }

    // Subtle breathing pulse during the spin
    tl.to(stageCards, {
      scale: baseScale * 1.04,
      duration: 0.62,
      ease: "sine.inOut"
    }, spinStart);
    tl.to(stageCards, {
      scale: baseScale,
      duration: 0.62,
      ease: "sine.inOut"
    }, spinStart + 0.62);

    // BEAT 4: "Arrange Back" - Clockwise Aperture Collapse / Close
    const collapseStart = spinStart + 1.28;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        rotate: 0,
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        scale: 1, // smoothly returns to 1.0 for the deal
        duration: 0.46,
        ease: "power3.inOut"
      }, collapseStart + (i * 0.02));
    });

    if (arena) {
      tl.set(arena, { rotate: 0, transformOrigin: "50% 50%" }, collapseStart + (total * 0.02) + 0.48);
    }

    // BEAT 5: Crisp Table Tap & Settle
    const tapTime = collapseStart + (total * 0.02) + 0.5;
    tl.to(stageCards, {
      y: "+=12",
      duration: 0.09,
      ease: "power1.in"
    }, tapTime);
    tl.to(stageCards, {
      y: (i) => (total - 1 - i) * -0.5,
      duration: 0.12,
      ease: "bounce.out"
    }, tapTime + 0.09);

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 2: The Classic Real-Life Riffle Shuffle & Waterfall Cascade ---
  const playStyle1RiffleWaterfall = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const half = Math.ceil(total / 2);
    const isMobile = window.innerWidth <= 768;

    // Initial stacked deck with physical edge layering
    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.5,
      z: (i) => i * 2,
      rotate: 0,
      rotateX: 0,
      rotateY: 0,
      scale: 1,
      opacity: 1
    });

    const splitDist = isMobile ? 85 : 155;

    // STEP 1: Clean deck cut into two packets (Left & Right)
    stageCards.forEach((card, i) => {
      const isLeft = i < half;
      const targetX = isLeft ? -splitDist : splitDist;
      const rotZ = isLeft ? -7 : 7;
      const rotY = isLeft ? 18 : -18;
      const packetIdx = isLeft ? i : (i - half);

      tl.to(card, {
        x: targetX,
        y: isMobile ? -10 : -16,
        z: packetIdx * 3,
        rotate: rotZ,
        rotateY: rotY,
        scale: 0.98,
        duration: 0.44,
        ease: "power2.out"
      }, packetIdx * 0.025);
    });

    // STEP 2: Alternating Riffle Zipper Interlace (Card-by-Card Thumb Peel)
    const riffleStart = 0.48;
    for (let k = 0; k < half; k++) {
      const leftIdx = k;
      const leftCard = stageCards[leftIdx];
      const leftDelay = riffleStart + (k * 0.075);

      if (leftCard) {
        tl.to(leftCard, {
          x: isMobile ? -6 : -10,
          y: -8,
          z: (k * 2) * 3,
          rotate: -1.2,
          rotateY: 4,
          scale: 1,
          duration: 0.22,
          ease: "power3.out"
        }, leftDelay);
      }

      const rightIdx = k + half;
      const rightCard = stageCards[rightIdx];
      const rightDelay = leftDelay + 0.038;

      if (rightCard) {
        tl.to(rightCard, {
          x: isMobile ? 6 : 10,
          y: -8,
          z: (k * 2 + 1) * 3,
          rotate: 1.2,
          rotateY: -4,
          scale: 1,
          duration: 0.22,
          ease: "power3.out"
        }, rightDelay);
      }
    }

    // STEP 3: High-Tension Pressure Bridge Arch
    const bridgeStart = riffleStart + (half * 0.075) + 0.16;
    stageCards.forEach((card, i) => {
      const centerFactor = 1 - Math.abs(i - (total - 1) / 2) / ((total - 1) / 2);
      const archY = isMobile ? (-18 - (centerFactor * 24)) : (-24 - (centerFactor * 38));

      tl.to(card, {
        x: 0,
        y: archY,
        z: 35 + (i * 2),
        rotate: 0,
        rotateX: 18,
        rotateY: 0,
        scaleX: 0.95,
        duration: 0.36,
        ease: "power2.out"
      }, bridgeStart + (i * 0.01));
    });

    // STEP 4: The Waterfall Release & Cascade
    const waterfallStart = bridgeStart + 0.4;
    stageCards.forEach((card, i) => {
      const dropDelay = waterfallStart + (i * 0.042);
      tl.to(card, {
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotateX: 0,
        scaleX: 1,
        scale: 1,
        duration: 0.22,
        ease: "power2.in"
      }, dropDelay);

      tl.to(card, {
        y: (total - 1 - i) * -0.5,
        scale: 1,
        duration: 0.12,
        ease: "bounce.out"
      }, dropDelay + 0.22);
    });

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 2: The Overhand Shuffle & Running Card Mix ---
  const playStyle2OverhandMix = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;

    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.5,
      z: (i) => i * 2,
      rotate: 0,
      scale: 1,
      opacity: 1
    });

    const handOffsetLeft = isMobile ? -60 : -105;
    const handOffsetRight = isMobile ? 60 : 105;

    // BEAT 1: Hold in Launch Hand
    tl.to(stageCards, {
      x: handOffsetLeft,
      y: isMobile ? -10 : -16,
      rotate: -10,
      duration: 0.32,
      ease: "power2.out"
    });

    // BEAT 2: Chop 1 (First packet of cards) drops across to receiving hand
    const chop1 = stageCards.slice(0, Math.floor(total * 0.33));
    chop1.forEach((card, i) => {
      tl.to(card, {
        x: handOffsetRight,
        y: isMobile ? 8 : 14,
        z: 30 + (i * 3),
        rotate: 6,
        duration: 0.3,
        ease: "power2.inOut"
      }, 0.34 + (i * 0.02));
    });

    // BEAT 3: Chop 2 (Middle packet) chops across in front
    const chop2StartIdx = Math.floor(total * 0.33);
    const chop2EndIdx = Math.floor(total * 0.66);
    const chop2 = stageCards.slice(chop2StartIdx, chop2EndIdx);
    chop2.forEach((card, i) => {
      tl.to(card, {
        x: handOffsetRight,
        y: isMobile ? -5 : -8,
        z: 50 + (i * 3),
        rotate: -3,
        duration: 0.3,
        ease: "power2.inOut"
      }, 0.68 + (i * 0.02));
    });

    // BEAT 4: Rapid Running Slip-Cuts for remaining cards
    const chop3 = stageCards.slice(chop2EndIdx);
    chop3.forEach((card, i) => {
      const isEven = i % 2 === 0;
      tl.to(card, {
        x: handOffsetRight,
        y: isMobile ? (isEven ? 4 : -4) : (isEven ? 8 : -8),
        z: 70 + (i * 3),
        rotate: isEven ? 4 : -4,
        duration: 0.26,
        ease: "power2.out"
      }, 1.02 + (i * 0.055));
    });

    // BEAT 5: Square Up at Center
    const squareTime = 1.02 + (chop3.length * 0.055) + 0.3;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotate: 0,
        duration: 0.34,
        ease: "power3.inOut"
      }, squareTime + (i * 0.01));
    });

    // Double Tap against felt table (dealer's signature square-up move)
    const tap1Time = squareTime + 0.38;
    tl.to(stageCards, {
      y: "+=12",
      duration: 0.09,
      ease: "power1.in"
    }, tap1Time);
    tl.to(stageCards, {
      y: "-=12",
      duration: 0.09,
      ease: "power1.out"
    }, tap1Time + 0.09);

    const tap2Time = tap1Time + 0.2;
    tl.to(stageCards, {
      y: "+=8",
      duration: 0.08,
      ease: "power1.in"
    }, tap2Time);
    tl.to(stageCards, {
      y: "-=8",
      duration: 0.1,
      ease: "bounce.out"
    }, tap2Time + 0.08);

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 3: The Magician's High-Arc Card Spring ---
  const playStyle3CardSpring = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;

    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.5,
      z: (i) => i * 2,
      rotate: 0,
      scale: 1,
      opacity: 1
    });

    // BEAT 1: Squeeze & Bow tension in launch hand
    tl.to(stageCards, {
      y: isMobile ? 30 : 50,
      scaleY: 0.93,
      scaleX: 1.03,
      rotate: -3,
      duration: 0.28,
      ease: "power2.in"
    });

    // BEAT 2: Rapid Parabolic Spring Stream
    const apexHeight = isMobile ? -64 : -145;
    stageCards.forEach((card, i) => {
      const launchDelay = 0.28 + (i * (isMobile ? 0.05 : 0.042));
      const bankAngle = (i % 2 === 0 ? 1 : -1) * (5 + (i % 3) * 2);
      const apexLateral = (i % 2 === 0 ? 1 : -1) * (isMobile ? 10 : 20);

      // Launch to apex
      tl.to(card, {
        x: apexLateral,
        y: apexHeight - (Math.sin((i / total) * Math.PI) * (isMobile ? 12 : 24)),
        z: 80 + (i * 4),
        rotate: bankAngle,
        scaleX: 1,
        scaleY: 1,
        scale: 1.03,
        duration: 0.36,
        ease: "power2.out"
      }, launchDelay);

      // Descend into receiving hand
      tl.to(card, {
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotate: 0,
        scale: 1,
        duration: 0.32,
        ease: "power2.in"
      }, launchDelay + 0.32);
    });

    // BEAT 3: Elastic Settle & Square Up
    const springEndTime = 0.28 + (total * (isMobile ? 0.05 : 0.042)) + 0.65;
    tl.to(stageCards, {
      y: "+=12",
      scale: 0.97,
      duration: 0.12,
      ease: "power1.in"
    }, springEndTime);

    tl.to(stageCards, {
      y: (i) => (total - 1 - i) * -0.5,
      scale: 1,
      duration: 0.22,
      ease: "elastic.out(1.2, 0.4)"
    }, springEndTime + 0.12);

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 4: The 180° Pressure Fan & Magician's Snap-Close ---
  const playStyle4PressureFan = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;

    gsap.set(stageCards, {
      x: 0,
      y: 10,
      z: (i) => i * 2,
      rotate: 0,
      scale: 1,
      transformOrigin: "50% 120%",
      opacity: 1
    });

    // BEAT 1: Pivot Bevel
    tl.to(stageCards, {
      y: 16,
      duration: 0.2,
      ease: "power1.out"
    });

    // BEAT 2: 180° Radial Peacock Fan Spread
    const totalAngle = isMobile ? 52 : 128;
    const xSpread = isMobile ? 10 : 32;
    const yArch = isMobile ? 8 : 18;

    stageCards.forEach((card, i) => {
      const norm = (i - (total - 1) / 2) / ((total - 1) / 2);
      const angle = norm * (totalAngle / 2);
      const targetX = norm * ((total - 1) / 2) * xSpread;
      const targetY = -Math.cos(norm * (Math.PI / 2.5)) * yArch;

      tl.to(card, {
        rotate: angle,
        x: targetX,
        y: targetY,
        z: i * 3,
        scale: 0.98,
        duration: 0.62,
        ease: "power3.out"
      }, 0.2 + (i * 0.032));
    });

    // BEAT 3: Ripple Wave of Light / Shimmer across the fan
    const waveStart = 0.2 + (total * 0.032) + 0.52;
    stageCards.forEach((card, i) => {
      const waveDelay = waveStart + (i * 0.032);
      tl.to(card, {
        y: "-=16",
        z: "+=24",
        scale: 1.02,
        duration: 0.16,
        ease: "power1.out"
      }, waveDelay);
      tl.to(card, {
        y: "+=16",
        z: "-=24",
        scale: 0.98,
        duration: 0.16,
        ease: "power1.in"
      }, waveDelay + 0.16);
    });

    // BEAT 4: Snappy One-Handed Fan Collapse (Snap-Close)
    const snapStart = waveStart + (total * 0.032) + 0.38;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        rotate: 0,
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        scale: 1,
        duration: 0.36,
        ease: "power3.inOut"
      }, snapStart + (i * 0.014));
    });

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 5: The Professional Casino Felt Table Wash & Gather ---
  const playStyle5TableWash = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;

    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.5,
      z: (i) => i * 2,
      rotate: 0,
      scale: 1,
      opacity: 1
    });

    const rx = isMobile ? 80 : 160;
    const ry = isMobile ? 50 : 95;

    // BEAT 1: Cut & Spread to 4 quadrants
    stageCards.forEach((card, i) => {
      const quadrant = i % 4;
      let targetX = 0, targetY = 0, rot = 0;
      if (quadrant === 0) {
        targetX = -rx * 0.85; targetY = -ry * 0.8; rot = -14;
      } else if (quadrant === 1) {
        targetX = rx * 0.85; targetY = -ry * 0.75; rot = 12;
      } else if (quadrant === 2) {
        targetX = -rx * 0.75; targetY = ry * 0.75; rot = 9;
      } else {
        targetX = rx * 0.8; targetY = ry * 0.85; rot = -11;
      }

      tl.to(card, {
        x: targetX,
        y: targetY,
        z: i * 2,
        rotate: rot,
        scale: 0.96,
        duration: 0.42,
        ease: "power2.out"
      }, i * 0.028);
    });

    // BEAT 2: Mixing Vortex Swirl across table felt
    const swirlStart = 0.45;
    stageCards.forEach((card, i) => {
      const angle = (i / total) * 2 * Math.PI;
      const swirlX = Math.cos(angle + 1.2) * rx;
      const swirlY = Math.sin(angle + 1.2) * ry;
      const swirlRot = Math.sin(angle) * 16;

      tl.to(card, {
        x: swirlX,
        y: swirlY,
        rotate: swirlRot,
        duration: 0.72,
        ease: "sine.inOut"
      }, swirlStart + (i * 0.024));
    });

    // BEAT 3: Two-Handed Sweep & Gather back to center
    const gatherStart = swirlStart + 0.8;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotate: 0,
        scale: 1,
        duration: 0.4,
        ease: "power3.inOut"
      }, gatherStart + (i * 0.016));
    });

    // Final dealer tap
    const tapTime = gatherStart + (total * 0.016) + 0.42;
    tl.to(stageCards, {
      y: "+=12",
      duration: 0.09,
      ease: "power1.in"
    }, tapTime);
    tl.to(stageCards, {
      y: (i) => (total - 1 - i) * -0.5,
      duration: 0.12,
      ease: "bounce.out"
    }, tapTime + 0.09);

    tl.to({}, { duration: 0.22 });
  };

  // --- STYLE 7: 3D Double-Helix Ribbon Wave & Lock ---
  const playStyle6HelixRibbon = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;
    const ampX = isMobile ? 74 : 210;
    const ampY = isMobile ? 28 : 44;

    gsap.set(stageCards, {
      x: 0,
      y: (i) => -i * 0.5,
      z: (i) => i * 2,
      rotate: 0,
      rotateY: 0,
      scale: isMobile ? 0.8 : 0.88,
      opacity: 1,
      force3D: true
    });

    // BEAT 1: Unfurl smoothly into alternating double-helix strands
    stageCards.forEach((card, i) => {
      const strand = i % 2 === 0 ? 1 : -1;
      const frac = i / Math.max(1, total - 1);
      const x = (frac * 2 - 1) * ampX;
      const y = Math.sin(frac * Math.PI * 2) * ampY * strand;
      const depthWave = Math.cos(frac * Math.PI * 2) * strand;
      const z = (strand > 0 ? 40 : 0) + depthWave * (isMobile ? 22 : 44);
      const scale = (isMobile ? 0.72 : 0.8) + depthWave * 0.12;
      card.style.zIndex = String(Math.round(50 + depthWave * 30 + (strand > 0 ? 10 : -10)));

      tl.to(card, {
        x,
        y,
        z,
        rotate: strand * (9 - frac * 18),
        rotateY: Math.sin(frac * Math.PI * 2) * 14 * strand,
        scale,
        duration: 0.54,
        ease: "power3.out"
      }, i * 0.032);
    });

    // BEAT 2: Continuous helix phase twist (front strand glides behind, back sweeps forward)
    const twistStart = 0.58 + total * 0.028;
    stageCards.forEach((card, i) => {
      const strand = i % 2 === 0 ? -1 : 1;
      const frac = i / Math.max(1, total - 1);
      const x = (frac * 2 - 1) * ampX * 0.92;
      const y = Math.sin(frac * Math.PI * 2 + Math.PI) * ampY * -strand;
      const depthWave = Math.cos(frac * Math.PI * 2 + Math.PI) * -strand;
      const z = (strand > 0 ? 40 : 0) + depthWave * (isMobile ? 24 : 48);
      const scale = (isMobile ? 0.74 : 0.82) + depthWave * 0.12;

      tl.to(card, {
        x,
        y,
        z,
        rotate: -strand * 8,
        rotateY: -Math.sin(frac * Math.PI * 2) * 14 * strand,
        scale,
        duration: 0.68,
        ease: "sine.inOut",
        onStart: () => {
          card.style.zIndex = String(Math.round(50 + depthWave * 30 + (strand > 0 ? 10 : -10)));
        }
      }, twistStart + i * 0.018);
    });

    // BEAT 3: Magnetic snap-lock back into center stack + crisp dealer tap
    const lockStart = twistStart + 0.72 + total * 0.015;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotate: 0,
        rotateY: 0,
        scale: 1,
        duration: 0.42,
        ease: "power3.inOut"
      }, lockStart + i * 0.014);
    });

    tl.to({}, { duration: 0.18 });
  };

  // --- STYLE 8: Origami Starburst (Counter-Rotating Compass Mandala) ---
  const playStyle7OrigamiStarburst = (stageCards, onFlourishDone) => {
    const tl = gsap.timeline({ onComplete: onFlourishDone });
    currentShuffleTimeline = tl;
    const total = stageCards.length;
    const isMobile = window.innerWidth <= 768;
    const innerCount = Math.ceil(total / 2);
    const outerCount = total - innerCount;
    const rInner = isMobile ? 46 : 84;
    const rOuter = isMobile ? 84 : 158;
    const baseScale = isMobile ? 0.56 : 0.68;

    gsap.set(stageCards, {
      x: 0,
      y: 0,
      z: (i) => i * 2,
      rotate: 0,
      scale: baseScale * 0.9,
      opacity: 1,
      transformOrigin: "50% 50%",
      force3D: true
    });

    // BEAT 1: Symmetrical compass expansion into inner & outer mandala rings
    stageCards.forEach((card, i) => {
      const isInner = i < innerCount;
      const idx = isInner ? i : i - innerCount;
      const count = isInner ? innerCount : outerCount;
      const angle = (idx / Math.max(1, count)) * Math.PI * 2 + (isInner ? 0 : Math.PI / count);
      const radius = isInner ? rInner : rOuter;

      tl.to(card, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius * (isMobile ? 0.72 : 0.68),
        z: isInner ? 28 + idx * 2 : idx * 2,
        rotate: (angle * 180) / Math.PI + 90,
        scale: isInner ? baseScale * 0.92 : baseScale * 0.82,
        duration: 0.56,
        ease: "back.out(1.25)"
      }, i * 0.024);
    });

    // BEAT 2: Counter-rotating origami orbit (inner clockwise, outer counter-clockwise)
    const spinStart = 0.58 + total * 0.02;
    stageCards.forEach((card, i) => {
      const isInner = i < innerCount;
      const idx = isInner ? i : i - innerCount;
      const count = isInner ? innerCount : outerCount;
      const dir = isInner ? 1 : -1;
      const nextAngle = (idx / Math.max(1, count)) * Math.PI * 2 + (isInner ? 0 : Math.PI / count) + dir * (Math.PI * 0.62);
      const radius = (isInner ? rInner : rOuter) * 1.04;

      tl.to(card, {
        x: Math.cos(nextAngle) * radius,
        y: Math.sin(nextAngle) * radius * (isMobile ? 0.72 : 0.68),
        rotate: (nextAngle * 180) / Math.PI + 90,
        duration: 0.92,
        ease: "power2.inOut"
      }, spinStart);
    });

    // BEAT 3: Precision origami fold straight back into squared deck
    const foldStart = spinStart + 0.95;
    stageCards.forEach((card, i) => {
      tl.to(card, {
        x: 0,
        y: (total - 1 - i) * -0.5,
        z: i * 2,
        rotate: 0,
        scale: 1,
        duration: 0.44,
        ease: "power3.inOut"
      }, foldStart + i * 0.016);
    });

    tl.to({}, { duration: 0.18 });
  };

  const startBadgeShuffleAnimation = (forcedVariant = null, userInitiated = false) => {
    if (!certFullContent) return;

    const motionPaused = document.documentElement.getAttribute("data-motion") === "paused";
    if (!userInitiated && motionPaused) {
      badgeAnimationPhase = 'RESOLVED';
      renderBadgesFullView(true);
      return;
    }

    if (typeof gsap === "undefined") {
      badgeAnimationPhase = 'RESOLVED';
      renderBadgesFullView(true);
      return;
    }

    if (currentShuffleTimeline) {
      currentShuffleTimeline.kill();
      currentShuffleTimeline = null;
    }

    const variantType = forcedVariant || getShuffleVariant();
    const styleInfo = SHUFFLE_STYLES.find(s => s.id === variantType) || SHUFFLE_STYLES[0];
    badgeAnimationPhase = 'SHUFFLING';

    const isMobile = window.innerWidth <= 768;
    const flourishLimit = isMobile ? 10 : 12;
    const stageBadges = badgesData.slice(0, flourishLimit);

    let stageCardsHtml = "";
    stageBadges.forEach((b, i) => {
      stageCardsHtml += `
        <div class="cardistry-stage-card" data-cardistry-index="${i}" style="z-index: ${i + 1};">
          ${buildCardistryStageCardHTML(b, i)}
        </div>
      `;
    });

    const fullMarkup = `
      <div id="badgeShuffleStage">
        <div id="badgeShuffleLabel" class="badge-shuffle-status" aria-live="polite">
          <span class="badge-shuffle-dot" aria-hidden="true"></span>
          <span>${styleInfo.name}</span>
        </div>
        <div class="badge-deck-arena" id="badgeDeckArena">
          ${stageCardsHtml}
        </div>
        <button id="badgeSkipBtn" onclick="skipBadgeAnimation()" class="badge-skip-btn" aria-label="Skip badge shuffling animation">
          Skip Animation
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        </button>
      </div>

      <div id="badgeGridContainer" class="badges-grid-container is-hidden">
        ${buildBadgesGridHTML()}
      </div>
    `;

    certFullContent.innerHTML = fullMarkup;

    if (certFullView) {
      certFullView.scrollTo({ top: 0, behavior: "instant" });
    }

    const stageCards = Array.from(document.querySelectorAll("#badgeDeckArena .cardistry-stage-card"));
    gsap.set(stageCards, { force3D: true });
    const handleFlourishComplete = () => {
      const label = document.getElementById("badgeShuffleLabel");
      if (label) label.remove();
      dealCardsToGrid();
    };

    switch (variantType) {
      case 1:
        playStyle360Wheel(stageCards, handleFlourishComplete);
        break;
      case 2:
        playStyle1RiffleWaterfall(stageCards, handleFlourishComplete);
        break;
      case 3:
        playStyle2OverhandMix(stageCards, handleFlourishComplete);
        break;
      case 4:
        playStyle3CardSpring(stageCards, handleFlourishComplete);
        break;
      case 5:
        playStyle4PressureFan(stageCards, handleFlourishComplete);
        break;
      case 6:
        playStyle5TableWash(stageCards, handleFlourishComplete);
        break;
      case 7:
        playStyle6HelixRibbon(stageCards, handleFlourishComplete);
        break;
      case 8:
        playStyle7OrigamiStarburst(stageCards, handleFlourishComplete);
        break;
      default:
        playStyle360Wheel(stageCards, handleFlourishComplete);
        break;
    }
  };

  const renderBadgesFullView = (forceResolved = false) => {
    if (!certFullContent) return;

    if (forceResolved) {
      badgeAnimationPhase = 'RESOLVED';
      certFullContent.innerHTML = `
        <div id="badgeGridContainer" class="badges-grid-container is-visible">
          ${buildBadgesGridHTML()}
        </div>
      `;
      return;
    }

    startBadgeShuffleAnimation();
  };

  const renderCertFullView = () => {
    if (!certFullContent) return;

    if (activeCertTab === "badges") {
      renderBadgesFullView();
      return;
    }

    const displayedCats = activeCertFilter
      ? certCategories.filter(c => c.id === activeCertFilter)
      : certCategories;

    // Sidebar HTML
    let sidebarHtml = `<div class="glass-card cert-sidebar" style="padding: 0.5rem; position: sticky; top: 1.5rem; height: fit-content; align-self: start;">`;
    const sidebarItems = [
      { id: "hr", label: "HR", iconKey: "users" },
      { id: "project-management", label: "Advanced Management", iconKey: "chart" },
      { id: "artificial-intelligence", label: "AI & Technical Skills", iconKey: "lightbulb" },
      { id: "psychology", label: "Psychology & Human Behavior", iconKey: "heart" }
    ];

    sidebarItems.forEach(item => {
      const isActive = activeCertFilter === item.id;
      sidebarHtml += `
        <button onclick="setCertFilter('${item.id}')" style="width: 100%; display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border-radius: 10px; border: none; background: ${isActive ? 'color-mix(in srgb, var(--p1) 12%, transparent)' : 'transparent'}; color: ${isActive ? 'var(--text-accent)' : 'var(--foreground)'}; font-family: var(--font-sans); font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: background-color 0.2s ease, color 0.2s ease; margin-bottom: 0.25rem;">
          <span style="color: var(--text-accent); display: flex; align-items: center;">${icons[item.iconKey]}</span>
          <span style="flex: 1; text-align: left;">${item.label}</span>
          <span style="font-size: 0.78rem; font-weight: 700; color: var(--ink-3);">${countCategory(certCategories.find(c => c.id === item.id))}</span>
        </button>
      `;
    });

    if (activeCertFilter) {
      sidebarHtml += `
        <div style="height: 1px; background: var(--border); margin: 0.5rem 0;"></div>
        <button onclick="setCertFilter(null)" class="btn-primary" style="width: 100%; justify-content: center; font-size: 0.78rem; padding: 0.5rem;">
          ${icons.close} Clear Selection
        </button>
      `;
    }
    sidebarHtml += `</div>`;

    // Right Content HTML
    let mainHtml = `<div>`;
    displayedCats.forEach(cat => {
      mainHtml += `
        <div class="cert-cat-section">
          <div class="cert-cat-head">
            <div class="cert-cat-icon" aria-hidden="true">
              ${icons[cat.iconKey]}
            </div>
            <h2 class="cert-cat-title">${cat.label}</h2>
          </div>
      `;

      if (cat.subGroups) {
        cat.subGroups.forEach(sg => {
          const blockId = `${cat.id}-${sg.heading}`;
          const isOpen = activeOpenBlock === blockId;
          const hasExpandableContent = (sg.courses && sg.courses.length > 0) || Boolean(sg.description);

          mainHtml += `
            <div class="glass-card cert-acc-card${isOpen ? ' open' : ''}" data-accordion-block="${blockId}">
              <div class="cert-accordion-header" ${hasExpandableContent ? `role="button" tabindex="0" aria-expanded="${isOpen}" onclick="toggleAccordionBlock('${blockId}')" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();toggleAccordionBlock('${blockId}');}"` : ''}>
                <div class="cert-acc-main">
                  ${getProviderLogo(sg.heading, sg.provider)}
                  <div class="cert-acc-text">
                    <h3 class="cert-acc-title">${sg.heading}</h3>
                    <div class="cert-acc-provider">${sg.provider}</div>
                  </div>
                </div>

                <div class="cert-acc-actions" onclick="event.stopPropagation()">
                  ${sg.mainCertUrl ? `
                    <a href="${sg.mainCertUrl}" target="_blank" rel="noopener" class="btn-secondary cert-acc-view-btn">
                      View Certificate ${icons.external}
                    </a>
                  ` : ''}
                  ${hasExpandableContent ? `
                    <button type="button" class="accordion-chevron" onclick="toggleAccordionBlock('${blockId}')" aria-expanded="${isOpen}" aria-label="Toggle details for ${sg.heading}">
                      ${isOpen ? icons.chevronUp : icons.chevronDown}
                    </button>
                  ` : ''}
                </div>
              </div>

              ${hasExpandableContent ? `
                <div class="accordion-content ${isOpen ? 'open' : ''}">
                  <div class="cert-acc-body">
                    ${sg.description ? `<div class="cert-acc-desc">${sg.description}</div>` : ''}
                    ${(sg.courses || []).map(c => `
                      <div class="cert-subcourse-row">
                        <div class="cert-subcourse-name">
                          <span class="cert-subcourse-check" aria-hidden="true">${icons.check}</span>
                          <span>${c.name}</span>
                        </div>
                        ${c.certUrl ? `<a href="${c.certUrl}" target="_blank" rel="noopener" class="cert-subcourse-open">Open ${icons.external}</a>` : ''}
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        });
      }

      mainHtml += `</div>`;
    });
    mainHtml += `</div>`;

    certFullContent.innerHTML = `
      <div class="cert-layout-grid">
        ${sidebarHtml}
        ${mainHtml}
      </div>
    `;
  };

  // Full Screen Projects View Logic (Matching Projects.tsx)
  const projectsFullView = document.getElementById("projectsFullView");
  const projectsFullContent = document.getElementById("projectsFullContent");
  let activeProjectCategory = "All";

  window.openProjectsFullView = (skipHistory = false) => {
    if (!projectsFullView) return;
    if (!skipHistory && window.location.hash !== "#all-projects") {
      history.pushState({ overlay: "all-projects" }, "", "#all-projects");
    }
    renderProjectsFullView();
    pushOverlay(projectsFullView, document.getElementById("projectsBackBtn"));
  };

  window.closeProjectsFullView = (skipHistory = false) => {
    if (!projectsFullView) return;
    popOverlay(projectsFullView);
    if (!skipHistory && window.location.hash === "#all-projects") {
      history.pushState({}, "", window.location.pathname + window.location.search);
    }
  };

  // Sync clean URL hashes (#all-projects, #certifications, #badges) on Back/Forward & direct visit
  const syncOverlayFromHash = () => {
    const h = (window.location.hash || "").toLowerCase();
    if (h === "#all-projects") {
      if (certFullView && certFullView.classList.contains("active")) window.closeCertificationsFullView(true);
      if (projectsFullView && !projectsFullView.classList.contains("active")) window.openProjectsFullView(true);
    } else if (h === "#badges") {
      if (projectsFullView && projectsFullView.classList.contains("active")) window.closeProjectsFullView(true);
      if (certFullView && !certFullView.classList.contains("active")) window.openCertificationsFullView("badges", true);
      else if (certFullView && certFullView.classList.contains("active") && activeCertTab !== "badges") window.switchCertTab("badges");
    } else if (h === "#certifications") {
      if (projectsFullView && projectsFullView.classList.contains("active")) window.closeProjectsFullView(true);
      if (certFullView && !certFullView.classList.contains("active")) window.openCertificationsFullView("certificates", true);
      else if (certFullView && certFullView.classList.contains("active") && activeCertTab !== "certificates") window.switchCertTab("certificates");
    } else {
      if (certFullView && certFullView.classList.contains("active")) window.closeCertificationsFullView(true);
      if (projectsFullView && projectsFullView.classList.contains("active")) window.closeProjectsFullView(true);
    }
  };
  window.addEventListener("popstate", syncOverlayFromHash);
  setTimeout(syncOverlayFromHash, 120);

  window.setProjectCategory = (cat) => {
    activeProjectCategory = cat;
    renderProjectsFullView();
  };

  const renderProjectsFullView = () => {
    if (!projectsFullContent) return;

    // Mobile-first Reference Redesign for All Projects (< 769px)
    if (window.innerWidth <= 768) {
      const categories = ["All", ...Array.from(new Set(projectsData.map(p => p.category)))];
      const filteredProjects = activeProjectCategory === "All"
        ? projectsData
        : projectsData.filter(p => p.category === activeProjectCategory);

      // Hide default static back button & title inside container on mobile to prevent header duplication
      const oldBackBtn = document.getElementById("projectsBackBtn");
      if (oldBackBtn) oldBackBtn.style.display = "none";
      const oldTitle = document.getElementById("projectsFullViewTitle");
      if (oldTitle) oldTitle.style.display = "none";

      let mobileHtml = `
        <div class="mobile-ref-view-header">
          <div class="mobile-ref-title-group">
            <div class="mobile-ref-folder-icon">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            </div>
            <h2 class="mobile-ref-title">All Projects</h2>
          </div>
          <button type="button" onclick="closeProjectsFullView()" class="mobile-ref-back-btn">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
            <span>Back to Home</span>
          </button>
        </div>

        <div class="mobile-ref-filter-row" role="group" aria-label="Filter projects by category">
          <button type="button" onclick="setProjectCategory('All')" aria-pressed="${activeProjectCategory === 'All'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'All' ? 'active' : ''}">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            <span>All</span>
          </button>
          <button type="button" onclick="setProjectCategory('Human Resource')" aria-pressed="${activeProjectCategory === 'Human Resource'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'Human Resource' ? 'active' : ''}">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>Human Resource</span>
          </button>
          <button type="button" onclick="setProjectCategory('Academic')" aria-pressed="${activeProjectCategory === 'Academic'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'Academic' ? 'active' : ''}">
            ${icons.graduation}
            <span>Academic</span>
          </button>
          <button type="button" onclick="setProjectCategory('Innovation')" aria-pressed="${activeProjectCategory === 'Innovation'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'Innovation' ? 'active' : ''}">
            ${icons.lightbulb}
            <span>Innovation</span>
          </button>
          <button type="button" onclick="setProjectCategory('Research')" aria-pressed="${activeProjectCategory === 'Research'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'Research' ? 'active' : ''}">
            ${icons.chart}
            <span>Research</span>
          </button>
          <button type="button" onclick="setProjectCategory('Personal')" aria-pressed="${activeProjectCategory === 'Personal'}" class="mobile-ref-filter-btn ${activeProjectCategory === 'Personal' ? 'active' : ''}">
            ${icons.users}
            <span>Personal</span>
          </button>
        </div>

        <div class="mobile-ref-cards-container">
      `;

      const metaMap = {
        'ta-starter-kit': { date: 'Aug 2024', team: 'HR Portfolio', rating: '5.0' },
        'onboarding-checklist': { date: 'Sep 2024', team: 'HR Operations', rating: '5.0' },
        'people-metrics': { date: 'Oct 2024', team: 'People Analytics', rating: '5.0' },
        'peoplecore-hris': { date: 'Oct 2024', team: 'HR Software', rating: '5.0' },
        'digicolibri': { date: 'May 15, 2024', team: 'Team of 12', rating: '4.9' },
        'ai-project-memory': { date: 'Sep 2024', team: 'Solo Architecture', rating: '5.0' },
        'seva-setu': { date: 'Apr 28, 2024', team: 'Team of 4', rating: '4.8' },
        'union-bank': { date: 'Mar 10, 2024', team: 'Team of 2', rating: '4.7' },
        'portfolio': { date: 'Feb 18, 2024', team: 'Solo Project', rating: '4.9' }
      };

      const catBadgeClassMap = {
        'Human Resource': 'mobile-ref-cat-hr',
        'Academic': 'mobile-ref-cat-academic',
        'Innovation': 'mobile-ref-cat-innovation',
        'Research': 'mobile-ref-cat-research',
        'Personal': 'mobile-ref-cat-personal'
      };

      filteredProjects.forEach(p => {
        const meta = metaMap[p.id] || { date: 'May 2024', team: 'Academic Team', rating: '4.8' };
        const catClass = catBadgeClassMap[p.category] || 'mobile-ref-cat-academic';

        mobileHtml += `
          <article class="mobile-ref-card mobile-app-card" role="button" tabindex="0" onclick="openProjectModal('${p.id}')" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();openProjectModal('${p.id}');}">
            <div class="mobile-app-card-head">
              <div class="mobile-ref-card-thumb mobile-app-thumb-proj">
                ${getProjectMobileThumbSVG(p.id)}
              </div>
              <div class="mobile-app-head-meta">
                <div class="mobile-ref-cat-badge ${catClass}">${p.category.toUpperCase()}</div>
                <h3 class="mobile-app-card-title">${p.title}</h3>
              </div>
            </div>
            <p class="mobile-app-card-desc">${p.description}</p>
            <div class="mobile-app-skills">
              ${p.skills.map(s => `<span class="mobile-ref-skill-tag">${s}</span>`).join('')}
            </div>
            <div class="mobile-app-actions">
              ${p.live ? `<a href="${p.live}" ${p.live.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} onclick="event.stopPropagation()" class="btn-primary mobile-app-btn">View ${icons.external}</a>` : ''}
              ${p.github ? `<a href="${p.github}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="btn-secondary mobile-app-btn">GitHub ${icons.external}</a>` : ''}
              ${p.pdf && p.id !== 'union-bank' ? `<a href="${p.pdf}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="btn-secondary mobile-app-btn">PDF ${icons.file}</a>` : ''}
              <button type="button" onclick="event.stopPropagation(); openProjectModal('${p.id}')" class="btn-secondary mobile-app-btn">
                Details ${icons.info}
              </button>
            </div>
          </article>
        `;
      });

      mobileHtml += `</div>`;
      projectsFullContent.innerHTML = mobileHtml;
      return;
    }

    // On Desktop, ensure desktop elements are restored
    const oldBackBtn = document.getElementById("projectsBackBtn");
    if (oldBackBtn) oldBackBtn.style.display = "";
    const oldTitle = document.getElementById("projectsFullViewTitle");
    if (oldTitle) oldTitle.style.display = "";

    const categories = ["All", ...Array.from(new Set(projectsData.map(p => p.category)))];
    const filteredProjects = activeProjectCategory === "All"
      ? projectsData
      : projectsData.filter(p => p.category === activeProjectCategory);

    let tabsHtml = `<div class="filter-tabs" role="group" aria-label="Filter projects by category" style="justify-content: center; margin-bottom: 2rem;">`;
    categories.forEach(cat => {
      const isActive = activeProjectCategory === cat;
      tabsHtml += `
        <button type="button" onclick="setProjectCategory('${cat}')" aria-pressed="${isActive}" class="tab-btn ${isActive ? 'active' : ''}">
          ${cat}
        </button>
      `;
    });
    tabsHtml += `</div>`;

    let gridHtml = `<div class="grid-2">`;
    filteredProjects.forEach(p => {
      gridHtml += `
        <div class="glass-card" style="padding: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between;">
          <div style="padding: 1.75rem; background: ${p.headerStyle}; color: #fff; position: relative;">
            <span style="display: inline-block; font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; padding: 0.2rem 0.6rem; border-radius: 9999px; background: rgba(255,255,255,0.2); margin-bottom: 0.75rem;">
              ${p.category}
            </span>
            <h3 style="font-family: var(--font-heading); font-size: 1.4rem; font-weight: 800; margin-bottom: 0.25rem;">${p.title}</h3>
            <div style="font-size: 0.8rem; opacity: 0.8;">${p.subtitle}</div>
          </div>

          <div style="padding: 1.5rem;">
            <p style="font-size: 0.85rem; color: var(--ink-2); line-height: 1.7; margin-bottom: 1rem;">${p.description}</p>
            
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 1.25rem;">
              ${p.skills.map(s => `<span style="font-size: 0.65rem; font-weight: 600; padding: 0.2rem 0.6rem; border-radius: 9999px; background: var(--surface-1); border: 1px solid var(--border); color: var(--ink-3);">${s}</span>`).join('')}
            </div>

            <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; padding-top: 1.25rem; margin-top: 0.75rem; border-top: 1px solid var(--border);">
              ${p.live ? `<a href="${p.live}" ${p.live.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} class="btn-primary" style="padding: 0.45rem 0.9rem; font-size: 0.75rem;">View ${icons.external}</a>` : ''}
              ${p.github ? `<a href="${p.github}" target="_blank" rel="noopener" class="btn-secondary" style="padding: 0.45rem 0.9rem; font-size: 0.75rem;">GitHub ${icons.external}</a>` : ''}
              ${p.pdf && p.id !== 'union-bank' ? `<a href="${p.pdf}" target="_blank" rel="noopener" class="btn-secondary" style="padding: 0.45rem 0.9rem; font-size: 0.75rem;">View ${icons.file}</a>` : ''}
              <button onclick="openProjectModal('${p.id}')" class="btn-secondary" style="padding: 0.45rem 0.9rem; font-size: 0.75rem;">
                Details ${icons.info}
              </button>
            </div>
          </div>
        </div>
      `;
    });
    gridHtml += `</div>`;

    projectsFullContent.innerHTML = tabsHtml + gridHtml;
  };

  // Smooth Sticky & Left-Gliding Back to Home Buttons (Desktop only; clean static bar on mobile!)
  const setupStickyBackButton = (btn) => {
    if (!btn) return;
    const view = btn.closest(".fullscreen-view");
    const container = btn.closest(".container");
    if (!view || !container) return;

    let maxShift = 0;

    const update = () => {
      if (window.innerWidth <= 900) {
        btn.style.position = "relative";
        btn.style.top = "auto";
        btn.style.transform = "none";
        return;
      }
      btn.style.position = "sticky";
      btn.style.top = "1.25rem";
      btn.style.zIndex = "500";
      btn.style.display = "inline-flex";
      btn.style.willChange = "transform";
      const progress = Math.min(1, view.scrollTop / 250);
      const eased = 1 - Math.pow(1 - progress, 2);
      btn.style.transform = `translateX(${-maxShift * eased}px)`;
    };

    const measure = () => {
      if (window.innerWidth <= 900) {
        maxShift = 0;
        update();
        return;
      }
      const btnLeft = btn.getBoundingClientRect().left;
      maxShift = Math.max(0, btnLeft - 16);
      update();
    };

    view.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    setTimeout(measure, 100);
    measure();
  };

  setupStickyBackButton(document.getElementById("certBackBtn"));
  setupStickyBackButton(document.getElementById("projectsBackBtn"));

  // Scrolled navbar frosted backing toggle
  const siteNavbar = document.querySelector("nav.navbar");
  if (siteNavbar) {
    const syncNavbarScrolled = () => {
      siteNavbar.classList.toggle("scrolled", (window.scrollY || 0) > 24);
    };
    window.addEventListener("scroll", syncNavbarScrolled, { passive: true });
    syncNavbarScrolled();
  }

  // Single Unified Back to Top floating button supporting Home, Certifications, Badges & Projects views
  const backToTopBtn = document.getElementById("backToTopBtn");
  const certView = document.getElementById("certificationsFullView");
  const projView = document.getElementById("projectsFullView");

  if (backToTopBtn) {
    const toggleBackToTop = () => {
      let isCertActive = certView && certView.classList.contains("active");
      let isProjActive = projView && projView.classList.contains("active");

      let currentScroll = 0;
      if (isCertActive) {
        currentScroll = certView.scrollTop;
      } else if (isProjActive) {
        currentScroll = projView.scrollTop;
      } else {
        currentScroll = window.scrollY;
      }

      backToTopBtn.classList.toggle("visible", currentScroll > 250);
    };

    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    if (certView) certView.addEventListener("scroll", toggleBackToTop, { passive: true });
    if (projView) projView.addEventListener("scroll", toggleBackToTop, { passive: true });

    toggleBackToTop();

    backToTopBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const behavior = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      if (certView && certView.classList.contains("active")) {
        certView.scrollTo({ top: 0, behavior });
      } else if (projView && projView.classList.contains("active")) {
        projView.scrollTo({ top: 0, behavior });
      } else {
        window.scrollTo({ top: 0, behavior });
      }
    });
  }

  // Modals
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalBox = document.getElementById("modalBox");

  window.closeModal = () => {
    if (!modalBackdrop) return;
    // Pause any playing chapter audio when closing the modal
    modalBackdrop.querySelectorAll("audio").forEach(a => { try { a.pause(); } catch (e) {} });
    popOverlay(modalBackdrop);
  };

  // Semiconductor Audio Data Suite (6 Chapters)
  const semiconductorAudioData = [
    {
      chapter: "Chapter 0",
      title: "India's Bid for Microchip Manufacturing Independence",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%200.%20India,%20sbid%20for%20microchip%20manufacturing%20independence.m4a",
      downloadName: "Chapter-0-Indias-Bid-for-Microchip-Independence.m4a"
    },
    {
      chapter: "Chapter 1",
      title: "Why Every Microchip Travels 25,000 Miles",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%201.%20Why%20Every%20Microchip%20Travels%2025,000%20Miles.m4a",
      downloadName: "Chapter-1-Why-Every-Microchip-Travels-25000-Miles.m4a"
    },
    {
      chapter: "Chapter 2",
      title: "Microscopic Chips and the Global Power Struggle",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%202.%20Microscopic%20Chips%20and%20the%20Global%20Power%20Struggle.m4a",
      downloadName: "Chapter-2-Microscopic-Chips-Global-Power-Struggle.m4a"
    },
    {
      chapter: "Chapter 3",
      title: "India's Roadmap for Global Semiconductor Sovereignty",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%203.%20India's%20Roadmap%20for%20Global%20Semiconductor%20Sovereignty.m4a",
      downloadName: "Chapter-3-Indias-Roadmap-Semiconductor-Sovereignty.m4a"
    },
    {
      chapter: "Chapter 4",
      title: "India's Ten Billion Dollar Microchip Mission",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%204.%20India's%20Ten%20Billion%20Dollar%20Microchip%20Mission.m4a",
      downloadName: "Chapter-4-Indias-Ten-Billion-Dollar-Mission.m4a"
    },
    {
      chapter: "Chapter 5",
      title: "India's Billion Dollar Semiconductor Mission",
      file: "audio/Semiconductor%20Industry%20Audio/Chapter%205.%20India's%20billion%20dollar%20semiconductor%20mission.m4a",
      downloadName: "Chapter-5-Indias-Billion-Dollar-Mission.m4a"
    }
  ];

  const voiceWaveHeights = [28, 45, 65, 38, 80, 95, 70, 85, 100, 75, 55, 90, 95, 65, 45, 75, 90, 60, 85, 70, 50, 92, 80, 65, 88, 100, 75, 60, 82, 65, 48, 35, 55, 72, 58, 38];

  function formatAudioTime(sec) {
    if (isNaN(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  window.showAudioToast = (msg) => {
    let t = document.getElementById("audioToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "audioToast";
      t.className = "audio-toast";
      document.body.appendChild(t);
    }
    t.innerHTML = `<span style="color: #06b6d4;">✓</span> <span>${msg}</span>`;
    t.classList.add("show");
    clearTimeout(window._audioToastTimer);
    window._audioToastTimer = setTimeout(() => {
      t.classList.remove("show");
    }, 2500);
  };

  window.toggleAudioMenu = (idx, e) => {
    if (e) e.stopPropagation();
    const allMenus = document.querySelectorAll(".audio-dropdown-menu");
    const targetMenu = document.getElementById(`audioMenu-${idx}`);
    allMenus.forEach(m => {
      if (m !== targetMenu) m.classList.remove("active");
    });
    if (targetMenu) targetMenu.classList.toggle("active");
  };

  window.shareAudioClip = (idx, e) => {
    if (e) e.stopPropagation();
    const clip = semiconductorAudioData[idx];
    if (!clip) return;
    const fullAudioUrl = new URL(clip.file, window.location.href).href;
    if (navigator.share) {
      navigator.share({
        title: `${clip.chapter}: ${clip.title}`,
        text: `Listen to ${clip.chapter} - ${clip.title} from Nitish Kashyap's Semiconductor Industry Analysis`,
        url: fullAudioUrl
      }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(fullAudioUrl).then(() => {
        showAudioToast("Audio clip link copied to clipboard!");
      }).catch(() => {
        showAudioToast("Audio clip link ready!");
      });
    }
    const m = document.getElementById(`audioMenu-${idx}`);
    if (m) m.classList.remove("active");
  };

  window.togglePlayAudio = (idx) => {
    const audio = document.getElementById(`audioElem-${idx}`);
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    // Pause any other playing audio
    document.querySelectorAll(".audio-chapter-card audio").forEach(a => {
      if (a !== audio) a.pause();
    });

    audio.play().catch(err => {
      console.warn("Audio play error:", err);
    });
  };

  window.skipAudio = (idx, sec) => {
    const audio = document.getElementById(`audioElem-${idx}`);
    if (!audio) return;
    const maxDur = audio.duration || 0;
    audio.currentTime = Math.max(0, Math.min(maxDur, audio.currentTime + sec));
  };

  window.seekAudio = (idx, e) => {
    const audio = document.getElementById(`audioElem-${idx}`);
    const track = document.getElementById(`waveTrack-${idx}`);
    if (!audio || !track) return;
    const rect = track.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    if (audio.duration && !isNaN(audio.duration)) {
      audio.currentTime = pct * audio.duration;
    }
  };

  window.attachAudioEvents = (idx) => {
    const audio = document.getElementById(`audioElem-${idx}`);
    const card = document.getElementById(`audioCard-${idx}`);
    const btn = document.getElementById(`playBtn-${idx}`);
    const curTimeEl = document.getElementById(`curTime-${idx}`);
    const durTimeEl = document.getElementById(`durTime-${idx}`);
    const track = document.getElementById(`waveTrack-${idx}`);
    if (!audio) return;

    audio.addEventListener("play", () => {
      if (card) card.classList.add("is-playing");
      if (btn) {
        btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
        btn.setAttribute("title", "Pause");
        btn.setAttribute("aria-label", "Pause chapter audio");
      }
    });

    audio.addEventListener("pause", () => {
      if (card) card.classList.remove("is-playing");
      if (btn) {
        btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
        btn.setAttribute("title", "Play");
        btn.setAttribute("aria-label", "Play chapter audio");
      }
    });

    audio.addEventListener("ended", () => {
      if (card) card.classList.remove("is-playing");
      if (btn) {
        btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
      }
    });

    audio.addEventListener("loadedmetadata", () => {
      if (durTimeEl && audio.duration) {
        durTimeEl.textContent = formatAudioTime(audio.duration);
      }
    });

    audio.addEventListener("timeupdate", () => {
      if (curTimeEl) {
        curTimeEl.textContent = formatAudioTime(audio.currentTime);
      }
      if (durTimeEl && (!durTimeEl.textContent || durTimeEl.textContent === "--:--") && audio.duration) {
        durTimeEl.textContent = formatAudioTime(audio.duration);
      }
      if (track && audio.duration) {
        const pct = (audio.currentTime / audio.duration) * 100;
        const clampedPct = Math.round(Math.max(0, Math.min(100, pct)));
        track.setAttribute("aria-valuenow", String(clampedPct));
        track.setAttribute("aria-valuetext", `${formatAudioTime(audio.currentTime)} of ${formatAudioTime(audio.duration)}`);
        const bars = track.querySelectorAll(".audio-wave-bar");
        const totalBars = bars.length;
        const playedCount = Math.floor((pct / 100) * totalBars);
        bars.forEach((bar, i) => {
          if (i <= playedCount) {
            bar.classList.add("played");
          } else {
            bar.classList.remove("played");
          }
        });
      }
    });
  };

  function renderAudioChapterCards() {
    return semiconductorAudioData.map((clip, idx) => {
      const barsHtml = voiceWaveHeights.map(h => `<div class="audio-wave-bar" style="height: ${h}%;"></div>`).join('');
      return `
        <div class="audio-chapter-card" id="audioCard-${idx}">
          <audio id="audioElem-${idx}" preload="metadata" src="${clip.file}"></audio>
          
          <div class="audio-header-row">
            <div class="audio-title-wrap">
              <span class="audio-chapter-pill">${clip.chapter}</span>
              <div class="audio-chapter-title" title="${clip.title}">${clip.title}</div>
            </div>
            
            <div class="audio-menu-wrapper">
              <button class="audio-menu-btn" onclick="toggleAudioMenu(${idx}, event)" title="More options" aria-label="Audio options">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="12" r="2"/></svg>
              </button>
              <div class="audio-dropdown-menu" id="audioMenu-${idx}">
                <button class="audio-menu-item" onclick="shareAudioClip(${idx}, event)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                  <span>Share Clip</span>
                </button>
                <a class="audio-menu-item" href="${clip.file}" download="${clip.downloadName}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  <span>Download Audio</span>
                </a>
              </div>
            </div>
          </div>

          <div class="audio-player-body">
            <button class="audio-play-btn" id="playBtn-${idx}" onclick="togglePlayAudio(${idx})" title="Play" aria-label="Play chapter audio">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
            </button>

            <button class="audio-skip-btn" onclick="skipAudio(${idx}, -10)" title="Rewind 10s" aria-label="Rewind 10 seconds">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 4v6h6"/>
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
                <text x="12" y="15.5" font-size="7" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif">10</text>
              </svg>
            </button>

            <div class="audio-waveform-track" id="waveTrack-${idx}" role="slider" tabindex="0" aria-label="Seek ${clip.chapter}: ${clip.title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="00:00" onclick="seekAudio(${idx}, event)" onkeydown="handleWaveKey(event, ${idx})" title="Click, tap, or use arrow keys to seek">
              ${barsHtml}
            </div>

            <button class="audio-skip-btn" onclick="skipAudio(${idx}, 10)" title="Forward 10s" aria-label="Forward 10 seconds">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 4v6h-6"/>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                <text x="12" y="15.5" font-size="7" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif">10</text>
              </svg>
            </button>
          </div>

          <div class="audio-time-wrap">
            <span id="curTime-${idx}">00:00</span>
            <span id="durTime-${idx}">--:--</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Close audio dropdown menus when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".audio-menu-wrapper")) {
      document.querySelectorAll(".audio-dropdown-menu.active").forEach(m => m.classList.remove("active"));
    }
  });

  window.handleWaveKey = (e, idx) => {
    const audio = document.getElementById(`audioElem-${idx}`);
    if (!audio) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      window.skipAudio(idx, -5);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      window.skipAudio(idx, 5);
    } else if (e.key === "Home") {
      e.preventDefault();
      audio.currentTime = 0;
    } else if (e.key === "End" && audio.duration) {
      e.preventDefault();
      audio.currentTime = audio.duration;
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      window.togglePlayAudio(idx);
    }
  };

  window.toggleAudioChaptersAccordion = () => {
    const container = document.getElementById("audioChaptersContainer");
    const chevron = document.getElementById("audioToggleChevron");
    const banner = document.getElementById("audioToggleBanner");
    const toggleBtn = document.getElementById("audioChaptersToggleBtn");
    const sub = document.getElementById("audioToggleSubtitle");
    if (!container) return;

    const isHidden = container.style.display === "none";
    if (isHidden) {
      container.style.display = "flex";
      if (chevron) chevron.style.transform = "rotate(180deg)";
      if (banner) banner.setAttribute("aria-expanded", "true");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
      if (sub) sub.textContent = "Click to collapse audio briefings";
    } else {
      container.style.display = "none";
      if (chevron) chevron.style.transform = "rotate(0deg)";
      if (banner) banner.setAttribute("aria-expanded", "false");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
      if (sub) sub.textContent = "Click to expand 6 recorded briefings";
    }
  };

  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    modalBackdrop.addEventListener("wheel", (e) => {
      if (e.target === modalBackdrop) {
        e.preventDefault();
      }
    }, { passive: false });
    modalBackdrop.addEventListener("touchmove", (e) => {
      if (e.target === modalBackdrop) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  window.openProjectModal = (projId) => {
    const p = projectsData.find(pr => pr.id === projId);
    if (!p) return;
    lockBodyScroll();

    let extraResearchHtml = "";
    if (p.id === "union-bank") {
      extraResearchHtml = `
        <div style="margin-top: 1.5rem;">
          <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-3); margin-bottom: 0.75rem; letter-spacing: 0.04em;">Research Reports</div>
          <div style="display: flex; flex-direction: column; gap: 1rem;">
            <!-- Report 1: Union Bank of India -->
            <div style="background: var(--surface-1); border: 1px solid var(--border); border-radius: 18px; padding: 1.35rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 0.9rem; border-bottom: 1px solid var(--border); margin-bottom: 0.9rem;">
                <div style="display: flex; align-items: center; gap: 0.85rem;">
                  <div style="width: 40px; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--p1) 12%, transparent); color: var(--text-accent); border: 1px solid color-mix(in srgb, var(--p1) 20%, transparent); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                  </div>
                  <div style="font-family: var(--font-heading); font-size: 1.05rem; font-weight: 800; color: var(--foreground);">
                    Union Bank of India
                  </div>
                </div>
                <a href="${p.pdf}" target="_blank" rel="noopener" class="btn-primary" style="padding: 0.45rem 1.1rem; font-size: 0.82rem; background: color-mix(in srgb, var(--p1) 14%, transparent); color: var(--text-accent); border: 1px solid color-mix(in srgb, var(--p1) 28%, transparent); text-decoration: none; border-radius: 10px;">
                  View ↗
                </a>
              </div>
              <p style="font-size: 0.85rem; color: var(--ink-2); line-height: 1.7; margin: 0;">
                Undertaken during my 1st semester of MBA as part of an academic initiative. A focused study examining customer perception, the gap between the bank's brand claims and actual service delivery, and its positioning across customer segments.
              </p>
            </div>

            <!-- Report 2: Semiconductor Industry Analysis -->
            <div style="background: var(--surface-1); border: 1px solid var(--border); border-radius: 18px; padding: 1.35rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 0.9rem; border-bottom: 1px solid var(--border); margin-bottom: 0.9rem;">
                <div style="display: flex; align-items: center; gap: 0.85rem;">
                  <div style="width: 40px; height: 40px; border-radius: 12px; background: color-mix(in srgb, var(--p1) 12%, transparent); color: var(--text-accent); border: 1px solid color-mix(in srgb, var(--p1) 20%, transparent); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                  </div>
                  <div style="font-family: var(--font-heading); font-size: 1.05rem; font-weight: 800; color: var(--foreground);">
                    Semiconductor Industry Analysis
                  </div>
                </div>
                <a href="pdfs/Semicondustor%20Industory%20Analysis.pdf" target="_blank" rel="noopener" class="btn-primary" style="padding: 0.45rem 1.1rem; font-size: 0.82rem; background: color-mix(in srgb, var(--p1) 14%, transparent); color: var(--text-accent); border: 1px solid color-mix(in srgb, var(--p1) 28%, transparent); text-decoration: none; border-radius: 10px;">
                  View ↗
                </a>
              </div>
              <p style="font-size: 0.85rem; color: var(--ink-2); line-height: 1.7; margin: 0;">
                Undertaken during my 2nd semester of MBA as part of an academic initiative. A comprehensive industry analysis evaluating India's semiconductor ecosystem, cleanroom fab and OSAT operations, macroeconomic frameworks (PESTLE), and strategic alignment with the India Semiconductor Mission (ISM).
              </p>

              <!-- Audio Chapters & Deep Dive Section -->
              <div style="margin-top: 1.35rem; padding-top: 1rem; border-top: 1px solid var(--border);">
                <div id="audioToggleBanner" class="audio-toggle-banner" role="button" tabindex="0" aria-expanded="false" aria-controls="audioChaptersContainer" onclick="toggleAudioChaptersAccordion()" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();toggleAudioChaptersAccordion();}" style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; border-radius: 12px; background: var(--surface-1, rgba(255, 255, 255, 0.03)); border: 1px solid var(--border); cursor: pointer;">
                  <div style="display: flex; align-items: center; gap: 0.65rem;">
                    <div style="width: 28px; height: 28px; border-radius: 8px; background: color-mix(in srgb, var(--p1) 12%, transparent); color: var(--text-accent); border: 1px solid color-mix(in srgb, var(--p1) 20%, transparent); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    </div>
                    <div>
                      <div style="font-family: var(--font-heading); font-size: 0.86rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: var(--foreground);">
                        Audio Chapters &amp; Analysis
                      </div>
                      <div style="font-size: 0.72rem; color: var(--ink-3);" id="audioToggleSubtitle">
                        Click to expand 6 recorded briefings
                      </div>
                    </div>
                  </div>
                  
                  <div style="display: flex; align-items: center; gap: 0.5rem;">
                    <span style="font-size: 0.68rem; font-weight: 700; color: var(--text-accent); background: color-mix(in srgb, var(--p1) 12%, transparent); padding: 0.25rem 0.65rem; border-radius: 9999px; border: 1px solid color-mix(in srgb, var(--p1) 24%, transparent);">
                      6 Audio Chapters
                    </span>
                    <span class="audio-toggle-btn" id="audioChaptersToggleBtn" aria-hidden="true" style="background: var(--surface-2, rgba(255,255,255,0.06)); border: 1px solid var(--border); color: var(--foreground); border-radius: 8px; display: flex; align-items: center; justify-content: center;">
                      <svg id="audioToggleChevron" style="transition: transform 0.25s var(--ease-spring);" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </span>
                  </div>
                </div>

                <div class="audio-chapters-container" id="audioChaptersContainer" style="display: none;">
                  ${renderAudioChapterCards()}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    modalBox.innerHTML = `
      <button type="button" class="modal-close-btn" aria-label="Close modal" onclick="closeModal()">${icons.close}</button>
      <div style="font-size: 0.72rem; font-weight: 700; color: var(--text-accent); text-transform: uppercase; margin-bottom: 0.4rem;">${p.category} Project</div>
      <h2 id="modalTitle" style="font-family: var(--font-heading); font-size: 1.6rem; font-weight: 800; color: var(--foreground); margin-bottom: 0.25rem;">${p.title}</h2>
      ${p.id !== 'union-bank' && p.subtitle ? `<div style="font-size: 0.9rem; font-weight: 600; color: var(--text-accent); margin-bottom: 1.25rem;">${p.subtitle}</div>` : ''}
      
      ${p.details && p.details.about ? `
      <div style="font-size: 0.85rem; color: var(--ink-2); line-height: 1.7; margin-bottom: 1.25rem;">
        <div style="margin-bottom: 0.95rem;">
          <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-3); margin-bottom: 0.35rem; letter-spacing: 0.04em;">About the Project</div>
          <p style="margin: 0; line-height: 1.7;">${p.details.about}</p>
        </div>
        ${p.details.practiceList ? `
        <div style="margin-bottom: 0.95rem;">
          <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-3); margin-bottom: 0.45rem; letter-spacing: 0.04em;">What You Can Practice &amp; Learn</div>
          <ul style="margin: 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.45rem;">
            ${p.details.practiceList.map(item => `<li><strong>${item.label}:</strong> ${item.text}</li>`).join('')}
          </ul>
        </div>` : ''}
        ${p.details.whyItMatters ? `
        <div style="margin-bottom: 0.5rem;">
          <div style="font-size: 0.78rem; font-weight: 700; text-transform: uppercase; color: var(--ink-3); margin-bottom: 0.35rem; letter-spacing: 0.04em;">Why It Matters</div>
          <p style="margin: 0; line-height: 1.7;">${p.details.whyItMatters}</p>
        </div>` : ''}
      </div>` : p.details ? `
      <div style="font-size: 0.85rem; color: var(--ink-2); line-height: 1.7; margin-bottom: 1.25rem;">
        <p style="margin-bottom: 0.75rem;"><strong>Overview:</strong> ${p.details.overview}</p>
        <p style="margin-bottom: 0.75rem;"><strong>Objective:</strong> ${p.details.objective}</p>
        <p style="margin-bottom: 0.75rem;"><strong>Summary:</strong> ${p.details.summary}</p>
      </div>` : ''}

      ${p.note && p.id !== 'union-bank' ? `<div style="background: var(--surface-1); border-left: 3px solid var(--p1); padding: 0.85rem 1rem; font-size: 0.8rem; color: var(--ink-3); margin-bottom: 1.25rem; font-style: italic;">${p.note}</div>` : ''}

      ${extraResearchHtml}

      ${(p.live || (p.pdf && p.id !== 'union-bank') || p.github) ? `
      <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: 1.5rem;">
        ${p.live ? `<a href="${p.live}" ${p.live.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} class="btn-primary" style="text-decoration: none;">${p.github ? 'View Website ↗' : 'View ↗'}</a>` : ''}
        ${p.github ? `<a href="${p.github}" target="_blank" rel="noopener" class="btn-secondary" style="text-decoration: none;">View on GitHub ↗</a>` : ''}
        ${p.pdf && p.id !== 'union-bank' ? `<a href="${p.pdf}" target="_blank" rel="noopener" class="btn-secondary" style="text-decoration: none;">View ↗</a>` : ''}
      </div>` : ''}
    `;
    pushOverlay(modalBackdrop, modalBox.querySelector(".modal-close-btn"));

    // Initialize all audio chapter player events if opening the research project
    if (p.id === "union-bank") {
      semiconductorAudioData.forEach((_, idx) => attachAudioEvents(idx));
    }
  };

  // ============================================================
  // SCROLL REVEAL ENGINE (IntersectionObserver + Fast-Scroll Fallback)
  // Reveals elements cleanly at or above viewport on fast wheel,
  // programmatic jumps, or deep-link #section loads.
  // ============================================================
  const revealTargets = Array.from(document.querySelectorAll(".reveal-on-scroll, .stagger-children"));
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: "0px 0px 80px 0px" }
  );

  revealTargets.forEach((el) => revealObserver.observe(el));

  const revealPassedElements = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    for (let i = 0; i < revealTargets.length; i++) {
      const el = revealTargets[i];
      if (el.classList.contains("revealed")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= vh + 80) {
        el.classList.add("revealed");
        revealObserver.unobserve(el);
      }
    }
  };

  // Immediate reveal for above-the-fold hero elements & current scroll position
  document.querySelectorAll(".hero-grid .reveal-on-scroll, .hero-grid .stagger-children, .hero-grid, .hero-cover .reveal-on-scroll, .hero-cover .stagger-children, .hero-cover, .experience-card.reveal-on-scroll").forEach((el) => {
    el.classList.add("revealed");
    revealObserver.unobserve(el);
  });
  revealPassedElements();
  // Safety net: 2-rAF reveal + delayed passes so no visible element stalls at opacity: 0
  requestAnimationFrame(() => requestAnimationFrame(revealPassedElements));
  setTimeout(revealPassedElements, 250);
  setTimeout(revealPassedElements, 900);

  let revealScrollRaf = null;
  const scheduleRevealFallback = () => {
    if (revealScrollRaf) return;
    revealScrollRaf = requestAnimationFrame(() => {
      revealScrollRaf = null;
      revealPassedElements();
    });
  };
  // Also ensure clicking any nav/anchor button immediately sweeps reveals cleanly
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest('button[onclick*="scrollToSection"], a[href^="#"]')) {
      setTimeout(revealPassedElements, 120);
      setTimeout(revealPassedElements, 480);
      setTimeout(revealPassedElements, 900);
    }
  });
  window.addEventListener("scroll", scheduleRevealFallback, { passive: true });
  window.addEventListener("scrollend", revealPassedElements, { passive: true });
  window.addEventListener("resize", scheduleRevealFallback, { passive: true });
  window.addEventListener("hashchange", scheduleRevealFallback, { passive: true });

  // ============================================================
  // SCROLL PROGRESS BAR & ACTIVE NAV LINK INDICATOR
  // ============================================================
  const scrollProgressBar = document.getElementById("scrollProgressBar");
  let progressRaf = null;
  const updateScrollProgress = () => {
    if (!scrollProgressBar) return;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.max(0, Math.min(1, (window.scrollY || 0) / docHeight)) : 0;
    scrollProgressBar.style.setProperty("--scroll-progress", ratio.toFixed(4));
  };
  const scheduleScrollProgress = () => {
    if (progressRaf) return;
    progressRaf = requestAnimationFrame(() => {
      progressRaf = null;
      updateScrollProgress();
    });
  };
  updateScrollProgress();
  window.addEventListener("scroll", scheduleScrollProgress, { passive: true });
  window.addEventListener("resize", scheduleScrollProgress, { passive: true });

  const navButtons = Array.from(document.querySelectorAll(".nav-link-btn[data-nav-section]"));
  if (navButtons.length) {
    const setActiveNav = (sectionId) => {
      navButtons.forEach((btn) => {
        const match = btn.dataset.navSection === sectionId;
        btn.classList.toggle("is-active", match);
        if (match) btn.setAttribute("aria-current", "true");
        else btn.removeAttribute("aria-current");
      });
    };

    const navSections = navButtons
      .map((btn) => document.getElementById(btn.dataset.navSection))
      .filter(Boolean);

    // Deterministic single-active scroll-spy (impossible to double-highlight two nav buttons)
    let spyRaf = null;
    const updateScrollSpy = () => {
      spyRaf = null;
      const sy = window.scrollY || 0;
      if (sy < 220) {
        setActiveNav(null);
        return;
      }
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const probe = vh * 0.34;
      let activeId = null;
      let bestTop = -Infinity;
      navSections.forEach((sec) => {
        const top = sec.getBoundingClientRect().top;
        if (top <= probe && top > bestTop) {
          bestTop = top;
          activeId = sec.id;
        }
      });
      // Near bottom of page, ensure Contact highlights cleanly
      if (sy + vh >= document.documentElement.scrollHeight - 60) {
        activeId = navSections[navSections.length - 1]?.id || activeId;
      }
      setActiveNav(activeId);
    };
    const scheduleScrollSpy = () => {
      if (spyRaf) return;
      spyRaf = requestAnimationFrame(updateScrollSpy);
    };
    updateScrollSpy();
    window.addEventListener("scroll", scheduleScrollSpy, { passive: true });
    window.addEventListener("resize", scheduleScrollSpy, { passive: true });
    window.addEventListener("hashchange", scheduleScrollSpy, { passive: true });
  }

  // ============================================================
  // DESKTOP DELEGATED POINTER SPOTLIGHT ENGINE
  // Single rAF-throttled listener updating --mx/--my + .is-spotlit
  // on .glass-card elements (off on touch & prefers-reduced-motion).
  // ============================================================
  const finePointerQuery = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
  const reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  let activeSpotCard = null;
  let spotRaf = null;
  let lastSpotX = 0;
  let lastSpotY = 0;
  let pendingSpotCard = null;

  const clearSpotlight = () => {
    if (activeSpotCard) {
      activeSpotCard.classList.remove("is-spotlit");
      activeSpotCard = null;
    }
  };

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    if (!finePointerQuery || !finePointerQuery.matches) return;
    if (reducedMotionQuery && reducedMotionQuery.matches) {
      clearSpotlight();
      return;
    }
    const card = e.target instanceof Element ? e.target.closest(".glass-card") : null;
    if (!card) {
      pendingSpotCard = null;
      clearSpotlight();
      return;
    }
    pendingSpotCard = card;
    lastSpotX = e.clientX;
    lastSpotY = e.clientY;
    if (spotRaf) return;
    spotRaf = requestAnimationFrame(() => {
      spotRaf = null;
      if (!pendingSpotCard) return;
      if (activeSpotCard && activeSpotCard !== pendingSpotCard) {
        activeSpotCard.classList.remove("is-spotlit");
      }
      const rect = pendingSpotCard.getBoundingClientRect();
      pendingSpotCard.style.setProperty("--mx", `${(lastSpotX - rect.left).toFixed(1)}px`);
      pendingSpotCard.style.setProperty("--my", `${(lastSpotY - rect.top).toFixed(1)}px`);
      pendingSpotCard.classList.add("is-spotlit");
      activeSpotCard = pendingSpotCard;
    });
  }, { passive: true });

  document.addEventListener("pointerleave", clearSpotlight);

  // ============================================================
  // SCROLL-DRIVEN PARALLAX FLOAT ENGINE
  // Drives outer .hero-photo-wrapper (separate from inner .animate-float)
  // ============================================================
  const parallaxElements = document.querySelectorAll("[data-parallax]");

  let ticking = false;
  const handleParallax = () => {
    if (reducedMotionQuery && reducedMotionQuery.matches) return;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const scrollY = window.scrollY;
      if (scrollY <= window.innerHeight * 1.5) {
        parallaxElements.forEach(el => {
          const speed = parseFloat(el.dataset.parallax) || 0.05;
          const rect = el.getBoundingClientRect();
          const centerOffset = (rect.top + rect.height / 2 - window.innerHeight / 2);
          const yShift = centerOffset * speed;
          el.style.transform = `translateY(${yShift.toFixed(2)}px)`;
        });
      }
      ticking = false;
    });
  };
  window.addEventListener("scroll", handleParallax, { passive: true });

  // ============================================================
  // ANIMATED NUMBER COUNTER ENGINE (clamped, zero negative glitch)
  // ============================================================
  const renderCounterValue = (el, val, prefix, suffix) => {
    if (el.id === "aboutCertCount" && suffix === "+") {
      el.innerHTML = `${val}<span style="font-size: 1.8rem; color: var(--text-accent);">+</span>`;
    } else {
      el.textContent = `${prefix}${val}${suffix}`;
    }
  };

  const animateCounter = (el, target, prefix = "", suffix = "") => {
    const safeTarget = Math.max(0, Number(target) || 0);
    if (reducedMotionQuery && reducedMotionQuery.matches) {
      renderCounterValue(el, safeTarget, prefix, suffix);
      return;
    }
    const duration = 1400;
    let start = null;
    const step = (now) => {
      if (start === null) start = now;
      const elapsed = Math.max(0, now - start);
      const progress = Math.max(0, Math.min(elapsed / duration, 1));
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.max(0, Math.round(eased * safeTarget));
      renderCounterValue(el, current, prefix, suffix);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const storedTarget = el.dataset.target;
        const storedSuffix = el.dataset.suffix || "";
        if (storedTarget !== undefined) {
          animateCounter(el, parseInt(storedTarget, 10), "", storedSuffix);
        } else {
          const text = el.textContent.trim();
          const match = text.match(/^([+]?)(\d+)([+]?)/);
          if (match) {
            animateCounter(el, parseInt(match[2], 10), match[1] || "", match[3] || "");
          }
        }
        counterObserver.unobserve(el);
      }
    });
  }, { threshold: 0.3 });

  document.querySelectorAll("[data-counter]").forEach(el => counterObserver.observe(el));

  // Testimonials Carousel Engine (Continuous Hardware-Accelerated Sliding Track)
  const testimonialsTrack = document.getElementById("testimonialsTrack");
  const testimonialsWrapper = document.querySelector(".testimonials-carousel-wrapper");
  const testimonialDots = document.getElementById("testimonialDots");
  const prevBtn = document.getElementById("prevTestimonial");
  const nextBtn = document.getElementById("nextTestimonial");

  let currentTestimonialPage = 0;
  let autoSlideTimer = null;
  let isTestimonialPaused = false;

  const getItemsPerPage = () => {
    if (window.innerWidth >= 1025) return 3;
    if (window.innerWidth >= 641) return 2;
    return 1;
  };

  const initTestimonialsTrack = () => {
    if (!testimonialsTrack) return;
    let cardsHtml = "";
    testimonialsData.forEach(item => {
      cardsHtml += `
        <div class="testimonial-card-slide ed-quote-card">
          <div>
            <div class="ed-quote-top">
              <div class="ed-quote-avatar" aria-hidden="true">
                ${item.initial}
              </div>
              <div class="ed-quote-stars" role="img" aria-label="5 out of 5 stars">
                ★★★★★
              </div>
            </div>
            <p class="ed-quote-text">
              "${item.text}"
            </p>
          </div>
          <div class="ed-quote-author">
            <div class="ed-quote-name">${item.name}</div>
            <div class="ed-quote-role">${item.role}</div>
          </div>
        </div>
      `;
    });
    testimonialsTrack.innerHTML = cardsHtml;
    updateTestimonialsSlide();
  };

  const updateTestimonialsSlide = () => {
    if (!testimonialsTrack) return;
    const perPage = getItemsPerPage();
    const totalPages = Math.ceil(testimonialsData.length / perPage);
    if (currentTestimonialPage >= totalPages) currentTestimonialPage = 0;
    if (currentTestimonialPage < 0) currentTestimonialPage = totalPages - 1;

    const offset = currentTestimonialPage * 100;
    testimonialsTrack.style.transform = `translateX(calc(-${offset}% - ${currentTestimonialPage * 1.5}rem))`;

    if (testimonialDots) {
      let dotsHtml = "";
      for (let i = 0; i < totalPages; i++) {
        const isActive = i === currentTestimonialPage;
        dotsHtml += `
          <button type="button" class="testimonial-dot-btn${isActive ? ' is-active' : ''}" onclick="goToTestimonialPage(${i})" aria-label="Go to slide ${i + 1}"${isActive ? ' aria-current="true"' : ''}></button>
        `;
      }
      testimonialDots.innerHTML = dotsHtml;
    }
  };

  window.goToTestimonialPage = (p) => {
    currentTestimonialPage = p;
    updateTestimonialsSlide();
    resetAutoSlide();
  };

  const nextSlide = () => {
    const perPage = getItemsPerPage();
    const totalPages = Math.ceil(testimonialsData.length / perPage);
    currentTestimonialPage = (currentTestimonialPage + 1) % totalPages;
    updateTestimonialsSlide();
  };

  const prevSlide = () => {
    const perPage = getItemsPerPage();
    const totalPages = Math.ceil(testimonialsData.length / perPage);
    currentTestimonialPage = (currentTestimonialPage - 1 + totalPages) % totalPages;
    updateTestimonialsSlide();
  };

  const stopAutoSlide = () => {
    if (autoSlideTimer) {
      clearInterval(autoSlideTimer);
      autoSlideTimer = null;
    }
  };

  const resetAutoSlide = () => {
    stopAutoSlide();
    if (isTestimonialPaused || document.hidden) return;
    if (reducedMotionQuery && reducedMotionQuery.matches) return;
    autoSlideTimer = setInterval(nextSlide, 4500);
  };

  if (testimonialsWrapper) {
    testimonialsWrapper.addEventListener("mouseenter", () => { isTestimonialPaused = true; stopAutoSlide(); });
    testimonialsWrapper.addEventListener("mouseleave", () => { isTestimonialPaused = false; resetAutoSlide(); });
    testimonialsWrapper.addEventListener("focusin", () => { isTestimonialPaused = true; stopAutoSlide(); });
    testimonialsWrapper.addEventListener("focusout", (e) => {
      if (!testimonialsWrapper.contains(e.relatedTarget)) {
        isTestimonialPaused = false;
        resetAutoSlide();
      }
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAutoSlide();
    else resetAutoSlide();
  });
  if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener("change", () => resetAutoSlide());
  }

  if (prevBtn) prevBtn.addEventListener("click", () => { prevSlide(); resetAutoSlide(); });
  if (nextBtn) nextBtn.addEventListener("click", () => { nextSlide(); resetAutoSlide(); });

  // Touch gesture support for testimonials slider track
  let tStartX = 0, tStartY = 0, tDistX = 0;
  if (testimonialsTrack) {
    testimonialsTrack.addEventListener("touchstart", (e) => {
      const pt = e.touches[0];
      tStartX = pt.clientX;
      tStartY = pt.clientY;
      tDistX = 0;
    }, { passive: true });

    testimonialsTrack.addEventListener("touchmove", (e) => {
      const pt = e.touches[0];
      const deltaX = pt.clientX - tStartX;
      const deltaY = pt.clientY - tStartY;
      if (Math.abs(deltaX) > Math.abs(deltaY) + 5 && e.cancelable) {
        e.preventDefault();
      }
      tDistX = deltaX;
    }, { passive: false });

    testimonialsTrack.addEventListener("touchend", () => {
      if (tDistX < -40) {
        nextSlide();
        resetAutoSlide();
      } else if (tDistX > 40) {
        prevSlide();
        resetAutoSlide();
      }
      tStartX = tStartY = tDistX = 0;
    });
  }

  let lastBadgesLayoutIsMobile = window.innerWidth <= 768;
  window.addEventListener("resize", () => {
    updateTestimonialsSlide();
    const nowMobile = window.innerWidth <= 768;
    const crossedBreakpoint = nowMobile !== lastBadgesLayoutIsMobile;
    lastBadgesLayoutIsMobile = nowMobile;
    if (crossedBreakpoint && typeof renderProjectsFullView === "function" && projectsFullView && projectsFullView.classList.contains("active")) {
      renderProjectsFullView();
    }
    if (crossedBreakpoint && badgeAnimationPhase === 'RESOLVED' && typeof renderBadgesFullView === "function" && certFullView && certFullView.classList.contains("active") && activeCertTab === "badges") {
      renderBadgesFullView(true);
    }
  });

  initTestimonialsTrack();
  resetAutoSlide();

  // Initialize Theme Toggle
  initThemeToggle();

  // Initialize Mobile-Only Unique Card Swipe Engines
  initMobileCardSwipeEngines();

  // Keyboard Accessibility: Escape closes ONLY the topmost open overlay
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (modalBackdrop && modalBackdrop.classList.contains("active")) {
      window.closeModal();
      return;
    }
    if (certFullView && certFullView.classList.contains("active")) {
      window.closeCertificationsFullView();
      return;
    }
    if (projectsFullView && projectsFullView.classList.contains("active")) {
      window.closeProjectsFullView();
      return;
    }
    if (mobileOverlay && mobileOverlay.classList.contains("active")) {
      closeMobileMenu();
      if (toggleBtn) toggleBtn.focus();
    }
  });
});

/* ==========================================================================
   MOBILE CARD SWIPE ENGINES (Max-Width: 768px Only)
   1. Featured Projects: 3D Orbital Arc Stack Deck
   2. Skills & Expertise: Tinder Velocity Tilt-Swipe Deck
   3. Key Strengths: Vertical Rolodex Reel
   ========================================================================== */

// --- ENGINE 1: FEATURED PROJECTS (3D Orbital Arc Deck) ---
let currentArcIndex = 0;
let totalArcCards = 9;
let isArcAnimating = false;

function updateArcDeckStack() {
  const cards = document.querySelectorAll(".mobile-arc-card");
  const deck = document.getElementById("projectsArcDeck");
  const counter = document.getElementById("projectsArcCounter");
  if (!cards.length) return;

  totalArcCards = cards.length;

  // Suppress CSS transitions temporarily so depth re-ordering doesn't fly back across screen
  cards.forEach((card) => {
    card.style.transition = "none";
  });

  cards.forEach((card, idx) => {
    let depth = (idx - currentArcIndex + totalArcCards) % totalArcCards;
    card.setAttribute("data-depth", depth);
    card.style.removeProperty("transform");
    card.style.removeProperty("opacity");
  });

  if (deck) void deck.offsetHeight; // Force layout reflow before restoring transitions

  requestAnimationFrame(() => {
    cards.forEach((card) => {
      card.style.transition = "";
    });
  });

  if (counter) {
    const activeNum = String(currentArcIndex + 1).padStart(2, "0");
    const nextNum = String(((currentArcIndex + 1) % totalArcCards) + 1).padStart(2, "0");
    const totalNum = String(totalArcCards).padStart(2, "0");
    counter.innerHTML = `${activeNum} / ${totalNum} <span class="arr">→</span> ${nextNum} / ${totalNum}`;
  }
}

function animateArcThrow(direction, callback) {
  const deck = document.getElementById("projectsArcDeck");
  if (!deck) {
    if (callback) callback();
    return;
  }
  const topCard = deck.querySelector('.mobile-arc-card[data-depth="0"]');

  if (!topCard) {
    if (callback) callback();
    return;
  }

  isArcAnimating = true;
  // Force reflow to ensure any prior inline styles are flushed
  void topCard.offsetHeight;
  topCard.style.transition = "transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.16s ease";
  const throwX = direction === "next" ? 280 : -280;
  const throwRot = direction === "next" ? 14 : -14;
  topCard.style.transform = `translate3d(${throwX}px, -30px, 0px) rotate(${throwRot}deg)`;
  topCard.style.opacity = "0";

  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    topCard.removeEventListener("transitionend", onTe);
    clearTimeout(safetyTimer);
    topCard.style.transition = "none";
    if (callback) callback();
    isArcAnimating = false;
  };
  // transitionend is authoritative (fires when the throw actually finishes);
  // the timer is only a safety net so a missed event can never wedge the deck.
  const onTe = () => settle();
  topCard.addEventListener("transitionend", onTe, { once: true });
  const safetyTimer = setTimeout(settle, 250);
}

// Queue-based move so rapid taps are never dropped and never overlap:
// clicks during a throw are recorded and replayed immediately after it ends.
let arcQueue = [];
let arcQueueRunning = false;

function pumpArcQueue() {
  if (isArcAnimating) {
    // A gesture throw is in flight; wait for it to finish before replaying
    setTimeout(pumpArcQueue, 60);
    return;
  }
  const dir = arcQueue.shift();
  if (!dir) {
    arcQueueRunning = false;
    return;
  }
  animateArcThrow(dir, () => {
    if (dir === "next") {
      currentArcIndex = (currentArcIndex + 1) % totalArcCards;
    } else {
      currentArcIndex = (currentArcIndex - 1 + totalArcCards) % totalArcCards;
    }
    updateArcDeckStack();
    // Yield one frame so the CSS transitions restored by updateArcDeckStack
    // are in place before the next queued throw starts
    requestAnimationFrame(pumpArcQueue);
  });
}

function queueArcMove(direction) {
  // Only allow 1 queued move to prevent excessive stacking from rapid taps
  if (arcQueue.length < 2) arcQueue.push(direction);
  if (arcQueueRunning) return;
  arcQueueRunning = true;
  pumpArcQueue();
}

window.nextProjectsArcCard = function () {
  queueArcMove("next");
};

window.prevProjectsArcCard = function () {
  queueArcMove("prev");
};

function initProjectsArcDeckGesture() {
  const deck = document.getElementById("projectsArcDeck");
  if (!deck) return;

  let startX = 0, startY = 0, currentX = 0, currentY = 0;
  let startTime = 0;
  let isDragging = false;
  let animFrameId = null;

  const getTopCard = () => deck.querySelector('.mobile-arc-card[data-depth="0"]');

  const onStart = (e) => {
    if (isArcAnimating || arcQueueRunning) return;
    const topCard = getTopCard();
    if (!topCard) return;

    isDragging = true;
    isLockedHorizontal = false;
    isLockedVertical = false;
    const pt = e.touches ? e.touches[0] : e;
    startX = pt.clientX;
    startY = pt.clientY;
    startTime = Date.now();
    currentX = 0;
    currentY = 0;
    topCard.style.transition = "none";
  };

  let isLockedHorizontal = false;
  let isLockedVertical = false;

  const onMove = (e) => {
    if (!isDragging) return;
    const topCard = getTopCard();
    if (!topCard) return;

    const pt = e.touches ? e.touches[0] : e;
    const deltaX = pt.clientX - startX;
    const deltaY = pt.clientY - startY;

    if (!isLockedHorizontal && !isLockedVertical) {
      if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          isLockedHorizontal = true;
        } else {
          isLockedVertical = true;
          isDragging = false;
          topCard.style.transition = "transform 0.2s ease";
          topCard.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
          return;
        }
      } else {
        return;
      }
    }

    if (isLockedVertical) return;

    if (e.cancelable) {
      e.preventDefault();
    }

    currentX = deltaX;
    currentY = deltaY * 0.4;

    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = requestAnimationFrame(() => {
      if (!isDragging) return;
      const rot = currentX * 0.07;
      topCard.style.transform = `translate3d(${currentX}px, ${currentY}px, 0px) rotate(${rot}deg)`;
    });
  };

  const onEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);

    const topCard = getTopCard();
    if (!topCard) return;

    const elapsed = Date.now() - startTime;
    const velocity = Math.abs(currentX) / Math.max(elapsed, 1) * 1000; // px/s
    const dist = Math.hypot(currentX, currentY);

    // Accept swipe if: sufficient distance, OR fast enough flick
    if (dist > 40 || Math.abs(currentX) > 45 || velocity > 400) {
      const dir = currentX >= 0 ? "next" : "prev";
      const throwX = currentX !== 0 ? (currentX > 0 ? 280 : -280) : 280;
      const throwY = currentY < 0 ? currentY - 30 : 20;
      const throwRot = currentX * 0.1 || (dir === "next" ? 12 : -12);

      topCard.style.transition = "transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.16s ease";
      topCard.style.transform = `translate3d(${throwX}px, ${throwY}px, 0px) rotate(${throwRot}deg)`;
      topCard.style.opacity = "0";

      isArcAnimating = true;
      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        topCard.style.transition = "none";
        if (dir === "next") {
          currentArcIndex = (currentArcIndex + 1) % totalArcCards;
        } else {
          currentArcIndex = (currentArcIndex - 1 + totalArcCards) % totalArcCards;
        }
        updateArcDeckStack();
        topCard.removeEventListener("transitionend", onFe);
        clearTimeout(safetyTimer);
        isArcAnimating = false;
      };
      function onFe(ev) {
        if (ev.target !== topCard) return;
        commit();
      }
      topCard.addEventListener("transitionend", onFe, { once: true });
      // Safety net: never leave the deck locked if the event is missed
      const safetyTimer = setTimeout(commit, 240);
    } else {
      topCard.style.transition = "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)";
      topCard.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    }

    startX = startY = currentX = currentY = 0;
  };

  const onCancel = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    const topCard = getTopCard();
    if (!topCard) return;
    topCard.style.transition = "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)";
    topCard.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    startX = startY = currentX = currentY = 0;
  };

  deck.addEventListener("touchstart", onStart, { passive: true });
  deck.addEventListener("touchmove", onMove, { passive: false });
  deck.addEventListener("touchend", onEnd);
  deck.addEventListener("touchcancel", onCancel);
  deck.addEventListener("pointercancel", onCancel);

  deck.addEventListener("mousedown", onStart);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onEnd);
}

// --- ENGINE 2: SKILLS & EXPERTISE (Tinder Velocity Tilt-Swipe) ---
let currentSkillIndex = 0;
const totalSkillCards = 3;
let isSkillAnimating = false;

window.switchSkillsCard = function (idx) {
  if (currentSkillIndex === idx) return;

  const cards = Array.from(document.querySelectorAll(".mobile-tilt-card"));
  const tabs = Array.from(document.querySelectorAll(".skill-tab-pill"));
  if (!cards.length) return;

  // 1. Instant tab pill active indicator (eliminates perceived tap lag)
  tabs.forEach((tab, i) => {
    tab.classList.toggle("active", i === idx);
    tab.setAttribute("aria-pressed", String(i === idx));
  });

  const prevIdx = currentSkillIndex;
  currentSkillIndex = idx;

  const outgoingCard = cards[prevIdx];
  const incomingCard = cards[idx];

  if (!outgoingCard || !incomingCard) {
    cards.forEach((c, i) => c.classList.toggle("active", i === idx));
    return;
  }

  isSkillAnimating = true;
  const dir = idx > prevIdx ? 1 : -1;

  // Animate outgoing card
  outgoingCard.style.transition = "transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease";
  outgoingCard.style.transform = `translate3d(${dir * -140}px, 0, 0) rotate(${dir * -8}deg)`;
  outgoingCard.style.opacity = "0";

  // Prepare incoming card
  incomingCard.classList.add("active");
  incomingCard.style.transition = "none";
  incomingCard.style.transform = `translate3d(${dir * 120}px, 0, 0) rotate(${dir * 8}deg)`;
  incomingCard.style.opacity = "0";

  // Force reflow
  void incomingCard.offsetHeight;

  // Animate incoming card into center
  incomingCard.style.transition = "transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease";
  incomingCard.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
  incomingCard.style.opacity = "1";

  setTimeout(() => {
    outgoingCard.classList.remove("active");
    outgoingCard.style.transition = "";
    outgoingCard.style.transform = "";
    outgoingCard.style.opacity = "";
    incomingCard.style.transition = "";
    incomingCard.style.transform = "";
    incomingCard.style.opacity = "";
    isSkillAnimating = false;
  }, 250);
};

function initSkillsTiltSwipeGesture() {
  const deck = document.getElementById("skillsTiltDeck");
  if (!deck) return;

  let startX = 0, startY = 0, currentX = 0, currentY = 0;
  let startTime = 0;
  let isDragging = false;
  let animFrameId = null;
  const glowLeft = document.getElementById("skillsGlowLeft");
  const glowRight = document.getElementById("skillsGlowRight");

  let isLockedHorizontal = false;
  let isLockedVertical = false;

  const getActiveCard = () => deck.querySelector(".mobile-tilt-card.active") || deck.querySelector(".mobile-tilt-card");

  const onStart = (e) => {
    if (isSkillAnimating) return;
    const card = getActiveCard();
    if (!card) return;

    isDragging = true;
    isLockedHorizontal = false;
    isLockedVertical = false;
    const pt = e.touches ? e.touches[0] : e;
    startX = pt.clientX;
    startY = pt.clientY;
    startTime = Date.now();
    currentX = 0;
    currentY = 0;
    card.style.transition = "none";
  };

  const onMove = (e) => {
    if (!isDragging) return;
    const card = getActiveCard();
    if (!card) return;

    const pt = e.touches ? e.touches[0] : e;
    const deltaX = pt.clientX - startX;
    const deltaY = pt.clientY - startY;

    if (!isLockedHorizontal && !isLockedVertical) {
      if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
          isLockedHorizontal = true;
        } else {
          isLockedVertical = true;
          isDragging = false;
          card.style.transition = "transform 0.2s ease";
          card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
          return;
        }
      } else {
        return;
      }
    }

    if (isLockedVertical) return;

    if (e.cancelable) {
      e.preventDefault();
    }

    currentX = deltaX;

    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = requestAnimationFrame(() => {
      if (!isDragging) return;
      const rot = currentX * 0.07;
      card.style.transform = `translate3d(${currentX}px, 0, 0) rotate(${rot}deg)`;

      if (glowLeft && glowRight) {
        // Dragging left (negative deltaX) advances to NEXT card -> highlight right glow (NEXT)
        // Dragging right (positive deltaX) goes back to PREV card -> highlight left glow (PREV)
        glowLeft.classList.toggle("active", currentX > 20);
        glowRight.classList.toggle("active", currentX < -20);
      }
    });
  };

  const onEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);

    const card = getActiveCard();
    if (!card) return;

    if (glowLeft && glowRight) {
      glowLeft.classList.remove("active");
      glowRight.classList.remove("active");
    }

    const elapsed = Date.now() - startTime;
    const velocity = Math.abs(currentX) / Math.max(elapsed, 1) * 1000; // px/sec

    // Responsive threshold: 45px drag OR fast flick (>320px/s)
    if (Math.abs(currentX) > 45 || velocity > 320) {
      const isNext = currentX < 0;
      const nextIdx = isNext
        ? (currentSkillIndex + 1) % totalSkillCards
        : (currentSkillIndex - 1 + totalSkillCards) % totalSkillCards;

      const throwDir = isNext ? -1 : 1;
      card.style.transition = "transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.16s ease";
      card.style.transform = `translate3d(${throwDir * 320}px, 0, 0) rotate(${throwDir * 18}deg)`;
      card.style.opacity = "0";

      isSkillAnimating = true;
      setTimeout(() => {
        const cards = Array.from(document.querySelectorAll(".mobile-tilt-card"));
        const tabs = Array.from(document.querySelectorAll(".skill-tab-pill"));
        currentSkillIndex = nextIdx;

        tabs.forEach((tab, i) => {
          tab.classList.toggle("active", i === nextIdx);
          tab.setAttribute("aria-pressed", String(i === nextIdx));
        });

        const incoming = cards[nextIdx];
        if (incoming) {
          incoming.classList.add("active");
          incoming.style.transition = "none";
          incoming.style.transform = `translate3d(${throwDir * -100}px, 0, 0) rotate(${throwDir * -6}deg)`;
          incoming.style.opacity = "0";
          void incoming.offsetHeight;
          incoming.style.transition = "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease";
          incoming.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
          incoming.style.opacity = "1";
        }

        cards.forEach((c, i) => {
          if (i !== nextIdx) {
            c.classList.remove("active");
            c.style.transition = "none";
            c.style.transform = "";
            c.style.opacity = "";
          }
        });

        setTimeout(() => {
          if (incoming) {
            incoming.style.transition = "";
            incoming.style.transform = "";
            incoming.style.opacity = "";
          }
          isSkillAnimating = false;
        }, 230);
      }, 180);
    } else {
      card.style.transition = "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)";
      card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    }

    startX = startY = currentX = currentY = 0;
  };

  const onCancel = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    const card = getActiveCard();
    if (!card) return;
    if (glowLeft && glowRight) {
      glowLeft.classList.remove("active");
      glowRight.classList.remove("active");
    }
    card.style.transition = "transform 0.2s ease";
    card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    startX = startY = currentX = currentY = 0;
  };

  deck.addEventListener("touchstart", onStart, { passive: true });
  deck.addEventListener("touchmove", onMove, { passive: false });
  deck.addEventListener("touchend", onEnd);
  deck.addEventListener("touchcancel", onCancel);
  deck.addEventListener("pointercancel", onCancel);

  deck.addEventListener("mousedown", onStart);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onEnd);
}

// --- ENGINE 3: KEY STRENGTHS (Vertical Rolodex Reel) ---
let currentReelIndex = 0;
const totalReelCards = 6;
let isReelAnimating = false;

function updateStrengthsReelStack() {
  const cards = document.querySelectorAll(".mobile-reel-card");
  const counter = document.getElementById("strengthsReelCounter");
  const fill = document.getElementById("reelProgressFill");
  if (!cards.length) return;

  cards.forEach((card, idx) => {
    card.classList.remove("active", "prev-card", "next-card", "hidden-card");
    card.style.transform = "";
    card.style.opacity = "";

    if (idx === currentReelIndex) {
      card.classList.add("active");
    } else if (idx === (currentReelIndex - 1 + totalReelCards) % totalReelCards && currentReelIndex > 0) {
      card.classList.add("prev-card");
    } else if (idx === (currentReelIndex + 1) % totalReelCards) {
      card.classList.add("next-card");
    } else {
      card.classList.add("hidden-card");
    }
  });

  if (counter) {
    counter.innerText = `${currentReelIndex + 1} / ${totalReelCards} STRENGTHS`;
  }
  if (fill) {
    fill.style.width = `${((currentReelIndex + 1) / totalReelCards) * 100}%`;
  }
}

window.nextStrengthsReel = function () {
  reelPending = 1;
  pumpReelQueue();
};

window.prevStrengthsReel = function () {
  reelPending = -1;
  pumpReelQueue();
};

let reelPending = 0;

function pumpReelQueue() {
  if (isReelAnimating) return;
  const dir = reelPending;
  if (!dir) return;
  reelPending = 0;

  if (dir > 0) {
    const activeCard = document.querySelector(".mobile-reel-card.active");
    if (activeCard) {
      isReelAnimating = true;
      activeCard.style.transition = "transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.18s ease";
      activeCard.style.transform = "translateY(-100%) scale(0.9)";
      activeCard.style.opacity = "0";

      setTimeout(() => {
        activeCard.style.transition = "none";
        currentReelIndex = (currentReelIndex + 1) % totalReelCards;
        updateStrengthsReelStack();
        requestAnimationFrame(() => {
          activeCard.style.transition = "";
          isReelAnimating = false;
          pumpReelQueue();
        });
      }, 200);
    } else {
      currentReelIndex = (currentReelIndex + 1) % totalReelCards;
      updateStrengthsReelStack();
    }
  } else {
    const prevIdx = (currentReelIndex - 1 + totalReelCards) % totalReelCards;
    const cards = document.querySelectorAll(".mobile-reel-card");
    const prevCard = cards[prevIdx];

    if (prevCard) {
      isReelAnimating = true;
      prevCard.style.transition = "none";
      prevCard.style.transform = "translateY(-100%) scale(0.9)";
      prevCard.style.opacity = "0";
      prevCard.classList.remove("hidden-card", "next-card");
      prevCard.style.zIndex = "15";

      requestAnimationFrame(() => {
        prevCard.style.transition = "transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.18s ease";
        prevCard.style.transform = "translateY(0px) scale(1)";
        prevCard.style.opacity = "1";
      });

      setTimeout(() => {
        prevCard.style.transition = "none";
        prevCard.style.zIndex = "";
        currentReelIndex = prevIdx;
        updateStrengthsReelStack();
        requestAnimationFrame(() => {
          prevCard.style.transition = "";
          isReelAnimating = false;
          pumpReelQueue();
        });
      }, 200);
    } else {
      currentReelIndex = prevIdx;
      updateStrengthsReelStack();
    }
  }
}

function initStrengthsRolodexGesture() {
  const deck = document.getElementById("strengthsRolodexDeck");
  if (!deck) return;

  let startX = 0, startY = 0, currentY = 0, isDragging = false;
  let animFrameId = null;

  const onStart = (e) => {
    if (isReelAnimating) return;
    isDragging = true;
    const pt = e.touches ? e.touches[0] : e;
    startX = pt.clientX;
    startY = pt.clientY;
    currentY = 0;
  };

  const onMove = (e) => {
    if (!isDragging) return;
    const pt = e.touches ? e.touches[0] : e;
    const deltaX = pt.clientX - startX;
    const deltaY = pt.clientY - startY;

    if (e.cancelable && Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 10) {
      e.preventDefault();
    }

    currentY = deltaY;

    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = requestAnimationFrame(() => {
      if (!isDragging) return;
      const activeCard = deck.querySelector(".mobile-reel-card.active");
      if (activeCard) {
        activeCard.style.transition = "none";
        const rot = (currentY / 200) * -20;
        activeCard.style.transform = `translate3d(0, ${currentY}px, 0) rotateX(${rot}deg)`;
      }
    });
  };

  const onEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);

    const activeCard = deck.querySelector(".mobile-reel-card.active");

    if (currentY < -45) {
      if (activeCard) {
        activeCard.style.transition = "transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.18s ease";
        activeCard.style.transform = "translateY(-120%) rotateX(-30deg) scale(0.9)";
        activeCard.style.opacity = "0";

        isReelAnimating = true;
        setTimeout(() => {
          activeCard.style.transition = "none";
          currentReelIndex = (currentReelIndex + 1) % totalReelCards;
          updateStrengthsReelStack();
          requestAnimationFrame(() => {
            activeCard.style.transition = "";
          });
          isReelAnimating = false;
        }, 200);
      } else {
        nextStrengthsReel();
      }
    } else if (currentY > 45) {
      if (activeCard) {
        activeCard.style.transition = "transform 0.35s ease";
        activeCard.style.transform = "translateY(0px) rotateX(0deg)";
      }
      prevStrengthsReel();
    } else {
      if (activeCard) {
        activeCard.style.transition = "transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)";
        activeCard.style.transform = "translateY(0px) rotateX(0deg) scale(1)";
      }
    }

    startX = startY = currentY = 0;
  };

  const onCancel = () => {
    if (!isDragging) return;
    isDragging = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    const activeCard = deck.querySelector(".mobile-reel-card.active");
    if (activeCard) {
      activeCard.style.transition = "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)";
      activeCard.style.transform = "translateY(0px) rotateX(0deg) scale(1)";
    }
    startX = startY = currentY = 0;
  };

  deck.addEventListener("touchstart", onStart, { passive: true });
  deck.addEventListener("touchmove", onMove, { passive: false });
  deck.addEventListener("touchend", onEnd);
  deck.addEventListener("touchcancel", onCancel);
  deck.addEventListener("pointercancel", onCancel);

  deck.addEventListener("mousedown", onStart);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onEnd);
}

function initMobileCardSwipeEngines() {
  updateArcDeckStack();
  initProjectsArcDeckGesture();

  switchSkillsCard(0);
  initSkillsTiltSwipeGesture();

  updateStrengthsReelStack();
  initStrengthsRolodexGesture();
}

// One-click email copy pill for closing poster contact section
window.copyContactEmail = (btn) => {
  const email = "nitishkashyapr4@gmail.com";
  const statusEl = btn ? btn.querySelector(".ed-copy-status") : null;
  const markCopied = () => {
    if (statusEl) statusEl.textContent = "Copied ✓";
    if (btn) btn.classList.add("is-copied");
    setTimeout(() => {
      if (statusEl) statusEl.textContent = "Copy";
      if (btn) btn.classList.remove("is-copied");
    }, 2200);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(email).then(markCopied).catch(markCopied);
  } else {
    const ta = document.createElement("textarea");
    ta.value = email;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    markCopied();
  }
};

// Keep hero scene indicator pill synced with active theme scene
(function syncHeroScenePill() {
  const update = () => {
    const el = document.getElementById("heroActiveSceneName");
    if (!el) return;
    const t = document.documentElement.getAttribute("data-theme") || "dark";
    const s = (window.THEME_SCENE_NAMES && window.THEME_SCENE_NAMES[t]) || t;
    el.textContent = s;
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", update, { once: true });
  } else {
    update();
  }
  new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();

// Executive Monograph Enhancements:
// 1. Orvante-style scroll-linked manifesto word reveal (passive rAF, reduced-motion safe)
// 2. Hero entrance .is-in release so animations never clash with hover/parallax
// 3. Subtle desktop portrait parallax
(function initMonographMotion() {
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMotionPaused = () => prefersReduced || document.documentElement.getAttribute("data-motion") === "paused";

  const setupHeroRelease = () => {
    const heroCopy = document.querySelector(".mono-hero-copy");
    const portraitFrame = document.querySelector(".mono-portrait-frame");
    const release = () => {
      if (heroCopy) heroCopy.classList.add("is-in");
      if (portraitFrame) portraitFrame.classList.add("is-in");
    };
    if (isMotionPaused()) {
      release();
    } else {
      setTimeout(release, 1650);
    }
  };

  const setupManifestoReveal = () => {
    const block = document.querySelector("[data-manifesto-reveal]");
    if (!block) return;

    const rawText = (block.textContent || "").replace(/\s+/g, " ").trim();
    if (!rawText) return;
    const words = rawText.split(" ");
    block.innerHTML = words
      .map((w) => `<span class="manifesto-word">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</span>`)
      .join(" ");

    const spans = Array.from(block.querySelectorAll(".manifesto-word"));
    if (!spans.length) return;

    const lightAll = () => {
      spans.forEach((s) => {
        s.style.opacity = "1";
        s.classList.add("is-lit");
      });
    };

    if (isMotionPaused()) {
      lightAll();
      return;
    }

    let rafId = null;
    const update = () => {
      rafId = null;
      if (isMotionPaused()) {
        lightAll();
        return;
      }
      const rect = block.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const startY = vh * 0.94;
      const endY = vh * 0.52;
      const progress = Math.max(0, Math.min(1, (startY - rect.top) / Math.max(1, startY - endY)));
      const total = spans.length;
      const feather = 2.8;

      for (let i = 0; i < total; i++) {
        const wordPos = i / Math.max(1, total - 1);
        const lit = Math.max(0, Math.min(1, (progress * (total + feather) - i) / feather));
        const op = wordPos <= 1 ? (0.42 + 0.58 * lit) : 1;
        spans[i].style.opacity = op.toFixed(3);
      }
    };

    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    new MutationObserver(schedule).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"]
    });
  };

  const setupPortraitParallax = () => {
    const col = document.querySelector(".mono-hero-portrait-col");
    if (!col || isMotionPaused()) return;
    if (window.matchMedia && !window.matchMedia("(min-width: 941px)").matches) return;

    let rafId = null;
    const update = () => {
      rafId = null;
      if (isMotionPaused() || window.innerWidth <= 940) {
        col.style.transform = "";
        return;
      }
      const y = Math.min(28, Math.max(-28, (window.scrollY || 0) * 0.05));
      col.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    };
    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
  };

  const init = () => {
    setupHeroRelease();
    setupManifestoReveal();
    setupPortraitParallax();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

// Guarantee smooth scroll to section hash on initial load or back navigation
window.addEventListener("load", () => {
  if (window.location.hash) {
    const targetEl = document.querySelector(window.location.hash);
    if (targetEl) {
      setTimeout(() => {
        targetEl.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }
});

// 13-Theme Signature Cursive Writer:
// Loads the active theme's unique cursive font and replays a fast left-to-right
// slanted fountain-pen writing animation on initial load & every theme switch.
(function initThemeSignatureWriter() {
  const THEME_SIGNATURE_FONTS = {
    dark: { family: "Great Vibes", weight: "400" },
    light: { family: "Parisienne", weight: "400" },
    ocean: { family: "Alex Brush", weight: "400" },
    sunrise: { family: "Sacramento", weight: "400" },
    lavender: { family: "Pinyon Script", weight: "400" },
    bloom: { family: "MonteCarlo", weight: "400" },
    forge: { family: "Kaushan Script", weight: "400" },
    breeze: { family: "Niconne", weight: "400" },
    slate: { family: "Bad Script", weight: "400" },
    meadow: { family: "Style Script", weight: "400" },
    dune: { family: "Marck Script", weight: "400" },
    platinum: { family: "Petit Formal Script", weight: "400" },
    sage: { family: "Satisfy", weight: "400" }
  };

  const prefersReduced = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let runToken = 0;
  let clearTimer = null;
  let lastTheme = null;
  let contactWrittenOnce = false;

  const waitForThemeFont = (theme) => {
    const spec = THEME_SIGNATURE_FONTS[theme] || THEME_SIGNATURE_FONTS.light;
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const loadPromise = document.fonts
      .load(`${spec.weight} 64px "${spec.family}"`, "Nitish Kashyap R Let's talk.")
      .catch(() => {});
    const cap = new Promise((resolve) => setTimeout(resolve, 320));
    return Promise.race([loadPromise, cap]);
  };

  const isInViewport = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    return r.bottom > 0 && r.top < vh;
  };

  const playWriting = (includeContact) => {
    const heroLines = Array.from(document.querySelectorAll(".mono-hero-title .hero-line-inner"));
    const contactEl = document.querySelector(".ed-contact-headline");
    const theme = document.documentElement.getAttribute("data-theme") || "dark";

    if (!heroLines.length && !contactEl) return;

    const myToken = ++runToken;
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = null;
    }

    if (prefersReduced()) {
      heroLines.forEach((el) => el.classList.remove("is-writing", "is-writing-prep"));
      if (contactEl) contactEl.classList.remove("is-writing", "is-writing-prep");
      return;
    }

    // Hold cleanly while incoming font resolves (capped at 320ms so never blank)
    heroLines.forEach((el) => {
      el.classList.remove("is-writing");
      el.classList.add("is-writing-prep");
    });
    const animateContact = Boolean(includeContact && contactEl && isInViewport(contactEl));
    if (animateContact) {
      contactEl.classList.remove("is-writing");
      contactEl.classList.add("is-writing-prep");
    }

    waitForThemeFont(theme).then(() => {
      if (myToken !== runToken) return;
      requestAnimationFrame(() => {
        if (myToken !== runToken) return;
        requestAnimationFrame(() => {
          if (myToken !== runToken) return;
          heroLines.forEach((el) => {
            el.classList.remove("is-writing-prep");
            el.classList.add("is-writing");
          });
          if (animateContact) {
            contactEl.classList.remove("is-writing-prep");
            contactEl.classList.add("is-writing");
          }
          // Release mask-image cleanly once the fast signature completes (~1160ms)
          clearTimer = setTimeout(() => {
            if (myToken !== runToken) return;
            heroLines.forEach((el) => el.classList.remove("is-writing", "is-writing-prep"));
            if (contactEl) contactEl.classList.remove("is-writing", "is-writing-prep");
          }, 1360);
        });
      });
    });
  };

  const setup = () => {
    lastTheme = document.documentElement.getAttribute("data-theme") || "dark";
    playWriting(false);

    // Trigger "Let's talk." handwriting once on scroll-in
    const contactEl = document.querySelector(".ed-contact-headline");
    if (contactEl && "IntersectionObserver" in window && !prefersReduced()) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && !contactWrittenOnce) {
              contactWrittenOnce = true;
              const t = document.documentElement.getAttribute("data-theme") || "dark";
              waitForThemeFont(t).then(() => {
                contactEl.classList.remove("is-writing", "is-writing-prep");
                requestAnimationFrame(() => {
                  contactEl.classList.add("is-writing");
                  setTimeout(() => contactEl.classList.remove("is-writing"), 820);
                });
              });
              io.disconnect();
            }
          }
        },
        { threshold: 0.25 }
      );
      io.observe(contactEl);
    }

    // Watch EVERY data-theme change (button click, picker, midnight switch)
    new MutationObserver(() => {
      const nextTheme = document.documentElement.getAttribute("data-theme") || "dark";
      if (nextTheme === lastTheme) return;
      lastTheme = nextTheme;
      playWriting(true);
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup, { once: true });
  } else {
    setup();
  }
})();

