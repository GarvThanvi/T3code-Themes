'use client';

import { useEffect, useRef } from 'react';

/*
 * Colorful ASCII drawn on a canvas.
 * - "ambient": a sparse field of glyphs drifting over the page, brighter near the pointer.
 * - "tide": layered ASCII waves with a few ><> fish, for the footer.
 */

const COLORS = ['#ff8a4c', '#ff7ab6', '#b79cff', '#7aa7ff', '#7ee08a', '#ffd166'];
const RAMP = ' .·:-=+*x%#@';
const DEPTH = ['~', '~', '-', '=', '+', '*', 'x', '%', '#'];

function hash(a, b) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function AsciiField({ variant = 'ambient', className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cell = variant === 'tide' ? 13 : 16;
    let cols = 0, rows = 0, dpr = 1, raf = 0, last = 0, visible = true;
    const pointer = { x: -999, y: -999 };
    const start = performance.now();
    const fish = Array.from({ length: 4 }, (_, i) => ({ x: hash(i, 3) * 100, row: 0.45 + hash(i, 7) * 0.45, speed: 2 + hash(i, 9) * 3, dir: i % 2 ? -1 : 1, color: COLORS[i % COLORS.length] }));

    function font() {
      const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-departure').trim();
      return `400 ${cell}px ${mono || 'ui-monospace'}, ui-monospace, monospace`;
    }

    function resize() {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      cols = Math.ceil(width / cell);
      rows = Math.ceil(height / cell);
      draw();
    }

    function put(x, y, char, color, alpha) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillText(char, x * cell + cell / 2, y * cell + cell / 2);
    }

    function ambient(t) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const n = (Math.sin(x * 0.11 + t * 0.12) + Math.sin(y * 0.09 - t * 0.08) + Math.sin((x + y) * 0.05 + t * 0.05)) / 3;
          const near = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 12);
          const value = n * 0.5 + 0.5 + near * 0.5 - hash(x, y) * 0.55;
          if (value < 0.62) continue;
          const char = RAMP[Math.min(RAMP.length - 1, Math.floor((value - 0.62) * 22) + 1)];
          const color = COLORS[Math.floor(((x + y * 0.6) / 40 + t * 0.02) % COLORS.length + COLORS.length) % COLORS.length];
          put(x, y, char, color, Math.min(0.5, 0.12 + near * 0.6));
        }
      }
    }

    function tide(t) {
      for (let x = 0; x < cols; x++) {
        const surface = rows * 0.38 + Math.sin(x * 0.16 + t * 1.1) * 1.4 + Math.sin(x * 0.05 - t * 0.5) * 2.2;
        for (let y = Math.max(0, Math.floor(surface)); y < rows; y++) {
          const depth = (y - surface) / Math.max(1, rows - surface);
          if (hash(x, y + Math.floor(t * 2)) > 0.86 - depth * 0.2) continue;
          const char = y - surface < 1 ? '~' : DEPTH[Math.min(DEPTH.length - 1, Math.floor(depth * DEPTH.length) + 1)];
          const color = COLORS[(Math.floor(depth * 4) + 3) % COLORS.length];
          put(x, y, char, color, 0.25 + depth * 0.5);
        }
      }
      for (const f of fish) {
        const span = cols + 8;
        const x = f.dir > 0 ? ((f.x + t * f.speed) % span) - 4 : span - ((f.x + t * f.speed) % span) - 4;
        const y = Math.floor(rows * f.row + Math.sin(t + f.x) * 0.6);
        const body = f.dir > 0 ? '><>' : '<><';
        [...body].forEach((char, i) => put(Math.floor(x) + i, y, char, f.color, 0.95));
      }
    }

    function draw() {
      if (!cols) return;
      const t = (performance.now() - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cols * cell, rows * cell);
      ctx.font = font();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (variant === 'tide') tide(t); else ambient(t);
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (now - last < 66 || document.documentElement.dataset.themeTransition !== undefined) return;
      last = now;
      draw();
    }

    function schedule() {
      cancelAnimationFrame(raf);
      if (!reduced && visible && !document.hidden) raf = requestAnimationFrame(loop);
    }

    const onMove = event => {
      const rect = host.getBoundingClientRect();
      pointer.x = (event.clientX - rect.left) / cell;
      pointer.y = (event.clientY - rect.top) / cell;
    };
    const sized = new ResizeObserver(resize);
    sized.observe(host);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    seen.observe(host);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', schedule);
    document.fonts?.ready.then(resize);
    resize();
    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
      seen.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [variant]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
