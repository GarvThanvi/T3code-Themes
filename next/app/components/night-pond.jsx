'use client';

import { useEffect, useRef } from 'react';

/*
 * A dithered pond under the night sky, drawn as a grid of character cells.
 * The sky and water are ordered-dither tiles; stars, the moon, waves and the
 * koi are glyphs. Koi shy away from the pointer and scatter from a click,
 * and a click in the sky sends a shooting star. In light appearance the
 * same scene plays at midday. The cell renderer is adapted from the ASCII
 * gutter scenes on romeiro.dev.
 */

const RAMP = '.:-=+*xX#%@';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const FPS = 30;

const palettes = {
  dark: {
    sky: ['#0a0a0a', '#0f0f10', '#141416', '#19191c', '#1f1f23'],
    water: ['#0a0a0a', '#0d0d0f', '#111114', '#16161a'],
    star: '#f2f2f0', starDim: '#4b4b50', moon: '#f4ecd6', moonDim: '#857f70',
    stars: ['#ff8a4c', '#ff7ab6', '#7aa7ff', '#7ee08a', '#ffd166', '#b79cff', '#f2f2f0', '#f2f2f0'],
    wave: '#2b2b30', waveHi: '#7aa7ff', glint: '#ffd166', ripple: '#7ee08a',
    koi: [
      { body: '#f08a4b', spot: '#f6efe2', fin: '#a65a33' }, // Claude
      { body: '#eef0f4', spot: '#2a2d34', fin: '#8b909c' }, // OpenAI
      { body: '#6f9bea', spot: '#e6eeff', fin: '#3d5c9c' }, // Gemini
      { body: '#e889b0', spot: '#fbe9f1', fin: '#9a4f6f' }, // OpenCode
      { body: '#e9cf7a', spot: '#f08a4b', fin: '#9c8644' },
    ],
  },
  light: {
    sky: ['#f5f4f0', '#e6eef6', '#d5e4f3', '#c1d8ef', '#a9c9ea'],
    water: ['#f5f4f0', '#e2ece9', '#cfe1dd', '#b9d4cf'],
    star: '#ffffff', starDim: '#ffffff', moon: '#f2a23c', moonDim: '#f6c477', stars: ['#ffffff'],
    cloud: '#b4cbe4', wave: '#8fb7ae', waveHi: '#5f948a', glint: '#ffffff', ripple: '#4f8a80',
    koi: [
      { body: '#e86a2c', spot: '#fff7ec', fin: '#b9531f' },
      { body: '#fbfbfa', spot: '#23262c', fin: '#b6bac2' },
      { body: '#3f73d6', spot: '#f1f5ff', fin: '#2c519a' },
      { body: '#d9558a', spot: '#fff1f6', fin: '#a23d66' },
      { body: '#d7a92c', spot: '#e86a2c', fin: '#9c7a1c' },
    ],
  },
};

function hash(a, b) {
  const v = Math.sin(a * 91.17 + b * 47.43) * 31871.23;
  return v - Math.floor(v);
}

function glyphFor(tone, cx, cy, jitter = 1.4) {
  const k = tone * (RAMP.length - 1) + (hash(cx, cy) - 0.5) * jitter;
  return RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(k)))];
}

function dither(colors, value, cx, cy) {
  const scaled = Math.max(0, Math.min(colors.length - 1.001, value * (colors.length - 1)));
  const low = Math.floor(scaled);
  return colors[scaled - low > BAYER[(cy % 4) * 4 + (cx % 4)] ? low + 1 : low];
}

// Koi seen from above: p runs 0 (tail) to 1 (head), av is the distance from the spine.
function koiShape(p, av) {
  if (p < 0.24) {
    if (p < 0.06 && av < 0.025) return 0;
    return av < 0.016 + (0.24 - p) * 0.55 ? 0.3 : 0;
  }
  const w = 0.13 * Math.pow(Math.sin((Math.PI * (p - 0.2)) / 0.8), 0.6);
  if (av < w) return 0.45 + 0.55 * (1 - av / w);
  if (p > 0.6 && p < 0.74 && av < w + (0.07 * (0.74 - p)) / 0.14) return 0.3;
  return 0;
}

