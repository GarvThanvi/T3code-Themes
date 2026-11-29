// Builds the ASCII community themes: ascii-reef, ascii-night, dither-jellies,
// ascii-garden and sunset-balloons.
//
// The creatures and scenery are the gutter scenes from romeiro.dev
// (frontend/src/components/art/scenes.js), drawn with the same renderer: a
// grid of 12px cells, each with an optional filled tile and an ink glyph set
// in Geist Mono. Headless Chromium paints them into sprite sheets at 2x, and
// the theme CSS plays the sheets with steps() and moves them along tracks.
//
// Every theme follows Koi pond: the main thread gets a creature that matches
// its provider, each running subagent gets its own (and leaves when it is
// done), and both appearances have their own scenery.
//
//   node scripts/build-dither-themes.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const author = { name: 'Romeiro Fernandes', github: 'romeirofernandes', website: 'https://romeiro.dev' };

/* ------------------------------------------------------------------ */
/* Palettes. Slot names follow the scene they come from on romeiro.dev. */
/* ------------------------------------------------------------------ */

const P = {
  koi: {
    // Sunset koi for Claude, the black-and-white koi for OpenAI (as in Koi pond),
    // the daytime blue koi for Gemini and a pink koi for OpenCode.
    claude: { cream: '#fff3ea', orange: '#f6a35b', red: '#e2554a', ink: '#3a2420', fin: '#e8b49a', eye: '#3a2420' },
    openai: { cream: '#f4f4f1', orange: '#a6a6a2', red: '#2b2b2e', ink: '#141416', fin: '#bdbdb8', eye: '#141416' },
    gemini: { cream: '#f4f8fc', orange: '#7cc0ef', red: '#1f7fd0', ink: '#16263a', fin: '#9fc4e6', eye: '#16263a' },
    opencode: { cream: '#fdeef5', orange: '#f29cc4', red: '#c2477e', ink: '#3a1428', fin: '#e8a9c6', eye: '#3a1428' },
  },
  shark: { edge: '#9ab3ca', light: '#d6e2ee', mid: '#b3c8dc', dark: '#8aa6c2', darkest: '#5d7c9c', ink: '#13263a', paper: '#f3f8fc' },
  jelly: {
    claude: { low: '#fde3d6', mid: '#f8b998', high: '#f08a5d', glow: '#ffd2bd', tentacle: '#f2a27e', arm: '#f6c3a8', ink: '#5a2410' },
    openai: { low: '#f1f2f3', mid: '#d3d7da', high: '#aab0b6', glow: '#ffffff', tentacle: '#c3c8cd', arm: '#dfe2e5', ink: '#22262a' },
    gemini: { low: '#e1eefa', mid: '#c4dcf3', high: '#9cc6ee', glow: '#d7ebff', tentacle: '#7fb3e3', arm: '#b7d5f1', ink: '#163f69' },
    opencode: { low: '#5f54ad', mid: '#7466c4', high: '#9b8cf0', glow: '#eae4ff', tentacle: '#b2a6f5', arm: '#6f63c0', ink: '#f6f3ff' },
  },
  balloon: {
    claude: { a: '#e8694a', b: '#fff1e6', shine: '#fff8f3', ink: '#3a2420', rope: '#c49a88', basket: '#8e5a3e', flame: '#f6b14a' },
    openai: { a: '#3a3a3e', b: '#efefec', shine: '#ffffff', ink: '#111113', rope: '#a3a3a0', basket: '#6b5240', flame: '#f2b34a' },
    gemini: { a: '#3f8fd8', b: '#f4f8fc', shine: '#ffffff', ink: '#16263a', rope: '#8aa0b6', basket: '#a07a58', flame: '#f2a33d' },
    opencode: { a: '#c2477e', b: '#ffe0ee', shine: '#fff6fa', ink: '#3a1428', rope: '#c99aae', basket: '#8e5a3e', flame: '#f6b14a' },
  },
  wing: { claude: ['#f6a35b', '#e2554a'], openai: ['#e8e8e4', '#6e6e72'], gemini: ['#7cc0ef', '#1f7fd0'], opencode: ['#d8b4f8', '#9b6ad8'] },
  garden: {
    day: { grass: '#7fae70', stem: '#6f9f62', leaf: '#9cc58c', tulip: '#f07a8a', tulipB: '#5aa2e8', sunPetal: '#f2c14e', centre: '#f3c84b', ink: '#1d2a38', white: '#f7f9fc', mush: '#e2554a' },
    night: { grass: '#2d4a34', stem: '#3f6b47', leaf: '#355d3e', tulip: '#9b8cf0', tulipB: '#6fa3e8', sunPetal: '#cfa33f', centre: '#f2d77a', ink: '#0f1410', white: '#e9e6ff', mush: '#b8577a' },
  },
};

/* ------------------------------------------------------------------ */
/* Sprite rendering (runs in the browser)                              */
/* ------------------------------------------------------------------ */

