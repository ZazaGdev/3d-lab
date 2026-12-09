// The land all round the viewer, painted in code: the hillside ground under and round the
// eye, the valley the village lies in, a ring of hills and mountains on the horizon (ring.js),
// and the brow of bushes just outside the painting's bottom edge and corners. Toward the
// painting the ground past the brow is the village's own valley floor (layers.js floorHeight),
// so the valley carries on left and right of the frame; where the land meets the painting it
// sits at the depth of the layer it continues (the bushes' brow just behind their card) so it
// slides with that layer when the head sways.
import * as THREE from 'three';
import { texture, uv, attribute, mix } from 'three/tsl';
import layout from '../assets/layers.json';
import { EYE, FRAME, PAINT_W, PAINT_H, paintToTangent } from './view.js';
import { DEPTHS, floorHeight, ridgeAt } from './layers.js';
import { PALETTES, STROKE_DEG, seeded, makeCanvas, toTexture, strokesPaced, jitterRgb, rgbCss, paletteMean, pickWeighted, pacer } from './paint.js';
import { layerSampler } from './sample.js';
import { buildRing } from './ring.js';
import { buildPlaces } from './places.js';

const DEG = Math.PI / 180;
const smooth = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const HT = FRAME.top - FRAME.bottom;
const tanToPx = (t) => ((t - FRAME.left) / (FRAME.right - FRAME.left)) * PAINT_W;
// The valley: within VALLEY.from degrees of east the ground past the brow is the village
// floor, back to the hillside's own roll by VALLEY.to. SINK keeps it a little below the
// village layer's floor mesh (transparent with depth test: equal heights would flicker).
const VALLEY = { from: 50, to: 75 };
const SINK = 0.5;
// The layers' margins reach painting px -800 and PAINT_W + 800; the ground keeps under the
// village's top through them and lets go over 400 px more.
const MARGIN = 800;
const LET_GO = 400;
// The angle-mapped tiles (the far grass and the valley): degrees of view per tile, so their
// strokes are the painting's size on screen whatever the distance.
const TILE_DEG = 20;
// Strokes painted between two chances to pause (pacer: the browser paints and handles input
// once enough work has passed).
const STROKE_RUN = 250;

// The hillside's own roll: falling gently all round, with slow swells further out.
function roll(x, z, r) {
  return -0.03 * r + Math.sin(x / 37) * Math.cos(z / 53) * 3 * smooth(10, 60, r);
}

// The valley's ground at x, z (east of the eye): the village floor (flattened at the hills'
// foot) a little below its mesh, the hillside under the eye falling past a brow 5 m out down to
// it, and never above the line of sight to the village's top where the layers show.
function valleyGround(x, z, r, hill) {
  const d = -z;
  const flat = d < 450 ? d : 450 + 150 * (1 - Math.exp(-(d - 450) / 150));
  let h = floorHeight(Math.max(0, flat)) - SINK;
  h = Math.max(h, Math.min(hill, 1.45 - 0.3 * r));
  if (d > 1) {
    const px = tanToPx(x / d);
    const k = smooth(-MARGIN - LET_GO, -MARGIN, px) * (1 - smooth(PAINT_W + MARGIN, PAINT_W + MARGIN + LET_GO, px));
    if (k > 0) {
      const ty = FRAME.top - (ridgeAt('village', px) / PAINT_H) * HT;
      const limit = EYE.y + ty * d - 0.3 - 0.002 * d;
      if (limit < h) h += (limit - h) * k;
    }
  }
  return h;
}

/**
 * The ground's height (m) at x, z. The viewer stands on a hillside that falls gently all
 * round; toward the painting (east) it drops past a brow 5 m out (steeper than the painting's
 * bottom edge line, 1.6 m minus 0.264 m a metre, so from the start eye it never shows inside
 * the frame) into the valley, which rises to the hills' foot; round the north and south it
 * goes back to the hillside's own slope.
 */
export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const az = Math.atan2(x, -z) / DEG; // from east toward south
  const hill = roll(x, z, r);
  const k = 1 - smooth(VALLEY.from, VALLEY.to, Math.abs(az));
  return k > 0 ? hill * (1 - k) + valleyGround(x, z, r, hill) * k : hill;
}

