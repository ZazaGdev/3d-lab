// The night sky all round, painted in code: strokes defined by direction on the sphere and
// drawn into the six faces of a cube round the eye (no seam, no pinching at the zenith). Near
// the painting the sky takes the painting's own colours and stroke directions from its sky
// layer, margins included (layers.json), so where the margins fade out the cube shows nearly
// the same picture; further out the strokes take the painting's sky palettes by height
// (brush.js PALETTES), darker toward the west (dawn comes from the east), with long flowing
// bands of light strokes, a few still swirls and haloed stars. Beside the margins those own
// colours keep the margins' lightness and hue, and the strokes the margins' size and density,
// giving way to the sky's own over some 20 degrees. The strokes are the painting's size
// (brush.js STROKE_DEG) and cover the base almost completely.
//
// Free of three and the page: the sky's worker (sky-worker.js) runs it off the main thread,
// and sky.js runs it on the page in short slices where a worker cannot paint.
import layout from '../assets/layers.json';
import { FRAME, PAINT_W, PAINT_H, ridgeAt } from './frame.js';
import { NIGHT, PALETTES, STROKE_DEG, seeded, makeCanvas, hexToRgb, jitterRgb, pick, pickWeighted, paletteMean } from './brush.js';
import { layerSampler } from './sample.js';

// Face size (px).
const FACE = 2048;
// Strokes above this elevation (degrees): below it the land hides the sky everywhere.
const MIN_EL = -15;
// Strokes in all, placed evenly (a jittered spiral over the sphere) and painted in a shuffled
// order; enough that under 10% of the base shows (measure with ?coverage=1, see paintSky).
// Every BATCH strokes the painter may pause (on the page, between frames).
const STROKES = 104000;
const BATCH = 250;
const DEG = Math.PI / 180;
// How fast the painting's colours give way to the sky's own beyond the sky layer's rect
// (painting widths), and how far a stroke's colour may come from round its own point (px).
const REACH = 0.1;
const JITTER = 40;
// How far (painting widths) the sky's own colours beyond the rect keep the lightness and hue of
// the margin's outer band beside them, so the world sky just past a margin is as dark as the
// margin and turns into the sky's own palettes only gradually, well away from it.
const TONE_REACH = 0.35;
// Near the painting (as the tone's weight, `near`, falls from 1 to 0) the strokes take the
// margins' own size (50-110 by 9-15 px at 50 px a degree), and
// NEAR_EXTRA more strokes lie past the frame where the margins fade and beyond, so the world sky
// beside a margin is as fine and dense as the margin's paint.
const NEAR_STROKE = { len: [1, 2.2], width: [0.18, 0.3] };
const NEAR_EXTRA = 10000;
// The world's stars keep STAR_CLEAR painting px (about 6 degrees, as the plane squeezes
// angles out there) clear of the sky margin's outer end, so none sits in or against its
// fade, and STAR_APART (the cosine of 6 degrees) from each other, so two haloes never meet.
const STAR_CLEAR = 600;
const STAR_APART = Math.cos(6 * DEG);