function renderSprites(P) {
  const RAMP = '.:-=+*xX#%@';
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const hash = (a, b) => { const v = Math.sin(a * 91.17 + b * 47.43) * 31871.23; return v - Math.floor(v); };
  const ramp = (tone, cx, cy, jitter = 1.6) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(tone * (RAMP.length - 1) + (hash(cx, cy) - 0.5) * jitter)))];
  const TAU = Math.PI * 2;
  const loop = n => Array.from({ length: n }, (_, f) => (f / n) * TAU);

  // The romeiro.dev cell renderer: tiles first, then glyphs, both from palette colors.
  // `scale` draws at 2x so glyphs stay crisp on high-density screens.
  function sheet(frames, cols, rows, drawFrame, { scale = 2, vertical = false, alpha = 1, gap = 1 } = {}) {
    const cell = 12 * scale;
    const canvas = document.createElement('canvas');
    canvas.width = cols * cell * (vertical ? 1 : frames.length);
    canvas.height = rows * cell * (vertical ? frames.length : 1);
    const ctx = canvas.getContext('2d');
    frames.forEach((phase, f) => {
      const cells = new Map();
      const put = (x, y, glyph, fg, bg) => {
        const cx = Math.floor(x), cy = Math.floor(y);
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
        cells.set(cy * cols + cx, [glyph, fg, bg]);
      };
      drawFrame(put, phase, f);
      const ox = vertical ? 0 : f * cols * cell;
      const oy = vertical ? f * rows * cell : 0;
      ctx.globalAlpha = alpha;
      for (const [i, [, , bg]] of cells) {
        if (!bg) continue;
        ctx.fillStyle = bg;
        ctx.fillRect(ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell, cell - gap * scale, cell - gap * scale);
      }
      ctx.font = `500 ${10 * scale}px GeistMono`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [i, [glyph, fg]] of cells) {
        if (!glyph || glyph === ' ' || !fg) continue;
        ctx.fillStyle = fg;
        ctx.fillText(glyph, ox + (i % cols) * cell + cell / 2 - 0.5 * scale, oy + Math.floor(i / cols) * cell + cell / 2 + 0.5 * scale);
      }
    });
    return { url: canvas.toDataURL('image/png'), w: cols * 12, h: rows * 12, frames: frames.length };
  }

  /* --- Koi (scenes.js koi) --------------------------------------- */
  function koiShape(p, av) {
    if (p < 0.24) {
      if (p < 0.06 && av < 0.025) return 0;
      return av < 0.016 + (0.24 - p) * 0.55 ? 0.28 : 0;
    }
    const w = 0.13 * Math.pow(Math.sin((Math.PI * (p - 0.2)) / 0.8), 0.6);
    if (av < w) return 0.45 + 0.55 * (1 - av / w);
    if (p > 0.6 && p < 0.74 && av < w + (0.07 * (0.74 - p)) / 0.14) return 0.28;
    return 0;
  }
  // A swimmer facing right; its tail beats with `phase` (scenes.js swimmer()).
  function swim(put, cols, rows, len, phase, shape, paint, x0 = cols / 2, y0 = rows / 2) {
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const dx = cx + 0.5 - x0, dy = cy + 0.5 - y0;
      const u = dx / len;
      if (u < -0.5 || u > 0.5) continue;
      const p = u + 0.5, tailward = 1 - p;
      const bend = 0.09 * tailward * tailward * Math.sin(6.5 * tailward - phase);
      const v = dy / len - bend;
      const tone = shape(p, Math.abs(v));
      if (tone > 0) paint(cx, cy, p, v, tone);
    }
  }
  function koiPaint(put, c, seed) {
    return (cx, cy, p, v, tone) => {
      if (tone < 0.4) return put(cx, cy, hash(cx, cy) < 0.5 ? "'" : ':', c.fin);
      if (p > 0.86 && Math.abs(Math.abs(v) - 0.055) < 0.02) return put(cx, cy, 'o', c.eye, c.cream);
      const k = Math.sin(p * 10 + seed) * Math.cos(v * 26 + seed * 1.3);
      put(cx, cy, ramp(tone, cx, cy), c.ink, k > 0.6 ? c.red : k > 0.15 ? c.orange : c.cream);
    };
  }
  const koi = (c, seed, len = 22) => sheet(loop(4), len + 2, Math.ceil(len * 0.36) + 1,
    (put, phase) => swim(put, len + 2, Math.ceil(len * 0.36) + 1, len, phase, koiShape, koiPaint(put, c, seed)));

  // Three small koi swimming together, a beat apart.
  const school = (c) => sheet(loop(4), 34, 15, (put, phase) => {
    [[8, 3.5, 0, 1.1], [25, 7.5, 1.9, 4.2], [12, 11.5, 3.6, 2.7]].forEach(([x, y, lag, seed]) =>
      swim(put, 34, 15, 13, phase + lag, koiShape, koiPaint(put, c, seed), x, y));
  });

  /* --- Shark (scenes.js sharks) ---------------------------------- */
  function sharkShape(p, av) {
    if (p < 0.15) {
      if (av < 0.012) return 0.42;
      const lobe = (0.15 - p) * 1.0;
      return av < lobe && av > lobe * 0.45 ? 0.34 : 0;
    }
    const w = 0.09 * Math.pow(Math.sin((Math.PI * (p - 0.1)) / 0.9), 0.75);
    if (av < w) return 0.42 + 0.58 * (1 - av / w);
    if (p > 0.48 && p < 0.7 && av < w + (0.17 * (0.7 - p)) / 0.22 && av < w + (p - 0.46) * 2) return 0.34;
    return 0;
  }
  const shark = c => sheet(loop(4), 42, 13, (put, phase) => {
    swim(put, 42, 13, 34, phase, sharkShape, (cx, cy, p, v, tone) => {
      const h = hash(cx, cy);
      const shade = tone + (h - 0.5) * 0.2;
      if (shade < 0.36) return put(cx, cy, h < 0.5 ? "'" : '.', c.edge);
      if (p > 0.9 && Math.abs(Math.abs(v) - 0.03) < 0.018) return put(cx, cy, 'o', c.paper, c.darkest);
      const tile = shade > 0.88 ? c.darkest : shade > 0.68 ? c.dark : shade > 0.5 ? c.mid : c.light;
      put(cx, cy, ramp(tone, cx, cy), tile === c.darkest || tile === c.dark ? c.paper : c.ink, tile);
    }, 24, 6.5);
    // Remoras trailing behind.
    for (let k = 0; k < 3; k++) put(5 - k * 1.4 + Math.sin(phase + k) * 0.6, 6.5 + Math.cos(phase * 2 + k) * 0.4, 'o', c.edge);
  });

  /* --- Jellyfish (scenes.js jellyfish) --------------------------- */
  const jelly = (c, r = 4.4) => {
    const tail = Math.round(r * 3.2);
    const cols = Math.ceil(r * 2 + 6), rows = Math.ceil(r + 3 + tail);
    return sheet(loop(6), cols, rows, (put, phase) => {
      const squeeze = Math.sin(phase);
      const jx = cols / 2, jy = r * 0.8 + 1.2;
      const rx = r * (1 + squeeze * 0.12), ry = r * 0.8 * (1 - squeeze * 0.1);
      for (let cy = Math.floor(jy - ry); cy <= jy + 0.5; cy++) for (let cx = Math.floor(jx - rx - 1); cx <= jx + rx + 1; cx++) {
        const nx = (cx + 0.5 - jx) / rx, ny = (cy + 0.5 - jy) / ry;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        if (d > 0.72) put(cx, cy, nx < -0.3 ? '(' : nx > 0.3 ? ')' : '-', c.ink, c.low);
        else put(cx, cy, ramp(1 - d, cx, cy), c.ink, d < 0.25 ? c.high : c.mid);
      }
      const base = jy + 1;
      for (let cx = Math.floor(jx - rx); cx <= jx + rx; cx++) put(cx, base, '~', c.glow);
      for (const a of [-1, 1]) for (let k = 0; k < tail * 0.7; k++) {
        const sway = Math.sin(k * 0.45 - phase + a) * (0.4 + k * 0.08);
        put(jx + a * 0.8 + sway, base + 1 + k, ramp(0.7 - k / tail, jx, k), c.ink, c.arm);
      }
      for (let i = 0; i < 5; i++) {
        const ox = -rx + 0.5 + (i / 4) * (rx * 2 - 1);
        for (let k = 0; k < tail; k++) {
          const sway = Math.sin(k * 0.35 - phase * 1.1 + i) * (0.3 + k * 0.1);
          put(jx + ox + sway, base + 1 + k, k % 3 === 0 ? ':' : '|', c.tentacle);
        }
      }
    });
  };

  /* --- Balloon (scenes.js balloon) ------------------------------- */
  const balloon = (c, r = 5.5, scale = 2, still = false) => {
    const cols = Math.ceil(r * 2) + 3, rows = Math.ceil(r * 2.3) + 7;
    return sheet(still ? [0] : loop(4), cols, rows, (put, phase, f) => {
      const mx = Math.floor(cols / 2) + 0.5, my = r * 1.15 + 1.5;
      const rx = r, ry = r * 1.15;
      for (let cy = Math.floor(my - ry); cy <= my + ry; cy++) for (let cx = Math.floor(mx - rx); cx <= mx + rx; cx++) {
        const nx = (cx + 0.5 - mx) / rx, ny = (cy + 0.5 - my) / ry;
        const taper = ny > 0 ? 1 - ny * 0.45 : 1;
        if (nx * nx + ny * ny > 1 || Math.abs(nx) > taper) continue;
        const band = Math.floor((Math.asin(Math.max(-1, Math.min(1, nx / taper))) / Math.PI + 0.5) * 6);
        const shine = nx < -0.2 && nx > -0.55 && ny < -0.2 && ny > -0.7;
        const glyph = ny < -0.85 ? '^' : Math.abs(nx) > taper - 0.18 ? (nx < 0 ? '(' : ')') : '|';
        put(cx, cy, shine ? '.' : glyph, c.ink, shine ? c.shine : band % 2 ? c.a : c.b);
      }
      const neck = my + ry * 0.95;
      put(mx - 1.6, neck + 1, '\\', c.rope); put(mx + 1.4, neck + 1, '/', c.rope);
      put(mx - 1.2, neck + 2, '\\', c.rope); put(mx + 1.0, neck + 2, '/', c.rope);
      if (!still && f % 2 === 0) put(mx, neck + 1, f === 0 ? '^' : '*', c.flame);
      if (!still && f === 0) put(mx, neck, '*', c.flame);
      for (let x = -1; x <= 1; x++) { put(mx + x, neck + 3, '#', c.ink, c.basket); put(mx + x, neck + 4, '=', c.ink, c.basket); }
    }, { scale });
  };

  /* --- Butterfly (scenes.js garden), a little larger ------------- */
  // Two pairs of wings that close and open with the frames; a dark edge keeps
  // pale wings readable on a light background.
  const butterfly = ([wing, edge]) => sheet([1, 0.62, 0.25, 0.62], 11, 6, (put, span) => {
    const cx = 5.5, cy = 2.6;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) {
      const dx = Math.abs(x + 0.5 - cx), dy = y + 0.5 - cy;
      if (dx < 0.5) { if (dy > -1.2 && dy < 2) put(x, y, dy < -0.5 ? 'o' : '|', '#1d1d1f'); continue; }
      const upper = Math.hypot((dx - 2.5 * span) / (2.3 * span + 0.35), (dy + 0.55) / 1.45);
      const lower = Math.hypot((dx - 1.6 * span) / (1.5 * span + 0.35), (dy - 1.35) / 0.95);
      const d = Math.min(upper, lower);
      if (d > 1) continue;
      const rim = d > 0.68;
      put(x, y, rim ? (x < cx ? '(' : ')') : d < 0.3 && upper < lower ? 'o' : ramp(0.9 - d * 0.6, x, y, 0.8), '#1d1d1f', rim ? edge : wing);
    }
    put(cx - 1.2, 0, '\\', '#3a3a3a'); put(cx + 1, 0, '/', '#3a3a3a');
  });

  /* --- Garden meadow (scenes.js garden) -------------------------- */
  // A seamless strip of daisies, tulips, sunflowers and mushrooms; frames sway in the wind.
  const meadow = (G, scale = 1) => {
    const cols = 64, rows = 15, ground = rows - 1;
    const flowers = [];
    for (let x = 3, i = 0; x < cols - 2; x += 5 + Math.floor(hash(i, 4) * 3), i++) {
      flowers.push({ x, h: 4 + Math.round(hash(i, 9) * 5), kind: [0, 1, 0, 3, 1, 2, 0, 1, 3, 0, 1, 2][i % 12], phase: hash(i, 5) * 6.28 });
    }
    return sheet(loop(4), cols, rows, (put, phase) => {
      const wrap = (x, y, g, fg, bg) => put(((Math.round(x) % cols) + cols) % cols, y, g, fg, bg);
      for (let c = 0; c < cols; c++) {
        const sway = Math.sin(phase + c * 0.6);
        put(c, ground, sway > 0.3 ? '/' : sway < -0.3 ? '\\' : '|', G.grass, G.stem);
        if (hash(c, 2) < 0.5) put(c, ground - 1, sway > 0 ? "'" : ',', G.grass);
      }
      for (const f of flowers) {
        if (f.kind === 3) {
          // A little mushroom.
          wrap(f.x - 1, ground - 2, '(', G.ink, G.mush); wrap(f.x, ground - 2, 'o', G.white, G.mush); wrap(f.x + 1, ground - 2, ')', G.ink, G.mush);
          wrap(f.x, ground - 1, '|', G.ink, G.white);
          continue;
        }
        const wind = Math.sin(phase + (f.x / cols) * 6.28 * 2 + f.phase * 0.2) * 0.9;
        const bendAt = k => wind * Math.pow(k / f.h, 2) * 2.2;
        for (let k = 1; k <= f.h; k++) {
          const slope = bendAt(k) - bendAt(k - 1);
          wrap(f.x + bendAt(k), ground - k, slope > 0.25 ? '/' : slope < -0.25 ? '\\' : '|', G.stem);
        }
        const hx = Math.round(f.x + bendAt(f.h)), hy = ground - f.h - 1;
        const leafY = ground - Math.round(f.h * 0.45), leafX = Math.round(f.x + bendAt(Math.round(f.h * 0.45)));
        wrap(leafX - 1, leafY, '(', G.ink, G.leaf); wrap(leafX + 1, leafY - 1, ')', G.ink, G.leaf);
        if (f.kind === 0) {
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const d = Math.hypot(dx, dy * 1.1);
            if (d > 2.4 || d < 0.5) continue;
            wrap(hx + dx, hy - 2 + dy, d > 1.6 ? 'o' : '*', G.ink, G.white);
          }
          wrap(hx, hy - 2, '@', G.ink, G.centre);
        } else if (f.kind === 1) {
          const col = f.x % 2 ? G.tulip : G.tulipB;
          [['/', -1, -2], ['V', 0, -2], ['\\', 1, -2], ['(', -1, -1], ['|', 0, -1], [')', 1, -1], ['\\', -1, 0], ['_', 0, 0], ['/', 1, 0]]
            .forEach(([g, dx, dy]) => wrap(hx + dx, hy + dy, g, G.ink, col));
        } else {
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const d = Math.hypot(dx, dy * 1.1);
            if (d > 2.5) continue;
            if (d < 1.3) wrap(hx + dx, hy - 2 + dy, '#', G.white, G.ink);
            else wrap(hx + dx, hy - 2 + dy, '*', G.ink, G.sunPetal);
          }
        }
      }
    }, { scale, vertical: true });
  };

  /* --- Scenery tiles --------------------------------------------- */
  // A repeating tile of loose glyphs (dashes, bubbles, stars, fireflies).
  function scatter(cols, rows, count, pick, seed = 1, scale = 1) {
    return sheet([0], cols, rows, put => {
      for (let i = 0; i < count; i++) {
        const [glyph, color] = pick(i);
        put(hash(i, seed) * cols, hash(i, seed + 1) * rows, glyph, color);
      }
    }, { scale }).url;
  }
  // Lily pads with the odd lotus, placed along the edges (scenes.js koi).
  function pads(pal, scale = 1) {
    const cols = 70, rows = 46;
    return sheet([0], cols, rows, put => {
      [[7, 6, 3.6, 0.4, true], [52, 9, 3, 2.2, false], [30, 21, 2.4, 4.4, false], [63, 31, 3.4, 1.3, true], [12, 37, 2.8, 5.6, false], [44, 41, 2.2, 3.1, false]].forEach(([px, py, R, notch, lotus]) => {
        for (let cy = Math.floor(py - R); cy <= py + R; cy++) for (let cx = Math.floor(px - R); cx <= px + R; cx++) {
          const dx = cx + 0.5 - px, dy = cy + 0.5 - py, d = Math.hypot(dx, dy);
          if (d > R) continue;
          const an = Math.atan2(dy, dx) - notch;
          if (Math.abs(Math.atan2(Math.sin(an), Math.cos(an))) < 0.3 * (d / R) + 0.03) continue;
          if (d > R - 1) put(cx, cy, '-', pal.pad);
          else put(cx, cy, 'vVwx'[Math.floor(hash(cx, cy) * 4)], pal.padInk, hash(cx + 2, cy) < 0.35 ? pal.padDark : pal.pad);
        }
        if (lotus) {
          put(px, py, '@', pal.red, pal.lotus);
          put(px - 1, py, '%', pal.red, pal.lotus); put(px + 1, py, '%', pal.red, pal.lotus); put(px, py - 1, '%', pal.red, pal.lotus);
        }
      });
    }, { scale }).url;
  }
  // Soft clouds: a solid core and an airy edge (scenes.js balloon).
  function clouds(pal, scale = 1, alpha = 1) {
    const cols = 60, rows = 8;
    return sheet([0], cols, rows, put => {
      [[10, 3, 6], [36, 5, 8], [54, 2.5, 4.5]].forEach(([x, y, w]) => {
        for (let cy = Math.floor(y - 2); cy <= y + 1; cy++) for (let cx = Math.floor(x - w * 1.6); cx <= x + w * 1.6; cx++) {
          const d = Math.hypot((cx + 0.5 - x) / 1.6, (cy + 0.5 - y) * 1.4);
          if (d > w * 0.9) continue;
          const wx = ((cx % cols) + cols) % cols;
          if (d > w * 0.55) { put(wx, cy, hash(cx, cy) < 0.5 ? '.' : ':', pal.shade); continue; }
          const under = cy >= y + 0.5;
          // Without tiles (at sunset) the core is a denser weave of glyphs.
          if (pal.airy) put(wx, cy, under ? '=' : '+:*'[Math.floor(hash(cx, cy) * 3)], under ? pal.shade : pal.cloud);
          else put(wx, cy, under ? '=' : '.:'[Math.floor(hash(cx, cy) * 2)], pal.shade, under ? pal.shade : pal.cloud);
        }
      });
    }, { scale, gap: 0, alpha }).url;
  }
  function moon(scale = 1) {
    const r = 4.5;
    return sheet([0], 11, 11, put => {
      for (let cy = 0; cy < 11; cy++) for (let cx = 0; cx < 11; cx++) {
        const dx = cx + 0.5 - 5.5, dy = cy + 0.5 - 5.5, d = Math.hypot(dx, dy) / r;
        if (d > 1) continue;
        const shadow = Math.hypot(dx + r * 0.6, dy - r * 0.15) < r * 0.9;
        if (shadow) continue;
        put(cx, cy, ramp(0.7 + (1 - d) * 0.3, cx, cy, 0.6), '#b8a874', d > 0.8 ? '#e9dcb0' : '#f6ecc6');
      }
    }, { scale, gap: 0 });
  }
  function sun(day, scale = 1) {
    const r = 4.6;
    return sheet([0], 11, 11, put => {
      for (let cy = 0; cy < 11; cy++) for (let cx = 0; cx < 11; cx++) {
        const d = Math.hypot(cx + 0.5 - 5.5, cy + 0.5 - 5.5);
        if (d > r) continue;
        put(cx, cy, ramp(1 - d / r * 0.6, cx, cy, 0.8), day ? '#d99a2b' : '#c8503a', day ? '#ffd76a' : cy < 5 ? '#ffc35c' : cy < 7 ? '#ff9a52' : '#ff7a4a');
      }
    }, { scale, gap: 0 });
  }
  // Rolling hills, as tiles (a seamless strip).
  function hills(pal, scale = 1) {
    const cols = 96, rows = 10;
    return sheet([0], cols, rows, put => {
      for (let x = 0; x < cols; x++) {
        const t = (x / cols) * TAU;
        const top = rows * 0.32 + Math.sin(t * 2) * 1.6 + Math.sin(t * 5 + 1) * 0.8;
        for (let y = Math.max(0, Math.floor(top)); y < rows; y++) {
          const edge = y - top < 1;
          put(x, y, edge ? (Math.sin(t * 3) > 0 ? '^' : '_') : '"\',.'[Math.floor(hash(x, y) * 4)], edge ? pal.edge : pal.ink, edge ? pal.near : y > rows * 0.7 ? pal.far : pal.near);
        }
      }
    }, { scale, gap: 0 });
  }
  // Dithered gradients, one pixel per dither cell (scaled up with pixelated rendering).
  function gradient(w, h, stops, invert) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let t = y / (h - 1);
      if (invert) t = 1 - t;
      const scaled = Math.max(0, Math.min(stops.length - 1.001, Math.pow(t, 1.4) * (stops.length - 1)));
      const low = Math.floor(scaled);
      const color = stops[scaled - low > BAYER[(y % 4) * 4 + (x % 4)] ? low + 1 : low];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
    return canvas.toDataURL('image/png');
  }

  const out = {};
  for (const p of ['claude', 'openai', 'gemini', 'opencode']) {
    out['koi-' + p] = koi(P.koi[p], { claude: 7.3, openai: 2.1, gemini: 4.8, opencode: 9.6 }[p]);
    out['jelly-' + p] = jelly(P.jelly[p], { claude: 4.4, openai: 5, gemini: 4.2, opencode: 3.8 }[p]);
    out['balloon-' + p] = balloon(P.balloon[p]);
    out['butterfly-' + p] = butterfly(P.wing[p]);
  }
  out.reefKoi = koi(P.koi.claude, 7.3, 20);
  out.reefShark = shark(P.shark);
  out.reefJelly = jelly(P.jelly.gemini, 4.2);
  out.reefSchool = school(P.koi.opencode);
  out.farBalloonA = balloon(P.balloon.claude, 3.2, 1, true);
  out.farBalloonB = balloon(P.balloon.gemini, 2.6, 1, true);

  const dash = (colors) => i => [hash(i, 9) < 0.3 ? '=' : '-', colors[Math.floor(hash(i, 7) * colors.length)]];
  const bubble = colors => i => [hash(i, 9) < 0.5 ? 'o' : '.', colors[Math.floor(hash(i, 7) * colors.length)]];
  const star = colors => i => ['.', '.', '+', '*', "'"][Math.floor(hash(i, 9) * 5)] && [['.', '.', '+', '*', "'"][Math.floor(hash(i, 9) * 5)], colors[Math.floor(hash(i, 7) * colors.length)]];
  const fly = colors => i => [hash(i, 9) < 0.4 ? '*' : '.', colors[Math.floor(hash(i, 7) * colors.length)]];

  out.waterDark = scatter(30, 30, 16, dash(['#24303d', '#1d2836', '#2c3a4a']), 1);
  out.waterLight = scatter(30, 30, 16, dash(['#b9cde0', '#c6d6e4', '#a9c3db']), 1);
  out.bubblesDark = scatter(30, 30, 9, bubble(['#2b3a52', '#3a4c68', '#46597a']), 3);
  out.bubblesLight = scatter(30, 30, 9, bubble(['#a9c8e6', '#9cc1e6', '#b7d5f1']), 3);
  out.abyssBubbles = scatter(30, 30, 9, bubble(['#2a2f52', '#3a3470', '#46407e']), 5);
  out.starsDark = scatter(36, 20, 22, star(['#5d6b8c', '#8e9cc0', '#e9e2c4', '#46557a']), 7);
  out.firefliesDark = scatter(32, 32, 10, fly(['#f4e27a', '#d7c65f', '#fff1a8']), 11);
  out.pollenLight = scatter(32, 32, 8, fly(['#d7c65f', '#f3c84b', '#b9cde0']), 11);
  out.padsDark = pads({ pad: '#24483a', padDark: '#1d3c30', padInk: '#6aa58a', lotus: '#ece6ff', red: '#b8577a' });
  out.padsLight = pads({ pad: '#a9d1b8', padDark: '#8cc1a0', padInk: '#4f8a6a', lotus: '#ffffff', red: '#e2554a' });
  out.cloudsSunset = clouds({ cloud: '#d98a8e', shade: '#9a5068', airy: true }, 1, 0.7);
  out.cloudsDay = clouds({ cloud: '#ffffff', shade: '#d6e4f1' });
  out.moon = moon();
  out.sunSunset = sun(false);
  out.sunDay = sun(true);
  out.hillsSunset = hills({ near: '#3a1838', far: '#2a1230', edge: '#ff9a7a', ink: '#5a2a4a' });
  out.hillsDay = hills({ near: '#a7c79a', far: '#8fb986', edge: '#4f7a46', ink: '#6f9f62' });
  out.meadowDay = meadow(P.garden.day);
  out.meadowNight = meadow(P.garden.night);

  out.reefDark = gradient(160, 100, [null, '#0c1016', '#0e1520', '#111b2a', '#142236']);
  out.reefLight = gradient(160, 100, [null, '#eef4f9', '#e1edf6', '#d3e5f2', '#c4dcef']);
  out.nightSky = gradient(160, 100, [null, '#0b0d14', '#0e1220', '#121a2c', '#17213a'], true);
  out.dayPond = gradient(160, 100, [null, '#eef4f1', '#e3eee9', '#d6e8e0']);
  out.abyssDark = gradient(160, 100, [null, '#0d0c14', '#12101e', '#18142a', '#1e1836']);
  out.abyssLight = gradient(160, 100, [null, '#f1f0fa', '#e6e4f6', '#dcd8f2', '#d0cbee']);
  out.gardenNight = gradient(160, 100, [null, '#0b0f14', '#0d1418', '#101a18', '#132018']);
  out.gardenDay = gradient(160, 100, [null, '#eef4fb', '#e6f0f6', '#e3efe8', '#e4f0df']);
  out.sunsetSky = gradient(160, 110, [null, '#140d1c', '#21122a', '#371838', '#5a2140', '#8e3140', '#c4503f']);
  out.daySky = gradient(160, 110, [null, '#cfe3f5', '#d8e8f6', '#e3eef8', '#eef4fb', '#f8efe4']);
  return out;
}

