/*
 * Living ASCII Studio Engine
 * --------------------------
 * Converts any local image/selfie into an animated, interactive ASCII portrait:
 * camera pull-back reveal, scramble decoding, breathing, strand-based hair wind,
 * flyaway hair wisps, blinking & cursor-tracking eyes, cursor ripples, shockwaves,
 * drifting ASCII backdrop, bloom glow, vignette, and film grain.
 */
window.AsciiEngineBootstrap = function AsciiEngineBootstrap() {
  "use strict";

  const RAMPS = {
    classic: "  .:-~=+*?!7%8@0",
    dense: "  .,:;irsXA253hMHGS#9B&@",
    binary: "  ..01",
    minimal: "  .:oO@"
  };
  const BG_RAMP = " .,:;~-";
  const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%@$&01";
  const FONT = "'Courier New', ui-monospace, Menlo, Consolas, monospace";
  const CHAR_ASPECT = 0.6;
  const REVEAL_SECONDS = 3.0;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.getElementById("portrait");
  const ctx = canvas.getContext("2d");

  const config = {
    theme: "dark",       // "dark" | "paper" | "matrix" | "amber" | "cyber" | "editorial"
    rampKey: "classic",  // "classic" | "dense" | "binary" | "minimal" | "custom"
    customChars: "0123456789",
    customMode: "pattern", // "pattern" | "ramp"
    bgMode: "auto",      // "auto" | "full"
    bgThreshold: 0.80,   // 0.50 .. 0.96
    charSize: 9.5,
    bloomAlpha: 0.60,
    windStrength: 1.0,
    contrast: 1.6
  };

  let settings = {
    eyes: [],
    face: { x: 0.5, y: 0.42, w: 0.20, h: 0.25 },
    wind: { x: 1, y: -0.15 },
    body: []
  };

  let currentSrc = "";
  let image = null;
  let cells = [];
  let grid = [];
  let eyes = [];
  let cols = 0, rows = 0, cellW = 0, cellH = 0, offsetX = 0, offsetY = 0;
  let stage = { x: 0, y: 0, w: 0, h: 0 };
  let bg = { cols: 0, rows: 0, w: 0, h: 0, skip: null };
  let mouseRadius = 180;
  let grain = null;
  let startTime = performance.now();
  let debug = false;

  // Calibration state
  let calib = null; // { pts: [[nx, ny]...], onProgress: fn }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
  const gaze = { x: 0, y: 0 };
  const ripples = [];
  const dust = Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    s: 0.2 + Math.random() * 0.8,
    p: Math.random() * 6.28
  }));

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const hash = (a, b, c = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const pointInPoly = (x, y, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  function build() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stage = { x: 0, y: 0, w: W, h: H };
    if (!image) return;

    const imgAspect = image.width / image.height;
    const portraitH = W >= H
      ? stage.h * (imgAspect > 1 ? 0.96 : 1.06)
      : Math.min(stage.h * 0.88, (stage.w * 0.94) / imgAspect);

    rows = clamp(Math.round(portraitH / config.charSize), 36, 155);
    cols = Math.max(20, Math.round((rows * imgAspect) / CHAR_ASPECT));
    cellH = portraitH / rows;
    cellW = cellH * CHAR_ASPECT;
    offsetX = stage.x + (stage.w - cols * cellW) / 2;
    offsetY = W >= H ? stage.y + stage.h * 0.04 : stage.y + (stage.h - rows * cellH) / 2;
    mouseRadius = Math.max(100, stage.h * 0.16);

    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingQuality = "high";
    octx.drawImage(image, 0, 0, cols, rows);
    const px = octx.getImageData(0, 0, cols, rows).data;

    const lumAt = (c, r) => {
      const j = (clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)) * 4;
      return (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
    };
    const localMean = (c, r) => {
      let sum = 0, n = 0;
      for (let y = r - 2; y <= r + 2; y++) {
        for (let x = c - 4; x <= c + 4; x++) {
          sum += lumAt(x, y);
          n++;
        }
      }
      return sum / n;
    };

    const bgMask = new Uint8Array(cols * rows);
    if (config.bgMode === "auto") {
      const thresh = config.bgThreshold;
      const isBackdrop = (c, r) => {
        const j = (r * cols + c) * 4;
        if (px[j + 3] < 200) return true;
        const sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
        return lumAt(c, r) > thresh && sat < 36;
      };
      const stack = [];
      for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
      for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);
      while (stack.length) {
        const r = stack.pop(), c = stack.pop();
        if (c < 0 || r < 0 || c >= cols || r >= rows || bgMask[r * cols + c] || !isBackdrop(c, r)) continue;
        bgMask[r * cols + c] = 1;
        stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
      }
    } else {
      // Full-frame mode only removes truly transparent pixels
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (px[(r * cols + c) * 4 + 3] < 140) bgMask[r * cols + c] = 1;
        }
      }
    }

    const bgAt = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c]);

    const face = settings.face || { x: 0.5, y: 0.42, w: 0.20, h: 0.25 };
    const fcx = face.x * cols;
    const fcy = face.y * rows;
    cells = [];
    grid = Array.from({ length: rows }, () => new Array(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        if (config.bgMode === "auto") {
          if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) continue;
        } else if (bgMask[r * cols + c]) {
          continue;
        }

        const R = px[i], G = px[i + 1], B = px[i + 2];
        const base = lumAt(c, r);
        const detail = base - localMean(c, r);
        const lum = clamp(base + detail * config.contrast, 0, 1);

        const cell = { c, r, R, G, B, lum };
        const fd = Math.hypot((c - fcx) / (face.w * cols), (r - fcy) / (face.h * rows));
        const onBody = (settings.body || []).some((poly) => pointInPoly(c / cols, r / rows, poly));
        cell.hair = fd > 1 && lum < 0.35 && !onBody
          ? clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - face.h * rows, rows * 0.72, r)
          : 0;
        cell.body = r / rows;
        cell.delay = 0.25 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.1) + hash(c, r) * 0.55;
        cell.seed = hash(r, c, 7);

        if (cell.hair) {
          const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
          cell.sPhase = hash(strand, 1) * 6.283;
          cell.sSpeed = 0.6 + hash(strand, 2) * 0.8;
          cell.strand = strand;
          cell.windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
        }
        cells.push(cell);
        grid[r][c] = cell;
      }
    }

    // Backdrop grid
    bg.h = cellH * 2;
    bg.w = bg.h * CHAR_ASPECT;
    bg.cols = Math.ceil(stage.w / bg.w);
    bg.rows = Math.ceil(stage.h / bg.h);
    bg.skip = new Uint8Array(bg.cols * bg.rows);
    for (let r = 0; r < bg.rows; r++) {
      for (let c = 0; c < bg.cols; c++) {
        const gc = Math.floor((stage.x + (c + 0.5) * bg.w - offsetX) / cellW);
        const gr = Math.floor((stage.y + (r + 0.5) * bg.h - offsetY) / cellH);
        if (grid[gr] && grid[gr][gc]) bg.skip[r * bg.cols + c] = 1;
      }
    }

    // Contrast stretch (3% to 97%)
    if (cells.length > 20) {
      const sorted = cells.map((k) => k.lum).sort((a, b) => a - b);
      const lo = sorted[Math.floor(sorted.length * 0.03)] || 0;
      const hi = sorted[Math.floor(sorted.length * 0.97)] || 1;
      for (const k of cells) k.lum = clamp((k.lum - lo) / (hi - lo || 1), 0, 1);
    }

    // Edge feathering
    const FEATHER = Math.round(58 / cellH);
    const dist = new Float32Array(cols * rows).fill(FEATHER);
    const queue = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (bgMask[i]) {
          dist[i] = 0;
          queue.push(i);
        } else {
          const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
          if (edge < FEATHER) {
            dist[i] = edge;
            queue.push(i);
          }
        }
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], c = i % cols, r = (i / cols) | 0, d = dist[i] + 1;
      if (d >= FEATHER) continue;
      for (const j of [
        c > 0 ? i - 1 : -1,
        c < cols - 1 ? i + 1 : -1,
        r > 0 ? i - cols : -1,
        r < rows - 1 ? i + cols : -1
      ]) {
        if (j >= 0 && dist[j] > d) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }
    for (const k of cells) {
      const f = smooth(0, FEATHER, dist[k.r * cols + k.c]);
      k.fade = f;
      if (k.hair) {
        const loose = f < 0.9;
        const active = hash(k.strand, 4) > 0.72 || (loose && hash(k.strand, 5) > 0.35);
        k.sAmp = active ? (0.65 + hash(k.strand, 3) * 0.9) * (0.3 + 0.7 * k.windSide) : 0.08;
      }
    }

    if (config.bgMode === "auto") addFlyaways();
    applyTheme();
    buildEyes();
  }

  function addFlyaways() {
    const SUB = 4, w = cols * SUB, h = rows * SUB;
    const hi = document.createElement("canvas");
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext("2d", { willReadFrequently: true });
    hctx.drawImage(image, 0, 0, w, h);
    const d = hctx.getImageData(0, 0, w, h).data;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < config.bgThreshold) dark[i] = 1;
    }
    const face = settings.face || { x: 0.5 };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) continue;
        let touching = false;
        for (let y = r - 1; y <= r + 1 && !touching; y++) {
          for (let x = c - 1; x <= c + 1; x++) {
            if (grid[y] && grid[y][x]) { touching = true; break; }
          }
        }
        if (touching) continue;

        let n = 0, R = 0, G = 0, B = 0;
        for (let y = r * SUB; y < (r + 1) * SUB; y++) {
          for (let x = c * SUB; x < (c + 1) * SUB; x++) {
            const i = y * w + x;
            if (dark[i]) { n++; R += d[i * 4]; G += d[i * 4 + 1]; B += d[i * 4 + 2]; }
          }
        }
        const cover = n / (SUB * SUB);
        if (cover < 0.06 || cover > 0.55) continue;

        let m = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
        for (let y = (r - 1) * SUB; y < (r + 2) * SUB; y++) {
          for (let x = (c - 1) * SUB; x < (c + 2) * SUB; x++) {
            if (x < 0 || y < 0 || x >= w || y >= h || !dark[y * w + x]) continue;
            const X = x * CHAR_ASPECT, Y = y;
            m++; sx += X; sy += Y; sxx += X * X; syy += Y * Y; sxy += X * Y;
          }
        }
        const mx = sx / m, my = sy / m;
        const cxx = sxx / m - mx * mx, cyy = syy / m - my * my, cxy = sxy / m - mx * my;
        const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        const spread = Math.sqrt((cxx - cyy) ** 2 + 4 * cxy * cxy) / (cxx + cyy + 1e-6);
        let ch = "~";
        if (spread > 0.35) {
          const a = ((angle % Math.PI) + Math.PI) % Math.PI;
          ch = a < Math.PI / 8 || a > (7 * Math.PI) / 8 ? "-"
            : a < (3 * Math.PI) / 8 ? "\\"
            : a < (5 * Math.PI) / 8 ? "|" : "/";
        }
        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        cells.push({
          c, r, R: R / n, G: G / n, B: B / n, lum: 0.3, wisp: ch,
          fade: clamp(cover * 2.2, 0.25, 0.85),
          hair: 1, strand, body: r / rows,
          sPhase: hash(strand, 1) * 6.283, sSpeed: 0.6 + hash(strand, 2) * 0.8,
          sAmp: (0.7 + hash(strand, 3) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          delay: 0.25 + (REVEAL_SECONDS - 1.1) + hash(c, r) * 0.55,
          seed: hash(r, c, 7)
        });
      }
    }
  }

  function applyTheme() {
    const t = config.theme;
    document.body.dataset.theme = t;
    const isCustom = config.rampKey === "custom";
    const customStr = (config.customChars && config.customChars.length > 0) ? config.customChars : "0123456789";
    const customRamp = customStr.startsWith(" ") ? customStr : "  " + customStr;
    const ramp = isCustom ? customRamp : (RAMPS[config.rampKey] || RAMPS.classic);

    for (const cell of cells) {
      const { lum, R, G, B } = cell;
      const n = clamp(((t === "paper" ? 1 - lum : lum) - 0.04) / 0.92, 0, 1);
      const ink = (0.2 + 0.8 * Math.pow(n, 0.85)) * (0.45 + 0.55 * cell.fade);
      cell.ink = ink;
      if (cell.wisp) {
        cell.ch = cell.wisp;
      } else if (isCustom && config.customMode === "pattern") {
        cell.ch = ink < 0.14 ? " " : customStr[cell.c % customStr.length];
      } else {
        cell.ch = ramp[clamp(Math.round(ink * (ramp.length - 1)), 0, ramp.length - 1)];
      }

      if (t === "matrix") {
        const g = clamp(55 + ink * 200, 0, 255) | 0;
        const r = clamp(ink * 70, 0, 255) | 0;
        const b = clamp(ink * 95, 0, 255) | 0;
        cell.color = `rgb(${r},${g},${b})`;
      } else if (t === "amber") {
        const r = clamp(95 + ink * 160, 0, 255) | 0;
        const g = clamp(42 + ink * 145, 0, 255) | 0;
        const b = clamp(ink * 40, 0, 255) | 0;
        cell.color = `rgb(${r},${g},${b})`;
      } else if (t === "cyber") {
        const blend = clamp(cell.c / (cols || 1), 0, 1);
        const r = clamp((40 + blend * 210) * (0.45 + 0.55 * ink), 0, 255) | 0;
        const g = clamp((235 - blend * 160) * (0.45 + 0.55 * ink), 0, 255) | 0;
        const b = clamp((255 - blend * 30) * (0.55 + 0.45 * ink), 0, 255) | 0;
        cell.color = `rgb(${r},${g},${b})`;
      } else if (t === "editorial") {
        const v = clamp(52 + ink * 203, 0, 255) | 0;
        const r = v;
        const g = clamp(v * 0.985, 0, 255) | 0;
        const b = clamp(v * 0.96, 0, 255) | 0;
        cell.color = `rgb(${r},${g},${b})`;
      } else {
        const grey = (R + G + B) / 3, sat = 1.35;
        let r = grey + (R - grey) * sat;
        let g = grey + (G - grey) * sat;
        let b = grey + (B - grey) * sat;
        const m = Math.max(r, g, b, 1);
        const value = t === "paper" ? 110 - ink * 100 : 120 + ink * 135;
        r = clamp((r / m) * value, 0, 255) | 0;
        g = clamp((g / m) * value, 0, 255) | 0;
        b = clamp((b / m) * value, 0, 255) | 0;
        cell.color = `rgb(${r},${g},${b})`;
      }
    }

    const gCanvas = document.createElement("canvas");
    gCanvas.width = gCanvas.height = 160;
    const gctx = gCanvas.getContext("2d");
    const img = gctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gctx.putImageData(img, 0, 0);
    grain = ctx.createPattern(gCanvas, "repeat");
  }

  function buildEyes() {
    eyes = (settings.eyes || []).map((e) => {
      const cx = e.x * cols, cy = e.y * rows;
      const rx = (e.w * cols) / 2, ry = Math.max((e.h * rows) / 2, 1.5);
      const list = [];
      for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          const cell = grid[r] && grid[r][c];
          if (!cell) continue;
          const u = (c - cx) / rx, v = (r - cy) / ry;
          if (u * u + v * v <= 1) {
            cell.eye = { u, v };
            list.push(cell);
          }
        }
      }
      const lid = (grid[Math.round(cy - ry - 1.5)] && grid[Math.round(cy - ry - 1.5)][Math.round(cx)]) || list[0];
      if (lid) for (const cell of list) cell.eye.lid = lid;
      return { cells: list, cx, cy, rx, ry };
    });
  }

  function blinkAmount(t) {
    const period = 4.2;
    const n = Math.floor(t / period);
    const local = t - n * period - hash(n, 3) * 1.5;
    const one = (x) => (x > 0 && x < 0.22 ? Math.sin((x / 0.22) * Math.PI) : 0);
    return Math.max(one(local), hash(n, 9) > 0.7 ? one(local - 0.3) : 0);
  }

  function drawBackdrop(t, motion, isPaper) {
    const S = stage;
    ctx.font = `${bg.h * 0.95}px ${FONT}`;
    ctx.textBaseline = "top";

    if (config.theme === "matrix") ctx.fillStyle = "rgb(45, 190, 95)";
    else if (config.theme === "amber") ctx.fillStyle = "rgb(215, 140, 45)";
    else if (config.theme === "cyber") ctx.fillStyle = "rgb(90, 210, 240)";
    else if (config.theme === "editorial") ctx.fillStyle = "rgb(185, 180, 173)";
    else ctx.fillStyle = isPaper ? "rgb(90,90,90)" : "rgb(200,200,200)";

    const tm = t * motion;
    const fade = smooth(0, 1.4, t);
    for (let r = 0; r < bg.rows; r++) {
      for (let c = 0; c < bg.cols; c++) {
        if (bg.skip[r * bg.cols + c]) continue;
        const n = Math.sin(c * 0.09 + tm * 0.35) +
          Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) +
          Math.sin((c + r) * 0.05 + tm * 0.2);
        const v = (n + 3) / 6;
        const u = c / bg.cols, w = r / bg.rows;
        const beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
        const level = v * (0.35 + beam * 0.9);
        if (level < 0.26) continue;
        ctx.globalAlpha = fade * clamp((level - 0.26) * (isPaper ? 0.55 : 0.85), 0, 0.42);
        ctx.fillText(BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)], S.x + c * bg.w, S.y + r * bg.h);
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = isPaper ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.34)";
    for (const d of dust) {
      const x = S.x + ((d.x + t * 0.004 * d.s) % 1) * S.w;
      const y = S.y + ((d.y - t * 0.006 * d.s + 1) % 1) * S.h + Math.sin(t * 0.5 + d.p) * 8;
      ctx.fillRect(x, y, d.s * 1.8, d.s * 1.8);
    }
  }

  const bloom = document.createElement("canvas");
  const bctx = bloom.getContext("2d");
  function drawBloom(W, H) {
    if (config.bloomAlpha <= 0.02) return;
    const bw = Math.ceil(W / 3), bh = Math.ceil(H / 3);
    if (bloom.width !== bw || bloom.height !== bh) {
      bloom.width = bw;
      bloom.height = bh;
    }
    bctx.clearRect(0, 0, bw, bh);
    bctx.drawImage(canvas, 0, 0, bw, bh);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = config.bloomAlpha;
    ctx.filter = "blur(5px)";
    ctx.drawImage(bloom, 0, 0, W, H);
    ctx.restore();
  }

  function drawLens(t, isPaper) {
    const S = stage, cx = S.x + S.w / 2, cy = S.y + S.h / 2;
    const vig = ctx.createRadialGradient(cx, cy, S.h * 0.45, cx, cy, S.w * 0.68);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, isPaper ? "rgba(0,0,0,0.22)" : "rgba(0,0,0,0.62)");
    ctx.fillStyle = vig;
    ctx.fillRect(S.x, S.y, S.w, S.h);

    if (grain) {
      ctx.save();
      ctx.globalAlpha = isPaper ? 0.055 : 0.045;
      ctx.globalCompositeOperation = "overlay";
      ctx.translate(Math.random() * 160, Math.random() * 160);
      ctx.fillStyle = grain;
      ctx.fillRect(S.x - 160, S.y - 160, S.w + 160, S.h + 160);
      ctx.restore();
    }

    const fadeIn = 1 - smooth(0, 1.0, t);
    if (fadeIn > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fadeIn})`;
      ctx.fillRect(S.x, S.y, S.w, S.h);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const W = window.innerWidth, H = window.innerHeight;
    const t = (now - startTime) / 1000;
    const motion = calib ? 0 : reduceMotion ? 0.2 : 1;
    const isPaper = config.theme === "paper";
    const S = stage;

    ctx.fillStyle = isPaper ? "#f2f2f2" : "#050506";
    ctx.fillRect(0, 0, W, H);
    if (!cells.length) return;

    mouse.sx += (mouse.x - mouse.sx) * 0.14;
    mouse.sy += (mouse.y - mouse.sy) * 0.14;
    mouse.presence += ((mouse.active ? 1 : 0) - mouse.presence) * 0.06;

    drawBackdrop(t, motion, isPaper);

    const face = settings.face || { x: 0.5, y: 0.42 };
    const eyeY = eyes.length ? eyes[0].cy / rows : face.y;
    const intro = easeOut(t / (REVEAL_SECONDS + 1.4));
    const fx = offsetX + face.x * cols * cellW;
    const fy = offsetY + (eyeY + (face.y - eyeY) * intro) * rows * cellH;
    const zoom = (1 + (1 - intro) * 0.8 * motion) *
      (1 + motion * 0.045 * smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
    const driftX = Math.sin(t * 0.21) * 7 * motion;
    const driftY = Math.cos(t * 0.17) * 4.5 * motion;
    const breathe = Math.sin(t * 1.25) * motion;

    ctx.save();
    ctx.translate(fx + driftX, fy + driftY);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);

    const toWorld = (sx, sy) => [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy];
    const [mx, my] = toWorld(mouse.sx, mouse.sy);
    const R = mouseRadius / zoom, pres = mouse.presence;

    if (pres > 0.01) {
      const spot = ctx.createRadialGradient(mx, my, 0, mx, my, R * 1.3);
      spot.addColorStop(0, isPaper ? `rgba(255,255,255,${0.5 * pres})` : `rgba(255,255,255,${0.12 * pres})`);
      spot.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = spot;
      ctx.fillRect(mx - R * 1.3, my - R * 1.3, R * 2.6, R * 2.6);
    }

    const eyeMidX = offsetX + (eyes.length ? eyes.reduce((s, e) => s + e.cx, 0) / eyes.length : 0) * cellW;
    const eyeMidY = offsetY + (eyes.length ? eyes[0].cy : 0) * cellH;
    const wanderX = Math.sin(t * 0.4) * 0.4, wanderY = Math.sin(t * 0.3) * 0.2;
    const targetX = wanderX + (clamp((mx - eyeMidX) / 300, -1, 1) - wanderX) * pres;
    const targetY = wanderY + (clamp((my - eyeMidY) / 300, -1, 1) - wanderY) * pres;
    gaze.x += (targetX - gaze.x) * 0.08;
    gaze.y += (targetY - gaze.y) * 0.08;

    const blink = blinkAmount(t);
    const baseWind = settings.wind || { x: 1, y: -0.15 };
    const windX = baseWind.x * config.windStrength;
    const windY = baseWind.y * Math.abs(config.windStrength);
    const chestX = offsetX + cols * cellW * 0.5;

    for (let i = ripples.length - 1; i >= 0; i--) {
      if (t - ripples[i].t > 2.5) ripples.splice(i, 1);
    }
    const rippleWorld = ripples.map((rp) => {
      const [x, y] = toWorld(rp.x, rp.y);
      return { x, y, age: t - rp.t };
    });

    ctx.font = `bold ${cellH * 1.1}px ${FONT}`;
    ctx.textBaseline = "top";
    let lastStyle = "";
    const glowing = [];

    for (const cell of cells) {
      const p = (t - cell.delay) / 0.65;
      if (p <= 0) continue;
      let ch = cell.ch, color = cell.color, alpha = cell.fade;
      if (p < 1) {
        alpha *= p;
        ch = SCRAMBLE[Math.floor(t * 30 + cell.seed * 100) % SCRAMBLE.length];
      }

      let x = offsetX + cell.c * cellW;
      let y = offsetY + cell.r * cellH;
      let glow = 0;

      const lower = smooth(0.45, 1, cell.body);
      y -= breathe * 3.2 * lower;
      x += (x - chestX) * 0.006 * breathe * lower + Math.sin(t * 0.55) * 1.5 * lower * motion;

      if (cell.hair && Math.abs(config.windStrength) > 0.01) {
        const w = cell.hair * motion * cell.sAmp;
        const sp = cell.sSpeed, ph = cell.sPhase;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph - cell.r * 0.09), 2);
        const flutter = Math.sin(t * sp * 3.1 + cell.r * 0.35 + ph * 2) * 0.25;
        x += (windX * gust * 2.4 + flutter * Math.sign(config.windStrength || 1)) * w * cellW;
        y += (windY * gust * 2.4) * w * cellH * 0.6;
      }

      if (cell.eye && p >= 1 && cell.eye.lid) {
        const src = grid[cell.r - Math.round(gaze.y)] && grid[cell.r - Math.round(gaze.y)][cell.c - Math.round(gaze.x * 2)];
        if (src && src.eye && Math.abs(cell.eye.u) < 0.85) {
          ch = src.ch;
          color = src.color;
        }
        const lidLine = -1 + 2.2 * blink;
        if (cell.eye.v < lidLine - 0.35) {
          ch = cell.eye.lid.ch;
          color = cell.eye.lid.color;
        } else if (cell.eye.v < lidLine + 0.35 && blink > 0.05) {
          ch = "-";
          color = isPaper ? "#111" : "#2a2a2a";
        }
      }

      if (pres > 0.01) {
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = Math.pow(1 - d2 / (R * R), 2) * pres;
          const wave = Math.sin(d * 0.09 - t * 6);
          const push = wave * f * 4.5 * motion;
          x += (dx / d) * push;
          y += (dy / d) * push;
          glow = Math.max(0, wave) * f * 0.6;
        }
      }

      for (const rp of rippleWorld) {
        const radius = rp.age * 420;
        const rdx = x - rp.x, rdy = y - rp.y, rd = Math.hypot(rdx, rdy);
        const band = 1 - Math.abs(rd - radius) / 50;
        if (band > 0) {
          const k = band * band * (1 - rp.age / 2.5);
          x += (rdx / (rd || 1)) * k * 10;
          y += (rdy / (rd || 1)) * k * 10;
          glow = Math.max(glow, k);
        }
      }

      if (p >= 1 && hash(cell.c, cell.r, Math.floor(t * 4)) > 0.996) glow = Math.max(glow, 0.55);

      if (ch === " ") continue;
      const styleKey = color + "|" + alpha.toFixed(2);
      if (styleKey !== lastStyle) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        lastStyle = styleKey;
      }
      ctx.fillText(ch, x, y);
      if (glow > 0.03) glowing.push(ch, x, y, glow * cell.fade);
    }

    ctx.fillStyle = isPaper ? "#000000" : "#ffffff";
    for (let i = 0; i < glowing.length; i += 4) {
      ctx.globalAlpha = Math.min(1, glowing[i + 3] * 0.8);
      ctx.fillText(glowing[i], glowing[i + 1], glowing[i + 2]);
    }
    ctx.globalAlpha = 1;

    if (debug || calib) {
      if (debug) {
        ctx.globalAlpha = 0.38;
        ctx.drawImage(image, offsetX, offsetY, cols * cellW, rows * cellH);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = "#5ce68a";
      ctx.lineWidth = 1.5;
      if (debug) {
        const f = settings.face || {};
        ctx.beginPath();
        ctx.ellipse(offsetX + f.x * cols * cellW, offsetY + f.y * rows * cellH, f.w * cols * cellW, f.h * rows * cellH, 0, 0, 6.29);
        for (const e of eyes) {
          ctx.moveTo(offsetX + (e.cx + e.rx) * cellW, offsetY + e.cy * cellH);
          ctx.ellipse(offsetX + e.cx * cellW, offsetY + e.cy * cellH, e.rx * cellW, e.ry * cellH, 0, 0, 6.29);
        }
        ctx.stroke();
      }
      if (calib) {
        for (const [nx, ny] of calib.pts) {
          ctx.beginPath();
          ctx.arc(offsetX + nx * cols * cellW, offsetY + ny * rows * cellH, 7, 0, 6.29);
          ctx.fillStyle = "#7df9ff";
          ctx.fill();
        }
      }
    }

    ctx.restore();
    if (!isPaper) drawBloom(W, H);
    drawLens(t, isPaper);
  }

  // ---------- Pointer & Canvas Interaction ----------
  const setMouse = (x, y) => {
    if (!mouse.active && mouse.presence < 0.05) {
      mouse.sx = x;
      mouse.sy = y;
    }
    mouse.x = x;
    mouse.y = y;
    mouse.active = true;
  };

  canvas.addEventListener("pointermove", (e) => setMouse(e.clientX, e.clientY));
  document.addEventListener("pointerleave", () => { mouse.active = false; });
  window.addEventListener("blur", () => { mouse.active = false; });
  canvas.addEventListener("pointerdown", (e) => {
    if (calib) {
      const nx = (e.clientX - offsetX) / (cols * cellW);
      const ny = (e.clientY - offsetY) / (rows * cellH);
      calib.pts.push([nx, ny]);
      if (calib.pts.length < 3) {
        calib.onProgress(calib.pts.length, false);
        return;
      }
      const [[lx, ly], [rx, ry], [, chinY]] = calib.pts;
      const dx = Math.abs(rx - lx);
      const eyeY = (ly + ry) / 2;
      const aspect = image.width / image.height;
      const r3 = (v) => Math.round(v * 1000) / 1000;
      const ew = r3(Math.max(0.03, dx * 0.45));
      const eh = r3(Math.max(0.02, dx * 0.45 * aspect * 0.42));
      const eyesSet = [
        { x: r3(lx), y: r3(ly), w: ew, h: eh },
        { x: r3(rx), y: r3(ry), w: ew, h: eh }
      ];
      const faceSet = {
        x: r3((lx + rx) / 2),
        y: r3(eyeY + (chinY - eyeY) * 0.25),
        w: r3(Math.max(0.1, dx)),
        h: r3(Math.max(0.12, (chinY - eyeY) * 0.83))
      };
      settings = Object.assign({}, settings, { eyes: eyesSet, face: faceSet });
      const cb = calib.onProgress;
      calib = null;
      build();
      cb(3, true);
      return;
    }
    setMouse(e.clientX, e.clientY);
    ripples.push({ x: e.clientX, y: e.clientY, t: (performance.now() - startTime) / 1000 });
  });

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 140);
  });

  // ---------- Public API ----------
  window.AsciiStudioEngine = {
    loadImage(src, newSettings) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          currentSrc = src;
          image = img;
          if (newSettings) settings = JSON.parse(JSON.stringify(newSettings));
          startTime = performance.now();
          build();
          resolve();
        };
        img.onerror = reject;
        img.src = src;
      });
    },
    setConfig(partial, rebuildNeeded = true) {
      Object.assign(config, partial);
      if (!image) return;
      if (rebuildNeeded) build();
      else applyTheme();
    },
    getConfig: () => Object.assign({}, config),
    getState: () => ({
      src: currentSrc,
      settings: JSON.parse(JSON.stringify(settings)),
      config: Object.assign({}, config),
      debug
    }),
    replay() {
      startTime = performance.now();
    },
    toggleDebug(force) {
      debug = typeof force === "boolean" ? force : !debug;
      return debug;
    },
    startCalibration(onProgress) {
      if (!image) return false;
      calib = { pts: [], onProgress };
      startTime = performance.now() - 60000;
      onProgress(0, false);
      return true;
    },
    cancelCalibration() {
      calib = null;
    },
    capturePngDataUrl() {
      return canvas.toDataURL("image/png");
    },
    captureTransparentPngDataUrl() {
      if (!cells.length) return canvas.toDataURL("image/png");
      const scale = 2;
      const pad = 24;
      const w = Math.max(200, Math.ceil(cols * cellW * scale + pad * 2));
      const h = Math.max(200, Math.ceil(rows * cellH * scale + pad * 2));
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const octx = out.getContext("2d");
      octx.font = `bold ${cellH * 1.1 * scale}px ${FONT}`;
      octx.textBaseline = "top";
      for (const cell of cells) {
        if (!cell.ch || cell.ch === " ") continue;
        octx.fillStyle = cell.color;
        octx.globalAlpha = cell.fade;
        octx.fillText(cell.ch, pad + cell.c * cellW * scale, pad + cell.r * cellH * scale);
      }
      octx.globalAlpha = 1;
      return out.toDataURL("image/png");
    },
    exportAsciiText() {
      if (!grid.length) return "";
      const lines = [];
      for (let r = 0; r < rows; r++) {
        let line = "";
        for (let c = 0; c < cols; c++) {
          const cell = grid[r][c];
          line += cell && cell.ch ? cell.ch : " ";
        }
        lines.push(line.replace(/\s+$/, ""));
      }
      while (lines.length && !lines[0].trim()) lines.shift();
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      return lines.join("\n");
    },
    getCanvas: () => canvas
  };

  build();
  requestAnimationFrame(frame);
};
window.AsciiEngineBootstrap();