// A tile of strokes: a base of the palettes' mean, then `count` strokes (wrapping round),
// a few hundred at a time with `pause` between (the same strokes as all at once).
async function strokeTile(size, seed, layers, pause) {
  const [c, g] = makeCanvas(size, size);
  const rand = seeded(seed);
  g.fillStyle = rgbCss(paletteMean(layers[0].palette, layers[0].scale ?? 1));
  g.fillRect(0, 0, size, size);
  for (const l of layers) await strokesPaced(g, rand, { rect: [0, 0, size, size], wrap: true, curve: 0.35, alpha: [0.85, 1], ...l }, pause, STROKE_RUN);
  return toTexture(c, true);
}

// The hillside's grass and earth near the eye (a tile 5 m a side, curved strokes), leaning to
// the palettes' dark entries so the pale ones are few.
function grassNearTile(pause) {
  const swirl = (x, y) => Math.sin(x / 160) * 1.2 + Math.cos(y / 210) * 0.8;
  return strokeTile(1024, 17, [
    { palette: PALETTES.bushes, scale: 1.05, bias: -0.8, count: 4200, len: [26, 60], width: [6, 11], angle: swirl, spread: 0.35 },
    { palette: PALETTES.wheat, scale: 0.75, bias: -0.8, count: 1600, len: [22, 50], width: [5, 9], angle: swirl, spread: 0.4 },
    { palette: PALETTES.bushes, scale: 1.1, bias: -0.8, count: 2400, len: [22, 55], width: [5, 10], angle: swirl, spread: 0.35 },
  ], pause);
}

// The hillside further out, mapped by view angle (TILE_DEG a tile): the painting's stroke size.
function grassFarTile(pause) {
  const px = 1024 / TILE_DEG;
  const len = STROKE_DEG.land.len.map((v) => v * px);
  const width = STROKE_DEG.land.width.map((v) => v * px);
  const wave = (x, y) => Math.sin(x / 150 + y / 90) * 0.35;
  return strokeTile(1024, 19, [
    { palette: PALETTES.bushes, scale: 1.2, count: 2400, len, width, angle: wave, spread: 0.3 },
    { palette: PALETTES.wheat, scale: 0.8, count: 900, len, width, angle: wave, spread: 0.3 },
  ], pause);
}

/**
 * The valley's tile, mapped by view angle (TILE_DEG a tile, its top row the horizon): strokes
 * whose colours are random points of the village margins' outer band at the same depth below
 * the horizon, lying along the fields. Returns the texture and the band's mean colour on each
 * side (for a tint per side).
 */
async function valleyTile(image, pause) {
  const l = layout.layers.find((k) => k.name === 'village');
  const s = image ? layerSampler(image, l.rect, { step: 4 }) : null;
  await pause();
  const bands = { left: [-MARGIN, -MARGIN + 320], right: [PAINT_W + MARGIN - 320, PAINT_W + MARGIN] };
  const horizon = layout.horizon * PAINT_H;
  const pxPerDeg = (PAINT_H / HT) * DEG / Math.cos(41 * DEG);
  const rand = seeded(2051);
  const sample = (side, depth) => {
    if (!s) return null;
    const [b0, b1] = bands[side];
    for (let tries = 0; tries < 6; tries++) {
      const px = b0 + rand() * (b1 - b0);
      const py = Math.max(ridgeAt('village', px) + 12, horizon + depth * pxPerDeg) + (rand() - 0.5) * 30;
      const c = s.colour(px, py);
      if (c && c[3] > 0.6) return c;
    }
    return null;
  };
  const means = {};
  for (const side of ['left', 'right']) {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const c = sample(side, rand() * 12);
      if (!c) continue;
      for (let k = 0; k < 3; k++) sum[k] += c[k];
      n++;
    }
    means[side] = n ? sum.map((v) => v / n) : paletteMean(PALETTES.village);
  }
  const size = 1024;
  const [c, g] = makeCanvas(size, size);
  const mean = means.left.map((v, k) => (v + means.right[k]) / 2);
  g.fillStyle = rgbCss(mean);
  g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  const px = size / TILE_DEG;
  const { len: LEN, width: WIDTH } = STROKE_DEG.land;
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const depth = (y / size) * TILE_DEG;
    const rgb = sample(rand() < 0.5 ? 'left' : 'right', depth) ?? pickWeighted(PALETTES.village, rand);
    const a = Math.sin(x / 120 + y / 70) * 0.2 + (rand() - 0.5) * 0.4;
    const L = (LEN[0] + rand() * (LEN[1] - LEN[0])) * px;
    const dx = (Math.cos(a) * L) / 2;
    const dy = (Math.sin(a) * L) / 2;
    g.globalAlpha = 0.88 + rand() * 0.12;
    g.strokeStyle = jitterRgb(rgb, 0.04, rand);
    g.lineWidth = (WIDTH[0] + rand() * (WIDTH[1] - WIDTH[0])) * px;
    for (const ox of new Set([0, x < L ? size : 0, x > size - L ? -size : 0])) {
      for (const oy of new Set([0, y < 40 ? size : 0, y > size - 40 ? -size : 0])) {
        g.beginPath();
        g.moveTo(x - dx + ox, y - dy + oy);
        g.quadraticCurveTo(x + ox, y + oy + (rand() - 0.5) * L * 0.3, x + dx + ox, y + dy + oy);
        g.stroke();
      }
    }
    if (i % STROKE_RUN === STROKE_RUN - 1) await pause();
  }
  g.globalAlpha = 1;
  return { tex: toTexture(c, true), means, mean };
}