/* ------------------------------------------------------------------ */
/* Provider detection, after Koi pond                                  */
/* ------------------------------------------------------------------ */

const NS = ':not([data-side-chat-pane] *)';
const area = '[data-workspace-area="conversation"]' + NS;
const viewport = area + ' > [data-assistant-citation-viewport]';
const group = '[data-subagent-group]' + NS;
const avatar = n => `${group} > [aria-expanded] > [aria-hidden="true"] > span:nth-child(${n})`;
const loose = '[data-v2-item-type="subagent"]:not([data-subagent-group] *, [data-side-chat-pane] *)';
// The start of the Gemini logo T3 Code draws as an embedded PNG.
const GEMINI_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAQAElEQVR4nOx9CbhsVXXmWvucq';
const logo = {
  claude: ':is([data-provider-kind="claude"], [class*="text-[#d97757]"], [style*="#d97757" i])',
  gemini: `:is([data-provider-kind="gemini"], [class*="text-[#5b87bf]"], [style*="#5b87bf" i], img[src*="gemini" i], svg[viewBox="0 0 128 128"] image[href^="${GEMINI_PNG}"])`,
  opencode: ':is([data-provider-kind="opencode"], svg[viewBox="0 0 32 40"] path[d^="M24 8H8V32H24V8Z"])',
};
const modelNames = { claude: ['claude', 'opus', 'sonnet', 'haiku'], gemini: ['gemini', 'antigravity'], opencode: ['opencode'] };
const picker = '[data-chat-provider-model-picker]' + NS;
const pickerIs = p => [...modelNames[p].map(name => `${picker}[aria-label*="${name}" i]`), `${picker} ${logo[p]}`];