// Each face: f its outward axis, r and u its canvas right and up.
export const FACES = [
  { f: [1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] },
  { f: [-1, 0, 0], r: [0, 0, -1], u: [0, 1, 0] },
  { f: [0, 0, 1], r: [-1, 0, 0], u: [0, 1, 0] },
  { f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0] },
  { f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, -1] },
  { f: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A direction to its face's canvas px, or null when it is not on that face (with margin).
function onFace(face, d, margin = 1.04) {
  const z = dot(d, face.f);
  if (z < 0.2) return null;
  const a = dot(d, face.r) / z;
  const b = dot(d, face.u) / z;
  if (Math.abs(a) > margin || Math.abs(b) > margin) return null;
  return [((a + 1) / 2) * FACE, ((1 - b) / 2) * FACE];
}

// Where a direction falls on the painting (px of the layer images), unclamped, or null
// behind the eye; and back.
function paintingPx(d) {
  if (d[2] > -0.05) return null;
  const tx = d[0] / -d[2];
  const ty = d[1] / -d[2];
  return [((tx - FRAME.left) / (FRAME.right - FRAME.left)) * PAINT_W, ((FRAME.top - ty) / (FRAME.top - FRAME.bottom)) * PAINT_H];
}
function pxDirection(px, py) {
  const tx = FRAME.left + (px / PAINT_W) * (FRAME.right - FRAME.left);
  const ty = FRAME.top - (py / PAINT_H) * (FRAME.top - FRAME.bottom);
  return norm([tx, ty, -1]);
}

const BANDS = [PALETTES.skyLow, PALETTES.skyMiddle, PALETTES.skyUpper].map((p) => ({ p, mean: paletteMean(p) }));

// How much of each height band (low, middle, upper) the sky has at elevation `el` (degrees).
function bandWeights(el) {
  const up = smooth(25, 50, el);
  const low = 1 - smooth(4, 18, el);
  return [low, (1 - low) * (1 - up), up];
}

// Darker toward the west, away from the dawn.
function westShade(d) {
  const east = -d[2] / (Math.hypot(d[0], d[2]) || 1);
  return 0.72 + 0.28 * (east + 1) / 2;
}

// The sky's own mean colour for a direction: its band means, darker toward the west.
function ownMean(d) {
  const el = Math.asin(Math.max(-1, Math.min(1, d[1]))) / DEG;
  const w = bandWeights(el);
  const c = [0, 0, 0];
  w.forEach((k, i) => {
    for (let j = 0; j < 3; j++) c[j] += BANDS[i].mean[j] * k;
  });
  const k = westShade(d);
  return [c[0] * k, c[1] * k, c[2] * k];
}

// The sky's own base colour for a direction: its mean, a little darker (the gaps between the
// painting's strokes are its darker paint).
function ownBase(d) {
  return ownMean(d).map((v) => v * 0.85);
}

// The sky's own colour for a stroke: a colour of the band's palette (the light ones in the
// light bands), darker toward the west.
function ownStroke(d, rand, bias) {
  const el = Math.asin(Math.max(-1, Math.min(1, d[1]))) / DEG;
  const w = bandWeights(el);
  let x = rand() * (w[0] + w[1] + w[2]);
  let band = 0;
  while (band < 2 && x > w[band]) x -= w[band++];
  return pickWeighted(BANDS[band].p, rand, bias, westShade(d));
}

/**
 * The painting's colours near it: the base (the sky layer heavily blurred) and each stroke's
 * colour and direction (the sharp layer at a point near the stroke's own, or, beyond the
 * layer's rect, at a random point of its margins' outer band: no edge column is stretched).
 */
function makePainting(image) {
  const layer = layout.layers.find((l) => l.name === 'sky');
  const [rx, ry, rw, rh] = layer.rect;
  const [ml, mt, mr] = layer.margins;
  const sharp = layerSampler(image, layer.rect, { step: 4 });
  const soft = layerSampler(image, layer.rect, { step: 20, blur: 160 });
  // How far painting point p lies beyond the rect (px); the painting's weight there: 1 inside
  // the rect, falling off beyond it.
  const beyond = (p) => Math.hypot(Math.max(0, rx - p[0], p[0] - (rx + rw)), Math.max(0, ry - p[1]));
  const weight = (p) => Math.exp(-beyond(p) / PAINT_W / REACH);
  const near = (p) => Math.exp(-beyond(p) / PAINT_W / TONE_REACH);
  // Rows a little above the land's ridge only: the layer's paint just under it covers the
  // land's edge (the hills' colours).
  const aboveLand = (x, y, gap) => Math.min(y, ridgeAt('sky', x) - gap);
  const clampRect = (p) => {
    const x = Math.min(rx + rw, Math.max(rx, p[0]));
    return [x, aboveLand(x, Math.min(ry + rh, Math.max(ry, p[1])), 60)];
  };
  return {
    weight,
    near,
    // How far out through its margins painting point p lies (0 at the frame, 1 at the rect's
    // edge, more beyond it), or 0 inside the frame.
    out: (p) => Math.max(0, -p[0] / ml, (p[0] - PAINT_W) / mr, -p[1] / mt),
    base(p) {
      const s = soft.blurred(...clampRect(p));
      return s ? { rgb: s, w: weight(p) * Math.min(1, s[3] * 2) } : null;
    },
    /**
     * What the sky's own colours for direction d (painting point p) are multiplied by, per
     * channel: the margin's smooth colour beside p over the sky's own mean there, by a weight
     * falling off over TONE_REACH beyond the rect (1 inside it), or null far from the painting.
     */
    tone(p, d) {
      const w = near(p);
      if (w < 0.01) return null;
      const s = soft.blurred(...clampRect(p));
      if (!s) return null;
      const own = ownMean(d);
      const k = w * Math.min(1, s[3] * 2);
      return own.map((v, i) => 1 + (Math.min(1.6, Math.max(0.5, s[i] / Math.max(1, v))) - 1) * k);
    },
    stroke(p, rand) {
      const along = (rand() - 0.5) * 2 * JITTER;
      let qx;
      let qy;
      if (p[0] < rx) qx = rx + rand() * 0.4 * ml;
      else if (p[0] > rx + rw) qx = rx + rw - rand() * 0.4 * mr;
      else qx = p[0] + (p[1] < ry ? along * 2 : along);
      if (p[1] < ry) qy = ry + rand() * 0.4 * mt;
      else qy = Math.min(ry + rh, p[1]) + (p[0] < rx || p[0] > rx + rw ? along * 2 : (rand() - 0.5) * 2 * JITTER);
      qy = aboveLand(qx, qy, 30 + rand() * 40);
      const c = sharp.colour(qx, qy);
      if (!c || c[3] < 0.6) return null;
      // The direction at the stroke's own point, or beyond the rect at the band's middle on
      // the same line out, so neighbouring strokes lie alike (the colours vary, the flow not).
      const dx = p[0] < rx ? rx + 0.2 * ml : p[0] > rx + rw ? rx + rw - 0.2 * mr : p[0];
      const dy = p[1] < ry ? ry + 0.2 * mt : p[1];
      return { rgb: c, dir: sharp.direction(dx, aboveLand(dx, Math.min(ry + rh, dy), 50)) };
    },
  };
}

// The flow the strokes follow: along the horizon (east-west) with a slow wave, turning round
// a few still swirls.
const SWIRLS = [
  { c: norm([-0.9, 0.6, 0.1]), r: 0.16, turn: 1 },
  { c: norm([0.7, 0.75, 0.5]), r: 0.2, turn: -1 },
  { c: norm([0.1, 0.55, 1]), r: 0.14, turn: 1 },
  { c: norm([-0.5, 0.35, 0.9]), r: 0.12, turn: -1 },
  { c: norm([0.9, 0.3, -0.35]), r: 0.12, turn: 1 },
  { c: norm([-0.85, 0.25, -0.55]), r: 0.11, turn: -1 },
];
function flow(d) {
  const up = [0, 1, 0];
  let t = cross(up, d);
  if (Math.hypot(t[0], t[1], t[2]) < 1e-3) t = [1, 0, 0];
  t = norm(t);
  // A slow wave up and down along the bands.
  const az = Math.atan2(d[0], -d[2]);
  const wave = 0.35 * Math.sin(az * 3 + d[1] * 6);
  t = norm(add(t, cross(d, t), wave));
  let best = 0;
  let spin = null;
  for (const s of SWIRLS) {
    const ang = Math.acos(Math.max(-1, Math.min(1, dot(d, s.c))));
    const w = Math.exp(-((ang / s.r) ** 2));
    if (w > best) {
      best = w;
      spin = norm(cross(s.c, d).map((v) => v * s.turn));
    }
  }
  if (spin && best > 0.05) t = norm(mix(t, spin, Math.min(1, best * 1.4)));
  return t;
}

// A seeded random direction, uniform on the sphere above elevation `minEl` (degrees).
function randomDir(rand, minEl = MIN_EL) {
  const y = Math.sin(minEl * DEG) + rand() * (1 - Math.sin(minEl * DEG));
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.sin(a), y, -r * Math.cos(a)];
}