function createScene(canvas, host, options) {
  const ctx = canvas.getContext('2d');
  const sky = document.createElement('canvas');
  const skyCtx = sky.getContext('2d');
  const s = { cols: 0, rows: 0, cell: 12, horizon: 0, t: 0, px: -99, py: -99, fish: [], stars: [], ripples: [], meteors: [] };
  let palette = palettes[options.appearance] || palettes.dark;
  let font = '500 11px ui-monospace, monospace';
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let visible = true;
  const start = performance.now();
  const moon = () => ({ x: s.cols * (s.cols < 60 ? 0.8 : 0.8), y: s.horizon * (s.cols < 60 ? 0.2 : 0.3), r: s.cols < 60 ? 3.4 : 5 });

  function spawnFish() {
    const count = Math.max(4, Math.min(7, Math.round(s.cols / 18)));
    s.fish = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * s.cols,
      y: s.horizon + 4 + Math.random() * Math.max(2, s.rows - s.horizon - 7),
      a: Math.random() < 0.5 ? Math.random() * 0.6 - 0.3 : Math.PI + Math.random() * 0.6 - 0.3,
      len: (s.cols < 60 ? 11 : 15) + Math.random() * 7,
      speed: 2.2 + Math.random() * 1.6,
      beat: 2.4 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      turn: 0.2 + Math.random() * 0.35,
      seed: Math.random() * 40,
      colors: i % palette.koi.length,
      boost: 0,
    }));
  }

  function paintSky() {
    sky.width = canvas.width;
    sky.height = canvas.height;
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    skyCtx.clearRect(0, 0, s.cols * s.cell, s.rows * s.cell);
    const m = moon();
    const size = s.cell - 2;
    for (let cy = 0; cy < s.rows; cy++) {
      for (let cx = 0; cx < s.cols; cx++) {
        let color;
        if (cy < s.horizon) {
          const depth = cy / s.horizon;
          const halo = Math.max(0, 1 - Math.hypot(cx - m.x, cy - m.y) / (m.r * 3.6)) * 0.3;
          // Keep the left side, where the headline sits, a little calmer.
          const calm = s.cols < 60 ? 0.7 : 0.55 + 0.45 * Math.min(1, cx / (s.cols * 0.75));
          color = dither(palette.sky, Math.pow(depth, 2.1) * 0.78 * calm + halo, cx, cy);
        } else {
          const depth = (cy - s.horizon) / Math.max(1, s.rows - s.horizon);
          const glow = Math.max(0, 1 - Math.abs(cx - m.x) / (m.r * 2.6)) * 0.25 * (1 - depth);
          color = dither(palette.water, Math.pow(1 - depth, 2.2) * 0.95 + glow, cx, cy);
        }
        if (color === palette.sky[0]) continue;
        skyCtx.fillStyle = color;
        skyCtx.fillRect(cx * s.cell + 1, cy * s.cell + 1, size, size);
      }
    }
  }

  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    s.cell = width < 640 ? 10 : 12;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    const cols = Math.ceil(width / s.cell);
    const rows = Math.ceil(height / s.cell);
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-departure').trim();
    font = `400 ${s.cell + 1}px ${mono || 'ui-monospace'}, ui-monospace, monospace`;
    const resized = cols !== s.cols || rows !== s.rows;
    s.cols = cols;
    s.rows = rows;
    s.horizon = Math.round(rows * options.horizon);
    if (resized) {
      spawnFish();
      s.stars = [];
      for (let cy = 0; cy < s.horizon - 2; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          const roll = hash(cx * 1.3, cy * 2.1);
          if (roll > 0.972) s.stars.push({ x: cx, y: cy, phase: hash(cy, cx) * 6.28, speed: 0.6 + hash(cx, cy * 3) * 1.8, big: roll > 0.994, hue: Math.floor(hash(cx * 7, cy) * 8) });
        }
      }
    }
    paintSky();
    frame(0);
  }

  function glyph(x, y, char, color) {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= s.cols || cy >= s.rows) return;
    ctx.fillStyle = color;
    ctx.fillText(char, cx * s.cell + s.cell / 2, cy * s.cell + s.cell / 2 + 0.5);
  }

  function drawMoon() {
    const m = moon();
    const day = palette === palettes.light;
    for (let cy = Math.floor(m.y - m.r - 1); cy <= m.y + m.r + 1; cy++) {
      for (let cx = Math.floor(m.x - m.r - 2); cx <= m.x + m.r + 2; cx++) {
        const dx = cx + 0.5 - m.x;
        const dy = cy + 0.5 - m.y;
        const d = Math.hypot(dx, dy) / m.r;
        if (d > 1) {
          // The midday sun gets a few rays that turn slowly.
          if (day && d < 1.7) {
            const angle = Math.atan2(dy, dx) + s.t * 0.15;
            if (Math.abs(Math.sin(angle * 6)) > 0.94) glyph(cx, cy, '·', palette.moonDim);
          }
          continue;
        }
        // A soft crescent shadow at night.
        const shadow = !day && Math.hypot(dx + m.r * 0.55, dy - m.r * 0.2) < m.r * 0.92;
        if (shadow) { glyph(cx, cy, '·', palette.moonDim); continue; }
        const tone = 0.72 + (1 - d) * 0.28;
        glyph(cx, cy, glyphFor(tone, cx, cy, 0.6), d > 0.85 ? palette.moonDim : palette.moon);
      }
    }
  }

  function drawStars() {
    if (palette === palettes.light) return;
    for (const star of s.stars) {
      const twinkle = 0.5 + 0.5 * Math.sin(s.t * star.speed + star.phase);
      if (twinkle < 0.18) continue;
      const char = star.big ? (twinkle > 0.8 ? '+' : '*') : twinkle > 0.85 ? '*' : '·';
      glyph(star.x, star.y, char, twinkle > 0.6 || star.big ? palette.stars[star.hue % palette.stars.length] : palette.starDim);
    }
  }

  function drawClouds() {
    if (palette !== palettes.light) return;
    for (let i = 0; i < 4; i++) {
      const width = 9 + hash(i, 2) * 10;
      const y = 2 + hash(i, 5) * (s.horizon * 0.6);
      const x = ((hash(i, 9) * s.cols + s.t * (0.25 + hash(i, 4) * 0.35)) % (s.cols + width * 2)) - width;
      for (let k = 0; k < width; k++) {
        const bump = Math.sin((k / width) * Math.PI);
        for (let row = 0; row < 3; row++) {
          if (row === 0 && bump < 0.55) continue;
          if (row === 2 && hash(k, i) > 0.6) continue;
          glyph(x + k, y + row - 1, row === 1 ? (bump > 0.5 ? '@' : '%') : bump > 0.8 ? '#' : '=', palette.cloud);
        }
      }
    }
  }

  function drawWater() {
    const m = moon();
    for (let cy = s.horizon; cy < s.rows; cy++) {
      const depth = (cy - s.horizon) / Math.max(1, s.rows - s.horizon);
      const drift = s.t * (1.2 + (cy % 3) * 0.4) * (cy % 2 ? 1 : -1);
      for (let cx = 0; cx < s.cols; cx++) {
        const reflect = Math.abs(cx + 0.5 - m.x) < m.r * (1.1 - depth * 0.5);
        if (reflect && depth < 0.75) {
          const shimmer = Math.sin(cx * 1.7 + cy * 0.9 + s.t * 2.2);
          if (shimmer > 0.1 - depth * 0.4) glyph(cx, cy, shimmer > 0.7 ? '=' : '-', depth < 0.3 ? palette.glint : palette.waveHi);
          continue;
        }
        const roll = hash(Math.floor(cx + drift), cy);
        if (roll > 0.955 - (1 - depth) * 0.02) glyph(cx, cy, roll > 0.985 ? '~' : '-', roll > 0.985 ? palette.waveHi : palette.wave);
      }
    }
  }

  function drawFish(f) {
    const colors = palette.koi[f.colors];
    const ca = Math.cos(f.a);
    const sa = Math.sin(f.a);
    const reach = Math.ceil(f.len * 0.62);
    for (let cy = Math.floor(f.y - reach); cy <= f.y + reach; cy++) {
      if (cy < s.horizon) continue;
      for (let cx = Math.floor(f.x - reach); cx <= f.x + reach; cx++) {
        const dx = cx + 0.5 - f.x;
        const dy = cy + 0.5 - f.y;
        const u = (dx * ca + dy * sa) / f.len;
        if (u < -0.5 || u > 0.5) continue;
        const p = u + 0.5;
        const tail = 1 - p;
        const bend = 0.09 * tail * tail * Math.sin(6.5 * tail - s.t * f.beat * (1 + f.boost) + f.phase);
        const v = (-dx * sa + dy * ca) / f.len - bend;
        const tone = koiShape(p, Math.abs(v));
        if (!tone) continue;
        let color = tone < 0.4 ? colors.fin : colors.body;
        if (tone >= 0.4 && hash(Math.floor(p * 6 + f.seed), v > 0 ? 1 : 2) > 0.62) color = colors.spot;
        if (p > 0.86 && p < 0.92 && Math.abs(Math.abs(v) - 0.06) < 0.03) {
          glyph(cx, cy, 'o', palette === palettes.light ? '#1c1f25' : '#07080b');
          continue;
        }
        glyph(cx, cy, glyphFor(0.5 + tone * 0.5, cx, cy), color);
      }
    }
  }

  function moveFish(dt) {
    const top = s.horizon + 3;
    const bottom = s.rows - 2;
    for (const f of s.fish) {
      f.a += Math.sin(s.t * f.turn + f.phase) * 0.3 * dt;
      const dx = f.x - s.px;
      const dy = f.y - s.py;
      if (dx * dx + dy * dy < 120) {
        const away = Math.atan2(dy, dx);
        f.a += Math.atan2(Math.sin(away - f.a), Math.cos(away - f.a)) * 2.2 * dt;
        f.boost = Math.min(1, f.boost + dt * 3);
      }
      // Keep to the pond: steer back when drifting toward the bank or the bed.
      if (f.y < top + 1.5 && Math.sin(f.a) < 0.2) f.a += (Math.cos(f.a) > 0 ? 1 : -1) * 1.8 * dt;
      if (f.y > bottom - 1.5 && Math.sin(f.a) > -0.2) f.a -= (Math.cos(f.a) > 0 ? 1 : -1) * 1.8 * dt;
      f.boost = Math.max(0, f.boost - dt * 0.7);
      const speed = f.speed * (1 + f.boost * 3.2);
      f.x += Math.cos(f.a) * speed * dt;
      f.y = Math.max(top, Math.min(bottom, f.y + Math.sin(f.a) * speed * dt * 0.8));
      const margin = f.len * 0.7;
      if (f.x < -margin) f.x = s.cols + margin;
      else if (f.x > s.cols + margin) f.x = -margin;
    }
  }

  function drawRipples() {
    for (let i = s.ripples.length - 1; i >= 0; i--) {
      const r = s.ripples[i];
      const age = s.t - r.born;
      if (age > 2.2) { s.ripples.splice(i, 1); continue; }
      const radius = age * 6;
      const n = Math.max(10, Math.round(radius * 5));
      for (let k = 0; k < n; k++) {
        if (hash(k, i + r.born) < age / 2.2) continue;
        const angle = (k / n) * Math.PI * 2;
        const c = Math.cos(angle);
        const sn = Math.sin(angle) * 0.7;
        const char = Math.abs(c) > 0.8 ? '|' : Math.abs(sn) > 0.5 ? '-' : c * sn > 0 ? '\\' : '/';
        const y = r.y + sn * radius;
        if (y >= s.horizon) glyph(r.x + c * radius, y, char, palette.ripple);
      }
    }
  }

  function drawMeteors(dt) {
    for (let i = s.meteors.length - 1; i >= 0; i--) {
      const m = s.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      if (m.life <= 0 || m.y >= s.horizon) { s.meteors.splice(i, 1); continue; }
      for (let k = 0; k < 7; k++) {
        glyph(m.x - m.vx * k * 0.025, m.y - m.vy * k * 0.025, k === 0 ? '*' : k < 3 ? '=' : '-', k < 3 ? palette.star : palette.starDim);
      }
    }
  }

  function frame(dt) {
    if (!s.cols) return;
    s.t = (performance.now() - start) / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sky, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawStars();
    drawClouds();
    drawMoon();
    drawMeteors(dt);
    drawWater();
    moveFish(dt);
    for (const f of s.fish) drawFish(f);
    drawRipples();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (document.documentElement.dataset.themeTransition !== undefined) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc < 1 / FPS) return;
    frame(acc);
    acc = 0;
  }

  function schedule() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (options.reduced || !visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function cellAt(event) {
    const rect = host.getBoundingClientRect();
    return [(event.clientX - rect.left) / s.cell, (event.clientY - rect.top) / s.cell];
  }

  const onMove = event => {
    if (event.pointerType !== 'mouse') return;
    [s.px, s.py] = cellAt(event);
  };
  const onLeave = () => { s.px = s.py = -99; };
  const onDown = event => {
    if (event.target.closest('a, button, input, select, textarea, label')) return;
    const [x, y] = cellAt(event);
    if (y < s.horizon) {
      if (s.meteors.length < 4) s.meteors.push({ x, y, vx: (x > s.cols / 2 ? -1 : 1) * (26 + Math.random() * 10), vy: 9 + Math.random() * 6, life: 1.6 });
    } else {
      if (s.ripples.length < 8) s.ripples.push({ x, y, born: s.t });
      for (const f of s.fish) {
        const dx = f.x - x;
        const dy = f.y - y;
        const distance = Math.hypot(dx, dy);
        if (distance > 26) continue;
        f.a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.5;
        f.boost = 1;
      }
    }
    if (options.reduced) frame(0.03);
  };

  const sized = new ResizeObserver(resize);
  sized.observe(host);
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
  seen.observe(host);
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave);
  host.addEventListener('pointerdown', onDown);
  document.addEventListener('visibilitychange', schedule);
  document.fonts?.ready.then(() => { resize(); });
  resize();

  return {
    setAppearance(next) {
      palette = palettes[next] || palette;
      paintSky();
      frame(0);
    },
    stop() {
      cancelAnimationFrame(raf);
      sized.disconnect();
      seen.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', schedule);
    },
  };
}

export function NightPond({ horizon = 0.6, className }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas.parentElement.parentElement;
    const root = document.documentElement;
    const appearance = () => (root.dataset.appearance === 'light' ? 'light' : 'dark');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = createScene(canvas, host, { appearance: appearance(), horizon, reduced });
    const watcher = new MutationObserver(() => scene.setAppearance(appearance()));
    watcher.observe(root, { attributes: true, attributeFilter: ['data-appearance'] });
    return () => { watcher.disconnect(); scene.stop(); };
  }, [horizon]);

  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