// Four creature slots: the main thread, then one per subagent (up to three).
const slots = [
  { el: area + '::before', active: area + ':active::before' },
  { el: area + '::after', has: [`${area}:has(${avatar(1)})::after`, `${area}:has(${loose})::after`], active: area + ':active::after' },
  { el: viewport + '::before', has: [`${viewport}:has(${avatar(2)})::before`], active: `${area}:active > [data-assistant-citation-viewport]::before` },
  { el: viewport + '::after', has: [`${viewport}:has(${avatar(3)})::after`], active: `${area}:active > [data-assistant-citation-viewport]::after` },
];
// A subagent's creature shows only while that subagent is running.
const running = [
  null,
  [`${area}:has(${group} > [aria-expanded="true"] ~ [data-slot="collapsible-panel"] [data-v2-item-type="subagent"]:nth-child(1) > [aria-hidden="true"] .bg-info)::after`,
    `${area}:has(${group} > [aria-expanded="false"] .text-info):has(${avatar(1)})::after`,
    `${area}:has(${loose} > [aria-hidden="true"] > .bg-info)::after`],
  [`${viewport}:has(${group} > [aria-expanded="true"] ~ [data-slot="collapsible-panel"] [data-v2-item-type="subagent"]:nth-child(2) > [aria-hidden="true"] .bg-info)::before`,
    `${viewport}:has(${group} > [aria-expanded="false"]:not([aria-description^="1 working"]) .text-info):has(${avatar(2)})::before`],
  [`${viewport}:has(${group} > [aria-expanded="true"] ~ [data-slot="collapsible-panel"] [data-v2-item-type="subagent"]:nth-child(3) > [aria-hidden="true"] .bg-info)::after`,
    `${viewport}:has(${group} > [aria-expanded="false"]:not([aria-description^="1 working"], [aria-description^="2 working"]) .text-info):has(${avatar(3)})::after`],
];
function providerSelectors(index, p) {
  if (index === 0) return pickerIs(p).flatMap(match => [
    `${area}:has(${match})::before`,
    `[data-chat-canvas]:has(> [data-workspace-area="composer"] ${match}) > ${area}::before`,
  ]);
  if (index === 1) return [`${area}:has(${avatar(1)} ${logo[p]})::after`, `${area}:has(${loose}:is([aria-description="Running"], [aria-description="Queued"], [aria-description="Waiting"]) ${logo[p]})::after`];
  const pseudo = index === 2 ? '::before' : '::after';
  return [`${viewport}:has(${avatar(index)} ${logo[p]})${pseudo}`];
}