async function groundMesh(images, pause) {
  const rings = [];
  for (let r = 0.3; r < 1400; r *= 1.06) rings.push(r);
  const segs = 240;
  const pos = [];
  const uv0 = [];
  const uv1 = [];
  const blend = [];
  const col = [];
  const valley = await valleyTile(images.village, pause);
  const nearGrass = await grassNearTile(pause);
  const farGrass = await grassFarTile(pause);
  // The valley's tint on each side: that side's band over the tile's mean.
  const tint = (side) => valley.means[side].map((v, k) => THREE.MathUtils.clamp(v / Math.max(1, valley.mean[k]), 0.6, 1.6));
  const left = tint('left');
  const right = tint('right');
  const push = (x, z, a) => {
    const r = Math.hypot(x, z);
    const h = groundHeight(x, z);
    pos.push(x, h, z);
    uv0.push(x / 5, z / 5);
    // By view angle from the eye: compass angle across, depth below the horizon down.
    const dip = Math.atan2(EYE.y - h, r) / DEG;
    uv1.push(a / TILE_DEG, 1 - dip / TILE_DEG);
    const az = ((a + 180) % 360) - 180;
    const v = (1 - smooth(VALLEY.from - 5, VALLEY.to, Math.abs(az))) * smooth(8, 40, r);
    blend.push(smooth(6, 24, r), v);
    const t = smooth(-6, 6, az);
    for (let k = 0; k < 3; k++) col.push(1 + ((left[k] * (1 - t) + right[k] * t) - 1) * v);
  };
  push(0, 0, 0);
  for (const r of rings) {
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * 360;
      push(Math.sin(a * DEG) * r, -Math.cos(a * DEG) * r, a);
    }
    await pause();
  }
  const per = segs + 1;
  const index = [];
  for (let i = 0; i < segs; i++) index.push(0, 1 + i + 1, 1 + i);
  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = 1 + k * per;
    const b0 = a0 + per;
    for (let i = 0; i < segs; i++) index.push(a0 + i, a0 + i + 1, b0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv0, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  geo.setAttribute('blend', new THREE.Float32BufferAttribute(blend, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  // The near grass by the metre, the far grass and the valley by view angle, blended per
  // vertex (blend: x the far grass, y the valley).
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, vertexColors: true });
  const w = attribute('blend', 'vec2');
  const grass = mix(texture(nearGrass, uv()), texture(farGrass, uv(1)), w.x);
  mat.colorNode = mix(grass, texture(valley.tex, uv(1)), w.y);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground';
  return mesh;
}

/**
 * The brow's tile on one side of the painting: a ragged top (transparent above it) over strokes
 * whose colours are random points of the bushes margin's outer band on that side (the left
 * bush's yellow-greens, the right one's blue-greens), at the margins' stroke size (512 px of
 * the tile are 400 px of the painting across).
 */
