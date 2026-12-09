// Brush strokes painted in code for the world round the painting: a copy of the bedroom's
// stroke painter, cut down to what the night needs. Colours
// are sampled from the painting (the 1800 px scan). Free of
// three and the page, so the sky's painter can use it in a worker (sky-worker.js); paint.js
// passes it all on with the textures.

// The painting's colours, as patches of the 1800 px reference (rough means).
export const NIGHT = {
  // Sky: the upper sky's deep blue, the middle sky's blue and the pale band above the hills.
  zenith: '#22356a',
  upper: '#3c5285',
  middle: '#5a7aa4',
  horizon: '#7590a6',
  // The long flowing bands of light strokes and the stars' colours.
  band: { dark: '#6f93c0', mid: '#8fb0d6', light: '#c3d3dc' },
  pale: '#d5dcb4',
  starCore: '#f0d860',
  starRing: { dark: '#c9d79a', mid: '#e8e2a0', light: '#f2f0dc' },
  // Land: the hills' blues and blue-greens, the bushes' dark greens, the village's ochres.
  hill: { dark: '#243a5c', mid: '#3d5f80', light: '#5f8496' },
  hillTop: { dark: '#16222e', mid: '#223442', light: '#34505c' },
  grass: { dark: '#1b3428', mid: '#2f5040', light: '#4f7458' },
  earth: { dark: '#3a3f3a', mid: '#5a5c48', light: '#7a7656' },
  wheat: { dark: '#3e4634', mid: '#5c6044', light: '#7e7a50' },
  bush: { dark: '#0f2224', mid: '#1f3c3a', light: '#3d5f55' },
  cypress: { dark: '#0c1a16', mid: '#1c3426', light: '#36543c' },
  olive: { dark: '#3d5458', mid: '#5f7a76', light: '#8ea294' },
  trunk: '#3a3428',
  stone: { dark: '#3e4658', mid: '#565e72', light: '#727a8c' },
  roof: { dark: '#4a3c34', mid: '#6a5040', light: '#86664c' },
  window: '#f0d860',
  dark: '#14204d',
};

/**
 * The painting's palettes: a k-means (in Lab, 8 to 10 colours) of its own pixels, each colour
 * with its share, dark to light. Sky by height band (the frame's rows 0-30%, 30-55% and 55% down
 * to the land, stars and moon left out); hills, far (the dark-topped hill), village (below the
 * tree band's top), bushes and cypress from their layer images inside the frame; from the 1800 px
 * reference: roofs (785,1178-835,1200; 1095,1335-1250,1395; 1228,1338-1300,1380), stone (the
 * church's walls and steeple, a row of house walls: 905,1160-995,1240; 1000,1160-1060,1240;
 * 1012,960-1028,1130; 1300,1250-1450,1275) and wheat (the yellowish pixels of the olive field
 * strip right of the village and the bush at the bottom left: 1450,1030-1760,1090;
 * 20,1280-160,1400; 1600,1000-1760,1150).
 */