/* ------------------------------------------------------------------ */
/* CSS                                                                 */
/* ------------------------------------------------------------------ */

const num = v => +v.toFixed(3);

// A sprite as custom properties: image, size, frame count.
function spriteVars(name, s) {
  return `--${name}: url("${s.url}"); --${name}-w: ${s.w}px; --${name}-h: ${s.h}px; --${name}-n: ${s.frames};`;
}
// The declarations that put sprite `name` on a slot, moving along `track`.
function creature(name, { track, duration, delay = 0, frameTime = 0.8, flip = false }) {
  return `--c-img: var(--${name}); --c-w: var(--${name}-w); --c-h: var(--${name}-h); --c-n: var(--${name}-n); --c-ft: ${frameTime}s; --c-track: ${track}; --c-dur: ${duration}s; --c-delay: ${delay}s; --c-flip: ${flip ? -1 : 1};`;
}

// A keyframe track from a function of t (0..1) returning [x, y] in percent of
// the chat. 0 puts the creature just off the left (top) edge, 100 just off the right (bottom).
function track(name, at, steps = 24) {
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const [x, y] = at(i / steps);
    return `${num((i / steps) * 100)}%{--tx:${num(x)};--ty:${num(y)}}`;
  });
  return `@keyframes ${name} { ${frames.join(' ')} }\n`;
}
const sin = (t, k = 1, p = 0) => Math.sin(t * Math.PI * 2 * k + p);
// Across the chat, left to right (or back), bobbing gently.
const swimAcross = (name, { y, bob = 1.2, waves = 2, reverse = false, phase = 0 }) =>
  track(name, t => [(reverse ? 1 - t : t) * 100, y + sin(t, waves, phase) * bob], 24);