// The i-th of n directions spread evenly over the sphere above MIN_EL (a spiral), moved at
// random by up to `jitter` radians so no lattice shows.
function evenDir(i, n, rand, jitter) {
  const s = Math.sin(MIN_EL * DEG);
  const y = s + ((i + 0.5) / n) * (1 - s);
  const a = i * 2.399963229728653;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const d = [r * Math.sin(a), y, -r * Math.cos(a)];
  let t = cross([0, 1, 0], d);
  if (Math.hypot(t[0], t[1], t[2]) < 1e-3) t = [1, 0, 0];
  t = norm(t);
  const b = cross(d, t);
  return norm(add(add(d, t, (rand() - 0.5) * 2 * jitter), b, (rand() - 0.5) * 2 * jitter));
}

// Draws a stroke through the points (directions) onto every face it touches: a stroke across
// a face's edge is drawn on both faces whole (each canvas clips its part), so it never ends at
// the edge. `across` is the two ends of a line across the stroke's middle, its width apart.
function drawStroke(faces, pts, across, style, alpha) {
  for (const face of faces) {
    const p = pts.map((d) => onFace(face, d, 1.6));
    if (p.some((q) => !q)) continue;
    const reach = 0.04 * FACE;
    if (p.every((q) => q[0] < -reach || q[0] > FACE + reach || q[1] < -reach || q[1] > FACE + reach)) continue;
    const g = face.g;
    g.globalAlpha = alpha;
    g.strokeStyle = style;
    // Width in px on this face: the line across measured on it (a face stretches a stroke
    // more along the line out from its middle than across it, so no one scale fits both).
    const [a, b] = across.map((d) => onFace(face, d, 1.7));
    g.lineWidth = Math.max(1, a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 1);
    g.beginPath();
    g.moveTo(p[0][0], p[0][1]);
    g.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]);
    g.stroke();
  }
}