async function browTile(sampler, side, seed, pause) {
  const size = 512;
  const [c, g] = makeCanvas(size, size);
  const rand = seeded(seed);
  const [b0, b1] = side === 'left' ? [-MARGIN, -MARGIN + 320] : [PAINT_W + MARGIN - 320, PAINT_W + MARGIN];
  const sample = () => {
    for (let tries = 0; sampler && tries < 6; tries++) {
      const px = b0 + rand() * (b1 - b0);
      const top = ridgeAt('bushes', px);
      const col = top == null ? null : sampler.colour(px, top + 30 + rand() * 360);
      if (col && col[3] > 0.6) return col;
    }
    return null;
  };
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < 300; i++) {
    const col = sample();
    if (!col) continue;
    for (let k = 0; k < 3; k++) sum[k] += col[k];
    n++;
  }
  g.fillStyle = rgbCss(n ? sum.map((v) => v / n) : paletteMean(PALETTES.bushes));
  g.fillRect(0, 40, size, size - 40);
  g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const rgb = sample() ?? pickWeighted(PALETTES.bushes, rand);
    const L = 32 + rand() * 45;
    const a = -Math.PI / 2 + (rand() - 0.5) * 1.8;
    const x = rand() * size;
    // Kept below the top row, so the strokes' tips make the ragged top.
    const y = 40 + rand() * (size - 40);
    const dx = (Math.cos(a) * L) / 2;
    const dy = (Math.sin(a) * L) / 2;
    const bend = (rand() - 0.5) * 0.8 * L;
    g.globalAlpha = 0.85 + rand() * 0.15;
    g.strokeStyle = jitterRgb(rgb, 0.04, rand);
    g.lineWidth = 9 + rand() * 6;
    for (const ox of new Set([0, x < L ? size : 0, x > size - L ? -size : 0])) {
      g.beginPath();
      g.moveTo(x - dx + ox, y - dy);
      g.quadraticCurveTo(x - Math.sin(a) * bend + ox, y + Math.cos(a) * bend, x + dx + ox, y + dy);
      g.stroke();
    }
    if (i % STROKE_RUN === STROKE_RUN - 1) await pause();
  }
  g.globalAlpha = 1;
  const t = toTexture(c, true);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * The brow of bushes just behind the bushes' card (6.2 m): left and right of the frame it
 * follows the painted bushes' top through their margins (a little lower, so their alpha still
 * does the cut) and sinks into the ground about 58 degrees out (its top down to its bottom, so
 * it has no upright end); under the frame its ragged top lies about 125 px below the frame's
 * bottom, under the village's and bushes' margins. When the head sways it slides with the
 * painted bushes. Its strokes take the bushes margins' colours on each side, blended across the
 * middle.
 */
async function browMesh(image, pause) {
  const d = DEPTHS.bushes + 0.2;
  const bottom = PAINT_H + 900;
  const sink = bottom - 20;
  const lo = -MARGIN;
  const hi = PAINT_W + MARGIN;
  const top = (px) => {
    if (px < lo) return THREE.MathUtils.lerp(ridgeAt('bushes', lo) + 8, sink, smooth(lo, -2600, px));
    if (px > hi) return THREE.MathUtils.lerp(ridgeAt('bushes', hi) + 8, sink, smooth(hi, PAINT_W + 2600, px));
    const r = ridgeAt('bushes', px);
    return r == null ? PAINT_H + 125 : Math.min(r + 8, PAINT_H + 125);
  };
  const xs = [];
  for (let px = -2600; px < lo; px += 100) xs.push(px);
  for (let px = lo; px < hi; px += 16) xs.push(px);
  for (let px = hi; px <= PAINT_W + 2600; px += 100) xs.push(px);
  const pos = [];
  const uv0 = [];
  const sides = [];
  // Rows: the ragged top, 560 px below it (the tile's last row), and the bottom.
  for (const px of xs) {
    const t = top(px);
    for (const [py, v] of [[t, 1], [Math.min(bottom, t + 560), 0], [bottom, 0]]) {
      const [tx, ty] = paintToTangent(px, py);
      pos.push(EYE.x + tx * d, EYE.y + ty * d, EYE.z - d);
      uv0.push(px / 400, v);
      sides.push(smooth(PAINT_W * 0.3, PAINT_W * 0.7, px));
    }
  }
  const index = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < 2; j++) {
      const a = i * 3 + j;
      const b = a + 3;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv0, 2));
  geo.setAttribute('browSide', new THREE.Float32BufferAttribute(sides, 1));
  geo.setIndex(index);
  const l = layout.layers.find((k) => k.name === 'bushes');
  const sampler = image ? layerSampler(image, l.rect, { step: 4 }) : null;
  await pause();
  const left = await browTile(sampler, 'left', 31, pause);
  const right = await browTile(sampler, 'right', 32, pause);
  const tile = mix(texture(left, uv()), texture(right, uv()), attribute('browSide', 'float'));
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 });
  mat.colorNode = tile.rgb;
  mat.opacityNode = tile.a;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'brow';
  return mesh;
}

/**
 * Builds the land and the imagined places into `scene`, painting in short slices: the browser
 * paints and handles input whenever a slice's time is up (brush.js pacer).
 */
export async function buildWorld(scene, images = {}) {
  const pause = pacer();
  scene.add(await groundMesh(images, pause));
  await pause();
  scene.add(await buildRing(images, pause));
  await pause();
  scene.add(await browMesh(images.bushes, pause));
  await pause();
  await buildPlaces(scene, groundHeight, pause);
}