// Up through the chat, swaying smoothly.
const riseUp = (name, { x, sway = 3, waves = 1.5, phase = 0 }) => track(name, t => [x + sin(t, waves, phase) * sway, (1 - t) * 100], 24);
// A closed, wandering loop (butterflies).
const wander = (name, { cx, cy, rx, ry, k = 3, phase = 0 }) => track(name, t => [
  cx + rx * sin(t, 1, phase) + rx * 0.35 * sin(t, k, phase * 2),
  cy + ry * sin(t, 2, phase + 1) + ry * 0.4 * sin(t, k + 2, phase)], 40);

function baseCss({ still, scatter }) {
  const all = slots.map(s => s.el).join(',\n');
  return `@keyframes ascii-frames { from { background-position: 0 0; } to { background-position: 100% 0; } }
@property --tx { syntax: "<number>"; inherits: false; initial-value: 50; }
@property --ty { syntax: "<number>"; inherits: false; initial-value: 50; }
${area} { position: relative; isolation: isolate; container-type: size; }
${all} {
  position: absolute;
  inset: 0 auto auto 0;
  z-index: -1;
  pointer-events: none;
  width: var(--c-w);
  height: var(--c-h);
  background: var(--c-img) 0 0 / calc(var(--c-n) * 100%) 100% no-repeat;
  translate: calc(var(--tx) * (100cqw + var(--c-w)) / 100 - var(--c-w)) calc(var(--ty) * (100cqh + var(--c-h)) / 100 - var(--c-h));
  scale: var(--c-flip, 1) 1;
  transform: none;
  transition: transform 1.6s cubic-bezier(.32, .72, 0, 1), opacity .85s ease;
  animation: ascii-frames var(--c-ft) steps(var(--c-n), jump-none) infinite, var(--c-track) var(--c-dur) linear var(--c-delay) infinite;
  animation-play-state: var(--theme-motion-state, running);
}
${slots[0].el} { content: ""; }
${slots.slice(1).flatMap(s => s.has).join(',\n')} { content: ""; opacity: 0; }
${running.slice(1).flat().join(',\n')} { opacity: 1; }
:root[data-paused] ${area}::before, :root[data-paused] ${area}::after, :root[data-paused] ${viewport}::before, :root[data-paused] ${viewport}::after { animation-play-state: paused; }
/* Click anywhere in the chat and everything darts away. */
${slots.map((s, i) => `${s.active} { transform: translate(${scatter[i].map(v => v + 'cqmin').join(', ')}); transition: transform 220ms cubic-bezier(.23, 1, .32, 1), opacity .85s ease; }`).join('\n')}
@media (prefers-reduced-motion: reduce) {
  ${all} { animation: none !important; transition: none; }
${slots.map((s, i) => `  ${s.el} { --tx: ${still[i][0]}; --ty: ${still[i][1]}; }`).join('\n')}
}
`;
}

// Main slot defaults to OpenAI; provider matches override. Sub slots do the same with their avatar.
function providerRules(kinds) {
  let css = '';
  slots.forEach((slot, index) => {
    css += `${slot.el} { ${creature(...kinds[index].openai)} }\n`;
    for (const p of ['claude', 'gemini', 'opencode']) css += `${providerSelectors(index, p).join(',\n')} { ${creature(...kinds[index][p])} }\n`;
  });
  return css;
}

// The two appearances: a dark one and a light one, both with the app's full set of surfaces.
function palettes(dark, light) {
  const mk = (c, isDark) => ({
    canvas: c.canvas, chrome: c.chrome, toolbar: c.canvas, sidebar: c.chrome, sidebarForeground: c.text, sidebarMutedForeground: c.muted,
    sidebarRowActive: c.row, sidebarRowSelected: c.row, sidebarBorder: c.border, text: c.text, textMuted: c.muted, border: c.border,
    surface: c.surface, surfaceRaised: c.raised, surfaceOverlay: c.raised, messageSurface: c.message, messageForeground: c.text,
    accent: c.accent, accentForeground: c.accentInk, focus: c.accent, codeBackground: c.surface,
    messageAction: c.accent, messageActionForeground: c.accentInk, ...(isDark ? {} : { input: c.border }),
  });
  const colors = mk(dark, true);
  return { appearance: 'dark', canvas: dark.canvas, accent: dark.accent, colors, variants: { light: mk(light, false) } };
}
const darkBase = (canvas, accent, accentInk = '#0b0b0c') => ({ canvas, accent, accentInk, chrome: '#0b0b0c', text: '#ededea', muted: '#8e8e8a', row: '#1d1d20', border: '#202024', surface: '#121214', raised: '#141416', message: '#1a1a1d' });
const lightBase = (canvas, accent, extra = {}) => ({ canvas, accent, accentInk: '#ffffff', chrome: '#f7f7f5', text: '#1d1d1f', muted: '#5f6368', row: '#e8e8e4', border: '#d9d9d4', surface: '#ffffff', raised: '#ffffff', message: '#ececea', ...extra });

const light = ':root:not(.dark)';
const motion = 'animation-play-state: var(--theme-motion-state, running);';

/* ------------------------------------------------------------------ */
/* Themes                                                              */
/* ------------------------------------------------------------------ */

function reefTheme(s) {
  const tracks = [
    swimAcross('reef-a', { y: 66, bob: 10 }), swimAcross('reef-b', { y: 30, reverse: true, bob: 8, phase: 1 }),
    swimAcross('reef-c', { y: 80, bob: 6, phase: 2 }), swimAcross('reef-d', { y: 16, reverse: true, bob: 9, phase: 3 }),
    riseUp('reef-rise-a', { x: 74, sway: 3 }), riseUp('reef-rise-b', { x: 18, sway: 2.5, phase: 1 }), riseUp('reef-rise-c', { x: 50, sway: 3.5, phase: 2 }), riseUp('reef-rise-d', { x: 88, sway: 2, phase: 3 }),
  ].join('');
  // Claude: koi. OpenAI: shark. Gemini: jellyfish. OpenCode: a little school of koi.
  const lanes = ['a', 'b', 'c', 'd'];
  const kinds = lanes.map((lane, i) => {
    const flip = i % 2 === 1;
    return {
      claude: ['reefKoi', { track: 'reef-' + lane, duration: 36 + i * 4, delay: -(8 + i * 11), frameTime: 0.75, flip }],
      openai: ['reefShark', { track: 'reef-' + lane, duration: 52 + i * 5, delay: -(20 + i * 9), frameTime: 1.3, flip }],
      gemini: ['reefJelly', { track: 'reef-rise-' + lane, duration: 44 + i * 5, delay: -(14 + i * 10), frameTime: 1.6 }],
      opencode: ['reefSchool', { track: 'reef-' + lane, duration: 28 + i * 3, delay: -(5 + i * 7), frameTime: 0.55, flip }],
    };
  });
  const css = `:root { ${['reefKoi', 'reefShark', 'reefJelly', 'reefSchool'].map(k => spriteVars(k, s[k])).join(' ')} }
@keyframes reef-drift { to { background-position: -360px 0, 0 -360px, 0 0; } }
${area} {
  background: url("${s.waterDark}") 0 0 / 360px 360px repeat, url("${s.bubblesDark}") 0 0 / 360px 360px repeat, url("${s.reefDark}") center / 100% 100% no-repeat, #0c1016 !important;
  image-rendering: pixelated;
  animation: reef-drift 70s linear infinite;
  ${motion}
}
${light} ${area} { background: url("${s.waterLight}") 0 0 / 360px 360px repeat, url("${s.bubblesLight}") 0 0 / 360px 360px repeat, url("${s.reefLight}") center / 100% 100% no-repeat, #eef4f9 !important; }
${tracks}
${baseCss({ still: [[30, 62], [62, 24], [14, 18], [70, 76]], scatter: [[16, -16], [-16, 14], [18, 16], [-14, -16]] })}
${providerRules(kinds)}`;
  return {
    author,
    description: 'An ASCII reef from romeiro.dev: a koi, a shark, a jellyfish and a little school, one per provider. Click the chat and they dart away.',
    tags: ['Animated', 'ASCII', 'Nature', 'Interactive'],
    theme: { version: 1, id: 'ascii-reef', name: 'ASCII Reef', ...palettes(darkBase('#0c1016', '#7cc0ef'), lightBase('#eef4f9', '#1f7fd0', { chrome: '#f4f8fc', row: '#dde8f2', border: '#d3e0ec', message: '#e3edf6' })), css },
  };
}