function strokeAt(faces, d, t, len, width, style, alpha, bend) {
  const side = norm(cross(d, t));
  const a = norm(add(d, t, -len / 2));
  const b = norm(add(add(d, side, bend * len), t, 0));
  const c = norm(add(d, t, len / 2));
  drawStroke(faces, [a, b, c], [norm(add(d, side, -width / 2)), norm(add(d, side, width / 2))], style, alpha);
}

// A star as the painting paints them: a yellow core with rings of short strokes round it.
function star(faces, rand, d, size, white) {
  const t0 = norm(cross([0, 1, 0], d));
  const t1 = cross(d, t0);
  const rings = [
    { r: size * 2.4, pal: NIGHT.band, n: 26 },
    { r: size * 1.7, pal: NIGHT.starRing, n: 20 },
    { r: size * 1.1, pal: NIGHT.starRing, n: 14 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + rand() * 0.2;
      const p = norm(add(add(d, t0, Math.cos(a) * ring.r), t1, Math.sin(a) * ring.r));
      const tan = norm(add(t0, t1, 0).map((_, k) => -Math.sin(a) * t0[k] + Math.cos(a) * t1[k]));
      strokeAt(faces, p, tan, ring.r * 0.55, size * 0.28, white ?? jitterRgb(hexToRgb(pick(ring.pal, rand)), 0.05, rand), 0.9, 0.15);
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * size * 0.5;
    const p = norm(add(add(d, t0, Math.cos(a) * r), t1, Math.sin(a) * r));
    strokeAt(faces, p, t0, size * 0.7, size * 0.45, white ?? jitterRgb(hexToRgb(NIGHT.starCore), 0.06, rand), 1, 0.2);
  }
}

// The base of a face: its colours per pixel at low size, drawn up smoothly.
function baseFace(face, colour) {
  const n = 128;
  const [c, g] = makeCanvas(n, n);
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = ((x + 0.5) / n) * 2 - 1;
      const b = 1 - ((y + 0.5) / n) * 2;
      const d = norm(add(add(face.f, face.r, a), face.u, b));
      const col = colour(d);
      const i = (y * n + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  face.g.imageSmoothingEnabled = true;
  face.g.imageSmoothingQuality = 'high';
  face.g.drawImage(c, 0, 0, FACE, FACE);
}

// The share of each face's base still showing (coverage mode: black base, white strokes),
// over the directions above MIN_EL + 5 degrees.
function measureCoverage(faces) {
  const step = 4;
  const minY = Math.sin((MIN_EL + 5) * DEG);
  return faces.map((face) => {
    const data = face.g.getImageData(0, 0, FACE, FACE).data;
    let showing = 0;
    let n = 0;
    for (let y = step / 2; y < FACE; y += step) {
      for (let x = step / 2; x < FACE; x += step) {
        const d = norm(add(add(face.f, face.r, (x / FACE) * 2 - 1), face.u, 1 - (y / FACE) * 2));
        if (d[1] < minY) continue;
        showing += 1 - data[(y * FACE + x) * 4] / 255;
        n++;
      }
    }
    return n ? +(showing / n).toFixed(4) : null;
  });
}

/**
 * Paints the sky's six cube faces (FACES order) from the sky layer's image and returns their
 * canvases. pause: awaited every so often (on the page, a brush.js pacer; in the worker none).
 * coverage: paint a black base and white strokes instead, and return the share of the base
 * still showing on each face (a check, not for the page).
 */
export async function paintSky(skyImage, { coverage = false, pause = async () => {} } = {}) {
  const painting = makePainting(skyImage);
  const faces = FACES.map((f) => {
    const [canvas, g] = makeCanvas(FACE, FACE);
    g.lineCap = 'round';
    return { ...f, canvas, g };
  });
  // The sky's own colour for direction d (painting point p, or null) toned toward the margin
  // beside it.
  const toned = (rgb, p, d) => {
    const k = p && painting.tone(p, d);
    return k ? rgb.map((v, i) => v * k[i]) : rgb;
  };
  for (const face of faces) {
    baseFace(face, (d) => {
      if (coverage) return [0, 0, 0];
      const p = paintingPx(d);
      const own = toned(ownBase(d), p, d);
      const s = p && painting.base(p);
      return s ? mix(own, s.rgb, s.w) : own;
    });
    await pause();
  }
  const rand = seeded(1889);
  // A shuffled order, so later strokes do not always lie over the same neighbours.
  const order = new Uint32Array(STROKES);
  for (let i = 0; i < STROKES; i++) order[i] = i;
  for (let i = STROKES - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const spacing = Math.sqrt((2 * Math.PI * (1 - Math.sin(MIN_EL * DEG))) / STROKES);
  const { len: LEN, width: WIDTH } = STROKE_DEG.sky;
  // A size (degrees) from the range `far`, turned toward the range `close` by n (0..1).
  const size = (far, close, n) => {
    const lo = far[0] + (close[0] - far[0]) * n;
    const hi = far[1] + (close[1] - far[1]) * n;
    return (lo + rand() * (hi - lo)) * DEG;
  };
  // One stroke at direction d (on the sphere).
  const paintStroke = (d) => {
    let t = flow(d);
    // The bands of light strokes: where a slow pattern along the flow is high.
    const el = Math.asin(d[1]);
    const az = Math.atan2(d[0], -d[2]);
    const bandK = Math.sin(el * 9 + Math.sin(az * 2) * 1.4) * Math.sin(az * 5 + el * 4);
    let rgb = null;
    // Near the painting a stroke takes the painting's colour and direction there.
    const p = paintingPx(d);
    if (p && rand() < painting.weight(p)) {
      const s = painting.stroke(p, rand);
      if (s) {
        rgb = s.rgb;
        // The painting's direction through the rect, giving way to the flow just past it (a
        // straight copy of the margin's curving strokes would read as hatching).
        if (s.dir && s.dir[2] > 0.35 && rand() < painting.weight(p) ** (REACH / 0.035)) {
          const q = pxDirection(p[0] + s.dir[0] * 4, p[1] + s.dir[1] * 4);
          const tw = add(q, d, -1);
          const tt = add(tw, d, -dot(tw, d));
          if (Math.hypot(tt[0], tt[1], tt[2]) > 1e-9) t = norm(tt);
        }
      }
    }
    if (!rgb) rgb = toned(ownStroke(d, rand, bandK > 0.45 ? 1.4 : bandK < -0.3 ? -0.6 : 0), p, d);
    // The margins' stroke size beside them; the usual size where the painting hides the sky
    // (the frame and the margins' first 30%), which gets no extra strokes.
    const n = p ? painting.near(p) * smooth(0.3, 0.45, painting.out(p)) : 0;
    const len = size(LEN, NEAR_STROKE.len, n);
    const w = size(WIDTH, NEAR_STROKE.width, n);
    const tt = norm(add(t, cross(d, t), (rand() - 0.5) * 0.4));
    const style = coverage ? 'rgb(255,255,255)' : jitterRgb(rgb, 0.04, rand);
    strokeAt(faces, d, tt, len, w, style, 0.88 + rand() * 0.12, (rand() - 0.5) * 0.4);
  };
  for (let k = 0; k < STROKES; k++) {
    paintStroke(evenDir(order[k], STROKES, rand, spacing * 0.6));
    if (k % BATCH === BATCH - 1) await pause();
  }
  // The extra strokes near the painting: past the first 45% of the margins (the margin hides
  // the sky closer in), as many as `near` says, over the strokes already there.
  for (let k = 0, tries = 0; k < NEAR_EXTRA && tries < NEAR_EXTRA * 40; tries++) {
    const d = randomDir(rand);
    const p = paintingPx(d);
    if (!p || painting.out(p) < 0.45 || rand() > painting.near(p)) continue;
    paintStroke(d);
    if (++k % BATCH === 0) await pause();
  }
  // Stars: fewer and smaller away from the painting, none over it or its margins (they have
  // their own), none within STAR_CLEAR px of the margins' wandering fade, and none so close
  // to another that their rings meet.
  const sky = layout.layers.find((l) => l.name === 'sky').rect;
  const placed = [];
  for (let i = 0; i < 46; i++) {
    const d = randomDir(rand, 8);
    const p = paintingPx(d);
    const near = p && p[0] > sky[0] - STAR_CLEAR && p[0] < sky[0] + sky[2] + STAR_CLEAR && p[1] > sky[1] - STAR_CLEAR && p[1] < PAINT_H;
    if (near || placed.some((q) => dot(q, d) > STAR_APART)) continue;
    placed.push(d);
    const east = -d[2];
    const size = (0.35 + rand() * 0.55 + Math.max(0, east) * 0.35) * DEG;
    star(faces, rand, d, size, coverage ? 'rgb(255,255,255)' : undefined);
    if (i % 8 === 7) await pause();
  }
  return {
    canvases: faces.map((face) => face.canvas),
    coverage: coverage ? measureCoverage(faces) : null,
  };
}