export const PALETTES = {
  skyUpper: [['#1b2437', 0.041], ['#1f2b57', 0.087], ['#263777', 0.129], ['#283990', 0.101], ['#3b507a', 0.128], ['#3e599a', 0.128], ['#596771', 0.07], ['#5673a0', 0.167], ['#7d93ac', 0.093], ['#8c968c', 0.057]],
  skyMiddle: [['#1d2b3e', 0.04], ['#263b6e', 0.072], ['#405d82', 0.126], ['#3d5b9a', 0.12], ['#607072', 0.052], ['#577aa9', 0.172], ['#5e7c96', 0.138], ['#7f99b6', 0.102], ['#8b9c9e', 0.102], ['#aab49a', 0.076]],
  skyLow: [['#273540', 0.043], ['#283f6b', 0.07], ['#3e5f96', 0.096], ['#466589', 0.133], ['#566d77', 0.116], ['#5c7e9c', 0.13], ['#78877c', 0.077], ['#779199', 0.16], ['#97a574', 0.035], ['#9baa9d', 0.141]],
  hills: [['#19202d', 0.091], ['#1a2347', 0.115], ['#1d2a63', 0.097], ['#28398d', 0.119], ['#344568', 0.165], ['#334884', 0.096], ['#3d4d5d', 0.092], ['#606259', 0.054], ['#4b648f', 0.114], ['#6a7e8c', 0.057]],
  far: [['#171a22', 0.14], ['#20253b', 0.088], ['#1f2755', 0.038], ['#354466', 0.277], ['#3c4553', 0.046], ['#33468c', 0.06], ['#3448a2', 0.065], ['#49619a', 0.087], ['#587091', 0.141], ['#7b8fa0', 0.058]],
  village: [['#14171c', 0.172], ['#181f38', 0.087], ['#2c3333', 0.214], ['#2d3a4d', 0.118], ['#2a3a6b', 0.088], ['#2c3e90', 0.034], ['#48534d', 0.129], ['#5f6630', 0.018], ['#4f6682', 0.072], ['#778789', 0.067]],
  bushes: [['#171b19', 0.2], ['#1c2040', 0.07], ['#1e2430', 0.111], ['#22285e', 0.035], ['#2a342b', 0.196], ['#3e482a', 0.117], ['#444e47', 0.112], ['#475168', 0.042], ['#5a6426', 0.086], ['#828d82', 0.031]],
  cypress: [['#101312', 0.258], ['#151c18', 0.256], ['#271f17', 0.108], ['#1c2821', 0.105], ['#242826', 0.103], ['#39352a', 0.047], ['#343c39', 0.067], ['#51544d', 0.04], ['#7b7d6e', 0.013]],
  roof: [['#18181c', 0.142], ['#23273d', 0.089], ['#35322e', 0.238], ['#4a2c22', 0.068], ['#39483c', 0.104], ['#4b4d51', 0.187], ['#646d70', 0.169]],
  stone: [['#131518', 0.221], ['#242d3f', 0.123], ['#2d312f', 0.145], ['#36456d', 0.091], ['#4c5a62', 0.13], ['#6e7740', 0.012], ['#67798e', 0.136], ['#758285', 0.142]],
  wheat: [['#21291e', 0.125], ['#394236', 0.145], ['#3d492b', 0.121], ['#525d2f', 0.104], ['#526050', 0.15], ['#616d27', 0.087], ['#6b795c', 0.114], ['#849181', 0.155]],
};

/**
 * The painting's stroke size in degrees at the start lens, measured on the 1800 px reference
 * (23 sky strokes: length median 2.04, middle half 1.82-2.43; width median 0.22, 0.18-0.26;
 * 13 land strokes: length 2.03, 1.51-2.38; width 0.28, 0.24-0.29).
 */
export const STROKE_DEG = {
  sky: { len: [1.5, 3], width: [0.15, 0.35] },
  land: { len: [1.4, 2.8], width: [0.2, 0.34] },
};