function nightTheme(s) {
  const tracks = [
    swimAcross('night-a', { y: 72, bob: 10 }), swimAcross('night-b', { y: 40, reverse: true, bob: 8, phase: 1 }),
    swimAcross('night-c', { y: 86, bob: 6, phase: 2 }), swimAcross('night-d', { y: 56, reverse: true, bob: 9, phase: 3 }),
  ].join('');
  // Every provider gets its own koi; the speeds differ too.
  const speed = { claude: 40, openai: 48, gemini: 36, opencode: 44 };
  const kinds = ['a', 'b', 'c', 'd'].map((lane, i) => Object.fromEntries(['claude', 'openai', 'gemini', 'opencode'].map(p =>
    [p, ['koi-' + p, { track: 'night-' + lane, duration: speed[p] + i * 3, delay: -(6 + i * 13), frameTime: { claude: 0.75, openai: 0.9, gemini: 0.65, opencode: 0.8 }[p], flip: i % 2 === 1 }]])));
  const css = `:root { ${['claude', 'openai', 'gemini', 'opencode'].map(p => spriteVars('koi-' + p, s['koi-' + p])).join(' ')} }
@keyframes night-drift { to { background-position: -432px 0, -840px 0, 0 0, calc(100% - 7%) 7%, 0 0; } }
${area} {
  background: url("${s.starsDark}") 0 0 / 432px 240px repeat-x, url("${s.padsDark}") 0 0 / 840px 552px repeat, url("${s.waterDark}") 0 0 / 360px 360px repeat,
    url("${s.moon.url}") calc(100% - 7%) 7% / 132px 132px no-repeat, url("${s.nightSky}") center / 100% 100% no-repeat, #0b0d14 !important;
  background-position: 0 0, 0 0, 0 0, calc(100% - 7%) 7%, 0 0;
  image-rendering: pixelated;
  animation: night-drift 160s linear infinite;
  ${motion}
}
${light} ${area} {
  background: url("${s.padsLight}") 0 0 / 840px 552px repeat, url("${s.waterLight}") 0 0 / 360px 360px repeat, url("${s.dayPond}") center / 100% 100% no-repeat, #eef4f1 !important;
  animation: none;
}
${tracks}
${baseCss({ still: [[26, 68], [60, 36], [12, 82], [70, 52]], scatter: [[16, -16], [-16, 14], [18, 16], [-14, -16]] })}
${providerRules(kinds)}`;
  return {
    author,
    description: 'The romeiro.dev koi pond at night: lily pads, stars, a moon, and a koi in each provider’s colors. Click the chat and they scatter.',
    tags: ['Animated', 'ASCII', 'Dither', 'Interactive'],
    theme: { version: 1, id: 'ascii-night', name: 'ASCII Night', ...palettes(darkBase('#0b0d14', '#e9d58a'), lightBase('#eef4f1', '#2f7a55', { chrome: '#f4f8f6', row: '#dcebe3', border: '#d0e2d8', message: '#e2eee8' })), css },
  };
}

function jelliesTheme(s) {
  const tracks = [
    riseUp('jelly-a', { x: 72, sway: 3 }), riseUp('jelly-b', { x: 22, sway: 4, phase: 1 }),
    riseUp('jelly-c', { x: 48, sway: 3.5, phase: 2 }), riseUp('jelly-d', { x: 86, sway: 2, phase: 3 }),
  ].join('');
  const speed = { claude: 34, openai: 46, gemini: 40, opencode: 30 };
  const pulse = { claude: 1.4, openai: 1.9, gemini: 1.6, opencode: 1.15 };
  const kinds = ['a', 'b', 'c', 'd'].map((lane, i) => Object.fromEntries(['claude', 'openai', 'gemini', 'opencode'].map(p =>
    [p, ['jelly-' + p, { track: 'jelly-' + lane, duration: speed[p] + i * 4, delay: -(10 + i * 9), frameTime: pulse[p] }]])));
  const css = `:root { ${['claude', 'openai', 'gemini', 'opencode'].map(p => spriteVars('jelly-' + p, s['jelly-' + p])).join(' ')} }
@keyframes jelly-bubbles { to { background-position: 0 -360px, 0 0; } }
${area} {
  background: url("${s.abyssBubbles}") 0 0 / 360px 360px repeat, url("${s.abyssDark}") center / 100% 100% no-repeat, #0d0c14 !important;
  image-rendering: pixelated;
  animation: jelly-bubbles 40s linear infinite;
  ${motion}
}
${light} ${area} { background: url("${s.bubblesLight}") 0 0 / 360px 360px repeat, url("${s.abyssLight}") center / 100% 100% no-repeat, #f1f0fa !important; }
${tracks}
${baseCss({ still: [[60, 30], [18, 50], [42, 12], [82, 60]], scatter: [[0, -18], [-6, -14], [6, -20], [0, -16]] })}
${providerRules(kinds)}`;
  return {
    author,
    description: 'Jellyfish from romeiro.dev pulse up through dithered water, a different glow, size and beat for each provider. Click the chat and they jump.',
    tags: ['Animated', 'Dither', 'Nature', 'Interactive'],
    theme: { version: 1, id: 'dither-jellies', name: 'Dither Jellies', ...palettes(darkBase('#0d0c14', '#a194ee'), lightBase('#f1f0fa', '#5f54ad', { chrome: '#f7f6fc', row: '#e4e1f4', border: '#dad6ee', message: '#e8e6f6' })), css },
  };
}

const composerArea = '[data-workspace-area="composer"]' + NS;

