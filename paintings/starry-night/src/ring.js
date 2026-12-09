// The ring of hills and mountains round the horizon. Near the painting it carries on the
// painted land: through the layers' margins (painting px -800 to 4000, about 43 degrees either
// side of east) its top follows the painted ridge 3 px lower, on the plane of the curtain it
// continues (the hill ranges on the left, the far hill on the right) at the real compass
// angle, so where the margins fade out the ring stands just behind them with the same ridge;
// past the margins it blends over 15 degrees into its own hills: the Alpilles with jagged
// dark tops to the south, low hills to the west, rolling blue hills to the north. Its texture
// is one canvas all round (no repeat): near the painting its strokes take their colours and
// directions from random points of the far and hills margins' outer band, at the same depth
// below the ridge; elsewhere from the painting's land palettes (paint.js PALETTES).
import * as THREE from 'three';
import layout from '../assets/layers.json';
import { EYE, FRAME, PAINT_W, PAINT_H } from './view.js';
import { DEPTHS, ridgeAt } from './layers.js';
import { PALETTES, STROKE_DEG, seeded, makeCanvas, toTexture, jitterRgb, pickWeighted, paletteMean, paintedMaterial } from './paint.js';
import { layerSampler } from './sample.js';

const DEG = Math.PI / 180;
const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const HT = FRAME.top - FRAME.bottom;
// The margins' outer ends (painting px) and their compass angles; the blend past them.
const PX_LEFT = -800;
const PX_RIGHT = PAINT_W + 800;
const pxToTan = (px) => FRAME.left + (px / PAINT_W) * (FRAME.right - FRAME.left);
const tanToPx = (t) => ((t - FRAME.left) / (FRAME.right - FRAME.left)) * PAINT_W;
const END = Math.atan(pxToTan(PX_RIGHT)) / DEG;
const BLEND = 15;
// The outer 40% of each margin, where the layers fade out (painting px).
const BAND = { left: [PX_LEFT, PX_LEFT + 320], right: [PX_RIGHT - 320, PX_RIGHT] };
// The canvas: all round (u) by RING_DEG degrees below the ring's top (v).
const RING_W = 8192;
const RING_H = 320;
const RING_DEG = 14;
const STROKES = 24000;

// Painting px per degree at compass angle a (degrees): across, and down at the ring's top.
const pxPerDegX = (a) => (PAINT_W / (FRAME.right - FRAME.left)) * DEG / Math.cos(a * DEG) ** 2;
const pxPerDegY = (a) => (PAINT_H / HT) * DEG / Math.cos(a * DEG);

// A sum of sines with a sharp crest: jagged ridges for the Alpilles.
const jag = (a) => Math.abs(Math.sin(a * 7.3)) * 0.5 + Math.abs(Math.sin(a * 17.1 + 1)) * 0.3 + Math.sin(a * 31.7) * 0.2;

// How much of the ring's own kind of hills each compass angle has (degrees east to south).
function ownKinds(a) {
  const south = smooth(30, 60, a) * (1 - smooth(130, 160, a));
  const north = smooth(30, 60, -a) * (1 - smooth(130, 160, -a));
  const west = 1 - smooth(130, 160, Math.abs(a));
  return { south, north, west };
}

/** How much the ring at compass angle a carries on the painting (1 through the margins). */
export function nearPainting(a) {
  return 1 - smooth(END, END + BLEND, Math.abs(a));
}

/**
 * The ring at compass angle a (degrees, from east toward south): its top as the tangent of
 * its elevation from the eye, and its distance (m).
 */
export function ringAt(az) {
  const a = ((az + 540) % 360) - 180;
  const rad = a * DEG;
  const { south, north, west } = ownKinds(a);
  let el = 2.5 + Math.sin(rad * 5) * 0.8;
  el += south * (5 + jag(rad) * 5);
  el += north * (1.2 + Math.sin(rad * 3 + 1) * 1.2);
  el += west * (0.3 + Math.sin(rad * 9) * 0.4);
  let tanE = Math.tan(el * DEG);
  let dist = 1250;
  const k = nearPainting(a);
  if (k > 0) {
    // The painted ridge, 3 px lower, on the plane of the curtain it continues.
    const px = tanToPx(Math.tan(rad));
    const row = ridgeAt('sky', px) + 3;
    const far = a > 0 && ridgeAt('far', THREE.MathUtils.clamp(px, PX_LEFT, PX_RIGHT)) != null;
    const depth = (far ? DEPTHS.far : DEPTHS.hills) * 1.04;
    const ty = FRAME.top - (row / PAINT_H) * HT;
    tanE = ty * Math.cos(rad) * k + tanE * (1 - k);
    dist = (depth / Math.cos(rad)) * k + dist * (1 - k);
  }
  return { tanE, dist };
}