const lum = (rgb) => (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
const parsed = new WeakMap();
function parse(palette) {
  let p = parsed.get(palette);
  if (!p) {
    p = palette.map(([hex, w]) => ({ rgb: hexToRgb(hex), w, l: lum(hexToRgb(hex)) }));
    parsed.set(palette, p);
  }
  return p;
}

/**
 * A colour [r, g, b] from a weighted palette, by its shares; `bias` above 0 favours its light
 * colours, below 0 its dark ones; `scale` multiplies the colour (below 1 darkens it).
 */
export function pickWeighted(palette, rand, bias = 0, scale = 1) {
  const p = parse(palette);
  let total = 0;
  for (const c of p) total += c.w * Math.exp(bias * (c.l - 0.35) * 6);
  let x = rand() * total;
  for (const c of p) {
    x -= c.w * Math.exp(bias * (c.l - 0.35) * 6);
    if (x <= 0) return c.rgb.map((v) => v * scale);
  }
  return p[p.length - 1].rgb.map((v) => v * scale);
}

/** The weighted mean colour [r, g, b] of a palette. */
export function paletteMean(palette, scale = 1) {
  const p = parse(palette);
  const out = [0, 0, 0];
  let total = 0;
  for (const c of p) {
    for (let k = 0; k < 3; k++) out[k] += c.rgb[k] * c.w;
    total += c.w;
  }
  return out.map((v) => (v / total) * scale);
}

export const rgbCss = (rgb) => `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`;

// Small seeded random generator so the night looks the same on every load.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The canvases made most recently (the ones being painted). Chrome records a canvas's calls and
// draws them later, at the end of the frame, in a task of its own; a pause (pacer) draws them
// first, so the time it measures is the real cost.
const recent = [];
const RECENT = 4;

// Painted on the CPU (see the bedroom's note: GPU canvases compile on a shared thread): a
// page canvas, or an OffscreenCanvas in a worker.
export function makeCanvas(w, h) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  recent.unshift(g);
  recent.length = Math.min(recent.length, RECENT);
  return [c, g];
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

// An [r, g, b] near `rgb`: the same shift on all channels plus a smaller one per channel.
export function jitterRgb(rgb, amount, rand) {
  const all = (rand() - 0.5) * 2 * amount * 255;
  const one = () => (rand() - 0.5) * amount * 0.6 * 255;
  return `rgb(${clamp255(rgb[0] + all + one())},${clamp255(rgb[1] + all + one())},${clamp255(rgb[2] + all + one())})`;
}

export function jitter(hex, amount, rand) {
  return jitterRgb(hexToRgb(hex), amount, rand);
}

export function pick(palette, rand, weights = [0.25, 0.5, 0.25]) {
  const x = rand();
  if (x < weights[0]) return palette.dark;
  if (x < weights[0] + weights[1]) return palette.mid;
  return palette.light;
}

/**
 * Brush strokes over a rectangle of the canvas (pixels): short, slightly curved lines with
 * round ends. angle in canvas radians (0 right, PI/2 down), spread how far a stroke may turn,
 * len and width [min, max] px. wrap: strokes off one edge come back in at the other (tiles).
 * palette: a colour, a {dark, mid, light} set, or a weighted palette (PALETTES), `scale` then
 * multiplying its colours and `bias` favouring its light (above 0) or dark (below 0) ones.
 */
export function strokes(ctx, rand, { rect, count, palette, weights, len, width, angle, spread, curve = 0.25, alpha = [0.75, 1], amount = 0.05, wrap = false, scale = 1, bias = 0 }) {
  const [x0, y0, w, h] = rect;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const cx = x0 + rand() * w;
    const cy = y0 + rand() * h;
    const a = (typeof angle === 'function' ? angle(cx, cy) : angle) + (rand() - 0.5) * 2 * spread;
    const L = len[0] + rand() * (len[1] - len[0]);
    const dx = (Math.cos(a) * L) / 2;
    const dy = (Math.sin(a) * L) / 2;
    const bend = (rand() - 0.5) * 2 * curve * L;
    ctx.globalAlpha = alpha[0] + rand() * (alpha[1] - alpha[0]);
    if (Array.isArray(palette)) ctx.strokeStyle = jitterRgb(pickWeighted(palette, rand, bias, scale), amount, rand);
    else ctx.strokeStyle = jitter(typeof palette === 'string' ? palette : pick(palette, rand, weights), amount, rand);
    ctx.lineWidth = width[0] + rand() * (width[1] - width[0]);
    const reach = L / 2 + ctx.lineWidth;
    const xs = wrap ? [0, cx - reach < 0 ? cw : 0, cx + reach > cw ? -cw : 0] : [0];
    const ys = wrap ? [0, cy - reach < 0 ? ch : 0, cy + reach > ch ? -ch : 0] : [0];
    for (const ox of new Set(xs)) {
      for (const oy of new Set(ys)) {
        ctx.beginPath();
        ctx.moveTo(cx - dx + ox, cy - dy + oy);
        ctx.quadraticCurveTo(cx - Math.sin(a) * bend + ox, cy + Math.cos(a) * bend + oy, cx + dx + ox, cy + dy + oy);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * The same strokes as strokes() (the same random draws, so the same picture), `run` at a
 * time with `await pause()` between the runs (a pacer).
 */
export async function strokesPaced(ctx, rand, opts, pause, run = 250) {
  for (let done = 0; done < opts.count; done += run) {
    strokes(ctx, rand, { ...opts, count: Math.min(run, opts.count - done) });
    await pause();
  }
}

// Let the browser paint and handle input between painting batches.
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * A pause for long painting loops: `await pause()` lets the browser paint and handle input
 * once `budget` ms of work have passed since the last pause, and returns at once otherwise.
 * The canvases being painted are drawn out first (reading one pixel does it), so their
 * drawing counts in the budget instead of piling up into the end of the frame.
 */
export function pacer(budget = 24) {
  let since = performance.now();
  return async () => {
    for (const g of recent) g.getImageData(0, 0, 1, 1);
    if (performance.now() - since < budget) return;
    await nextFrame();
    since = performance.now();
  };
}