function gardenTheme(s) {
  const tracks = [
    wander('garden-a', { cx: 30, cy: 34, rx: 20, ry: 12, k: 3 }),
    wander('garden-b', { cx: 68, cy: 28, rx: 18, ry: 10, k: 4, phase: 1.3 }),
    wander('garden-c', { cx: 50, cy: 46, rx: 26, ry: 9, k: 3, phase: 2.6 }),
    wander('garden-d', { cx: 22, cy: 22, rx: 14, ry: 10, k: 5, phase: 4 }),
  ].join('');
  const speed = { claude: 30, openai: 38, gemini: 34, opencode: 26 };
  const flap = { claude: 0.36, openai: 0.44, gemini: 0.4, opencode: 0.32 };
  const kinds = ['a', 'b', 'c', 'd'].map((lane, i) => Object.fromEntries(['claude', 'openai', 'gemini', 'opencode'].map(p =>
    [p, ['butterfly-' + p, { track: 'garden-' + lane, duration: speed[p] + i * 4, delay: -(3 + i * 7), frameTime: flap[p] }]])));
  const m = s.meadowNight;
  const css = `:root { ${['claude', 'openai', 'gemini', 'opencode'].map(p => spriteVars('butterfly-' + p, s['butterfly-' + p])).join(' ')} }
@keyframes garden-fireflies { to { background-position: 40px -384px, 0 0; } }
@keyframes garden-sway { to { background-position: 0 -${m.h * m.frames}px; } }
${area} {
  background: url("${s.firefliesDark}") 0 0 / 384px 384px repeat, url("${s.gardenNight}") center / 100% 100% no-repeat, #0b0f14 !important;
  image-rendering: pixelated;
  animation: garden-fireflies 46s linear infinite;
  ${motion}
}
${light} ${area} { background: url("${s.pollenLight}") 0 0 / 384px 384px repeat, url("${s.gardenDay}") center / 100% 100% no-repeat, #eef4fb !important; }
/* The meadow grows along the bottom of the chat, behind the composer. */
${composerArea} { isolation: isolate; }
${composerArea}::before {
  content: "";
  position: absolute;
  inset: auto 0 0 0;
  height: ${m.h}px;
  z-index: -1;
  pointer-events: none;
  background: url("${m.url}") 0 0 / ${m.w}px ${m.h * m.frames}px repeat-x;
  animation: garden-sway 3s steps(${m.frames}) infinite;
  ${motion}
}
${light} ${composerArea}::before { background-image: url("${s.meadowDay.url}"); }
:root[data-paused] ${composerArea}::before { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { ${composerArea}::before, ${area} { animation: none !important; } }
${tracks}
${baseCss({ still: [[30, 30], [66, 24], [48, 44], [20, 18]], scatter: [[14, -16], [-16, -12], [16, -14], [-14, -16]] })}
${providerRules(kinds)}`;
  return {
    author,
    description: 'The romeiro.dev garden: daisies, tulips and sunflowers sway along the chat, with a butterfly for each provider. Click the chat to scatter them.',
    tags: ['Animated', 'ASCII', 'Nature', 'Interactive'],
    theme: { version: 1, id: 'ascii-garden', name: 'ASCII Garden', ...palettes(darkBase('#0b0f14', '#9b8cf0'), lightBase('#eef4fb', '#4f7a46', { chrome: '#f5f8fb', row: '#e0eae0', border: '#d6e2d6', message: '#e4ede4' })), css },
  };
}

function balloonsTheme(s) {
  const tracks = [
    riseUp('sunset-a', { x: 70, sway: 2.5, waves: 1 }), riseUp('sunset-b', { x: 24, sway: 3, waves: 1.2, phase: 1 }),
    riseUp('sunset-c', { x: 46, sway: 2, waves: 0.8, phase: 2 }), riseUp('sunset-d', { x: 86, sway: 2.5, waves: 1.1, phase: 3 }),
  ].join('');
  const speed = { claude: 70, openai: 86, gemini: 78, opencode: 64 };
  const kinds = ['a', 'b', 'c', 'd'].map((lane, i) => Object.fromEntries(['claude', 'openai', 'gemini', 'opencode'].map(p => {
    const duration = speed[p] + i * 9;
    return [p, ['balloon-' + p, { track: 'sunset-' + lane, duration, delay: -Math.round(duration * (0.42 + i * 0.15)), frameTime: 0.9 }]];
  })));
  const fa = s.farBalloonA, fb = s.farBalloonB;
  const css = `:root { ${['claude', 'openai', 'gemini', 'opencode'].map(p => spriteVars('balloon-' + p, s['balloon-' + p])).join(' ')} }
@keyframes sunset-drift {
  from { background-position: -40px 22%, 110% 34%, 0 12%, 0 100%, 50% calc(100% - 44px), 0 0; }
  to { background-position: calc(100% + 40px) 18%, -10% 30%, -720px 12%, 0 100%, 50% calc(100% - 44px), 0 0; }
}
${area} {
  background:
    url("${fa.url}") -40px 22% / ${fa.w}px ${fa.h}px no-repeat,
    url("${fb.url}") 110% 34% / ${fb.w}px ${fb.h}px no-repeat,
    url("${s.cloudsSunset}") 0 12% / 720px 96px repeat-x,
    url("${s.hillsSunset.url}") 0 100% / ${s.hillsSunset.w}px ${s.hillsSunset.h}px repeat-x,
    url("${s.sunSunset.url}") 50% calc(100% - 44px) / 132px 132px no-repeat,
    url("${s.sunsetSky}") center / 100% 100% no-repeat,
    #140d1c !important;
  image-rendering: pixelated;
  animation: sunset-drift 140s linear infinite;
  ${motion}
}
${light} ${area} {
  background:
    url("${fa.url}") -40px 22% / ${fa.w}px ${fa.h}px no-repeat,
    url("${fb.url}") 110% 34% / ${fb.w}px ${fb.h}px no-repeat,
    url("${s.cloudsDay}") 0 12% / 720px 96px repeat-x,
    url("${s.hillsDay.url}") 0 100% / ${s.hillsDay.w}px ${s.hillsDay.h}px repeat-x,
    url("${s.sunDay.url}") 50% calc(100% - 44px) / 132px 132px no-repeat,
    url("${s.daySky}") center / 100% 100% no-repeat,
    #eef4fb !important;
}
@media (prefers-reduced-motion: reduce) { ${area} { animation: none !important; } }
${tracks}
${baseCss({ still: [[64, 40], [20, 58], [42, 22], [82, 50]], scatter: [[0, -22], [2, -16], [-2, -26], [0, -19]] })}
/* Subagent balloons fly farther off, so they look smaller. */
${slots[1].el} { scale: .8; }
${slots[2].el} { scale: .68; }
${slots[3].el} { scale: .88; }
${providerRules(kinds)}`;
  return {
    author,
    description: 'The romeiro.dev hot-air balloons drift up through a dithered sky over ASCII hills, a different balloon for each provider. Click the chat and they rise.',
    tags: ['Animated', 'ASCII', 'Dither', 'Interactive'],
    theme: { version: 1, id: 'sunset-balloons', name: 'Sunset Balloons', ...palettes(darkBase('#140d1c', '#ff8a4c'), lightBase('#eef4fb', '#e8694a', { chrome: '#f6f9fc', row: '#e2ebf4', border: '#d6e2ee', message: '#e6eef6' })), css },
  };
}

/* ------------------------------------------------------------------ */

const font = (await readFile(join(root, 'scripts/assets/ascii/geist-mono-latin.woff2'))).toString('base64');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<style>@font-face { font-family: GeistMono; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 100 900; }</style><span style="font-family: GeistMono">.</span>`);
  await page.evaluate(() => document.fonts.ready);
  const raw = await page.evaluate(renderSprites, P);
  if (process.env.DUMP_SPRITES) {
    for (const [key, value] of Object.entries(raw)) {
      const url = typeof value === 'string' ? value : value.url;
      await writeFile(join(process.env.DUMP_SPRITES, key + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  const sprites = JSON.parse(execFileSync('python3', [join(root, 'scripts/compress-png.py')], { input: JSON.stringify(raw), maxBuffer: 1 << 26 }).toString());
  const only = process.argv.slice(2);
  for (const make of [reefTheme, nightTheme, jelliesTheme, gardenTheme, balloonsTheme]) {
    const pack = make(sprites);
    if (only.length && !only.includes(pack.theme.id)) continue;
    if (pack.theme.css.length > 100_000) console.warn(`${pack.theme.id}: CSS is ${pack.theme.css.length} characters`);
    const json = JSON.stringify(pack, null, 2) + '\n';
    if (json.length > 250_000) throw new Error(`${pack.theme.id}: package is ${json.length} bytes`);
    await writeFile(join(root, 'community', pack.theme.id + '.json'), json);
    console.log(pack.theme.id, (json.length / 1024).toFixed(1) + ' KB', 'css', pack.theme.css.length);
  }
} finally {
  await browser.close();
}