/**
 * The painted land near the ring: the far hill, the hill ranges and the village's layers
 * (with their margins), sharp for the strokes and blurred for the base.
 */
async function landSamplers(images, pause) {
  // Each sampler draws its layer image small and reads it back: a pause after each.
  const make = async (name, opts) => {
    const l = layout.layers.find((k) => k.name === name);
    const s = images[name] ? layerSampler(images[name], l.rect, opts) : null;
    await pause();
    return s;
  };
  const sharp = { far: await make('far', { step: 4 }), hills: await make('hills', { step: 4 }), village: await make('village', { step: 4 }) };
  const soft = { far: await make('far', { step: 16, blur: 120 }), hills: await make('hills', { step: 16, blur: 120 }), village: await make('village', { step: 16, blur: 120 }) };
  // The first layer with paint at a point, from the back: far (right only), hills, village.
  const first = (set, side, px, py, sampleOf) => {
    for (const name of side === 'right' ? ['far', 'hills', 'village'] : ['hills', 'village']) {
      const s = set[name] && sampleOf(set[name], px, py);
      if (s && s[3] > 0.6) return { c: s, layer: set[name] };
    }
    return null;
  };
  return {
    // The blurred colour at compass angle a, theta degrees below the ridge.
    base(a, theta) {
      const side = a < 0 ? 'left' : 'right';
      const px = THREE.MathUtils.clamp(tanToPx(Math.tan(THREE.MathUtils.clamp(a, -80, 80) * DEG)), PX_LEFT + 160, PX_RIGHT - 160);
      const ac = Math.atan(pxToTan(px)) / DEG;
      const py = ridgeAt('sky', px) + theta * pxPerDegY(ac);
      const s = first(soft, side, px, py, (l, x, y) => l.blurred(x, y));
      return s ? s.c : null;
    },
    // A stroke's colour and direction (degrees across, down) from a random point of the
    // margin's outer band at the same depth below the ridge.
    stroke(a, theta, rand) {
      const side = a < 0 ? 'left' : 'right';
      const [b0, b1] = BAND[side];
      const px = b0 + rand() * (b1 - b0);
      const ac = Math.atan(pxToTan(px)) / DEG;
      const py = ridgeAt('sky', px) + theta * pxPerDegY(ac);
      const s = first(sharp, side, px, py, (l, x, y) => l.colour(x, y));
      if (!s) return null;
      // The direction at the band's middle at that depth, so neighbouring strokes lie alike.
      const mx = (b0 + b1) / 2;
      const am = Math.atan(pxToTan(mx)) / DEG;
      const dir = s.layer.direction(mx, ridgeAt('sky', mx) + theta * pxPerDegY(am));
      const d = dir && dir[2] > 0.25 ? [dir[0] / pxPerDegX(am), dir[1] / pxPerDegY(am)] : null;
      return { rgb: s.c, dir: d };
    },
  };
}

// The ring's own colours at compass angle a: a palette and how dark its top is.
function ownPalette(a, rand) {
  const { south, north, west } = ownKinds(a);
  const x = rand() * (south + north + west + 1e-6);
  if (x < south) return { p: PALETTES.far, scale: 0.95, darkTop: 1 };
  if (x < south + north) return { p: PALETTES.hills, scale: 1, darkTop: 0.3 };
  return { p: PALETTES.hills, scale: 0.8, darkTop: 0.6 };
}

function ownBase(a, theta) {
  const { south, north, west } = ownKinds(a);
  const far = paletteMean(PALETTES.far);
  const hills = paletteMean(PALETTES.hills);
  const t = south + north + west + 1e-6;
  const c = [0, 1, 2].map((k) => (far[k] * 0.95 * south + hills[k] * north + hills[k] * 0.8 * west) / t);
  // Darker toward the top for the Alpilles.
  const dark = 1 - 0.35 * (south / t) * (1 - smooth(0, 2, theta));
  return c.map((v) => v * dark);
}

// Paints the ring's canvas: a smooth base, then strokes all over it.
async function ringCanvas(images, pause) {
  const land = await landSamplers(images, pause);
  const [canvas, g] = makeCanvas(RING_W, RING_H);
  // The base at one sample per 16 px, drawn up smoothly.
  const bw = RING_W / 16;
  const bh = RING_H / 16;
  const [bc, bg] = makeCanvas(bw, bh);
  const img = bg.createImageData(bw, bh);
  for (let x = 0; x < bw; x++) {
    const a = ((x + 0.5) / bw) * 360 - 180;
    const k = nearPainting(a);
    for (let y = 0; y < bh; y++) {
      const theta = ((y + 0.5) / bh) * RING_DEG;
      let c = ownBase(a, theta);
      if (k > 0) {
        const s = land.base(a, theta);
        if (s) c = c.map((v, i) => v + (s[i] - v) * k);
      }
      const i = (y * bw + x) * 4;
      img.data.set([c[0], c[1], c[2], 255], i);
    }
    if (x % 32 === 31) await pause();
  }
  bg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bc, 0, 0, RING_W, RING_H);
  await pause();

  const rand = seeded(1250);
  const pxPerDeg = [RING_W / 360, RING_H / RING_DEG];
  const { len: LEN, width: WIDTH } = STROKE_DEG.land;
  // Strokes placed evenly (a jittered grid) and painted in a shuffled order.
  const nx = Math.round(Math.sqrt((STROKES * RING_W) / RING_H));
  const ny = Math.ceil(STROKES / nx);
  const order = new Uint32Array(nx * ny);
  for (let i = 0; i < order.length; i++) order[i] = i;
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  g.lineCap = 'round';
  for (let n = 0; n < order.length; n++) {
    const cell = order[n];
    const x = ((cell % nx) + rand()) * (RING_W / nx);
    const y = (Math.floor(cell / nx) + rand()) * (RING_H / ny);
    const a = (x / RING_W) * 360 - 180;
    const theta = (y / RING_H) * RING_DEG;
    let rgb = null;
    // Along the ridge by default, with a slow wave.
    let dir = [1, 0.15 * Math.sin(a * 14 * DEG)];
    if (rand() < nearPainting(a)) {
      const s = land.stroke(a, theta, rand);
      if (s) {
        rgb = s.rgb;
        if (s.dir) dir = s.dir;
      }
    }
    if (!rgb) {
      const own = ownPalette(a, rand);
      const top = 1 - smooth(0.3, 2.2, theta);
      rgb = pickWeighted(own.p, rand, -2.5 * own.darkTop * top, own.scale);
    }
    const ang = Math.atan2(dir[1] * pxPerDeg[1], dir[0] * pxPerDeg[0]) + (rand() - 0.5) * 0.5;
    const L = (LEN[0] + rand() * (LEN[1] - LEN[0])) * pxPerDeg[0];
    const dx = (Math.cos(ang) * L) / 2;
    const dy = (Math.sin(ang) * L) / 2;
    const bend = (rand() - 0.5) * 0.5 * L;
    g.globalAlpha = 0.88 + rand() * 0.12;
    g.strokeStyle = jitterRgb(rgb, 0.04, rand);
    g.lineWidth = (WIDTH[0] + rand() * (WIDTH[1] - WIDTH[0])) * pxPerDeg[1];
    // Wrapped all round: a stroke over one end is drawn at the other too.
    for (const ox of new Set([0, x < L ? RING_W : 0, x > RING_W - L ? -RING_W : 0])) {
      g.beginPath();
      g.moveTo(x - dx + ox, y - dy);
      g.quadraticCurveTo(x - Math.sin(ang) * bend + ox, y + Math.cos(ang) * bend, x + dx + ox, y + dy);
      g.stroke();
    }
    if (n % 250 === 249) await pause();
  }
  g.globalAlpha = 1;
  const tex = toTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// Rows of the ring's mesh: degrees below its top (the canvas covers the first RING_DEG).
const ROWS = [0, 0.4, 1, 2, 3.5, 6, 9, RING_DEG];

/** Builds the ring of hills (painting its canvas in slices, `pause` between them). */
export async function buildRing(images, pause) {
  const cols = 2880;
  const pos = [];
  const uv = [];
  for (let i = 0; i <= cols; i++) {
    const az = (i / cols) * 360 - 180;
    const { tanE, dist } = ringAt(az);
    const x = Math.sin(az * DEG) * dist;
    const z = -Math.cos(az * DEG) * dist;
    const top = Math.atan(tanE) / DEG;
    for (const theta of ROWS) {
      pos.push(x, EYE.y + Math.tan((top - theta) * DEG) * dist, z);
      uv.push(i / cols, 1 - theta / RING_DEG);
    }
    // The foot, far below the horizon (the ground hides it), the canvas mirrored on down.
    pos.push(x, EYE.y - Math.tan(30 * DEG) * dist, z);
    uv.push(i / cols, 1 - (top + 30) / RING_DEG);
  }
  const per = ROWS.length + 1;
  const index = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < per - 1; j++) {
      const a = i * per + j;
      const b = a + per;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, paintedMaterial(await ringCanvas(images, pause), { side: THREE.DoubleSide }));
  mesh.name = 'hill-ring';
  mesh.frustumCulled = false;
  return mesh;
}
