// The painting's layers standing at their depths. Every layer takes its colour from its image
// by projecting the world position through the fixed start camera (view.js paintingMatrix),
// so from the start eye the screen shows the painting exactly, whatever the geometry; the
// geometry only decides how the layers slide when the head moves. Each layer is cut by its
// own alpha from the layer-cutting script. Past the frame each layer goes on in the tool's strokes (its
// margins, layers.json): at full strength up to the frame and through about the first half of
// each margin, then fading out into the painted world behind, stroke by stroke along a line
// that wanders (see marginFade), so the margin ends in broken stroke tips, never a straight edge.
//
// The shapes, back to front: the sky a dome at infinity that follows the eye; the far hill
// and the hill ranges upright curtains whose top edges follow the painted ridges; the village
// a valley floor rising to the hills' foot at the horizon, with the church and the tree band
// standing upright on it; the cypress a curved shell bulging toward the eye, its foot below
// the frame; the bushes flat cards close by.
import * as THREE from 'three';
import { texture, uniform, positionWorld, cameraPosition, vec2, vec4, float, step, max, mx_noise_float, smoothstep as tslSmoothstep } from 'three/tsl';
import layout from '../assets/layers.json';
import { EYE, PAINT_W, PAINT_H, paintToTangent, paintingMatrix, paintingRotationMatrix } from './view.js';
import { ridgeAt } from './frame.js';
import { seeded, makeCanvas, toTexture } from './paint.js';
import { decodeLayer } from './sample.js';

// The painted ridge of a layer at a painting column (frame.js, free of three).
export { ridgeAt };

// Static URLs so the build copies every image.
const URLS = {
  sky: new URL('../assets/sky.webp', import.meta.url).href,
  far: new URL('../assets/far.webp', import.meta.url).href,
  hills: new URL('../assets/hills.webp', import.meta.url).href,
  village: new URL('../assets/village.webp', import.meta.url).href,
  cypress: new URL('../assets/cypress.webp', import.meta.url).href,
  bushes: new URL('../assets/bushes.webp', import.meta.url).href,
};

// Distances (m) from the eye, compressed on purpose so the village and hills slide visibly
// when the head sways (real ones would leave everything but the cypress still).
export const DEPTHS = {
  far: 1500, // the dark-topped hill and its ridge
  hills: 600, // the hill ranges; the valley floor meets their foot at the horizon
  trees: 200, // the tree band standing at the back of the village
  church: 110, // the church and its steeple
  cypressEdge: 12, // the cypress's outline
  cypressCentre: 10.5, // the middle of its body, nearest the eye
  bushes: 6,
};
// The valley floor lies this far below the eye close by and rises to eye level (the
// painting's horizon) at the hills' foot.
const FLOOR_DROP = 18;
// The church's columns in the painting (px of the layer images) and the width of the ramp
// from the tree band's depth to the church's.
const CHURCH = { from: 1520, to: 1960, ramp: 80 };
// Room to spare round every layer (px of the layer images): the alpha does the exact cut.
const SPARE = 160;
// The dome's radius: any size inside the far plane, since it follows the eye.
const DOME_RADIUS = 9000;
// The margins' fade (fractions of each margin, from the frame out): it runs from FADE.from to
// FADE.to, both moved by a smooth noise FADE.noise px across (a few degrees) by up to
// FADE.wobble, so it is full strength to about half way and gone by the margin's outer end.
const FADE = { from: 0.58, to: 0.9, noise: 200, wobble: 0.08 };
// The tile of strokes the fade goes by (FADE_TILE px of the painting a side): each stroke has
// its own grey and goes when the fade passes it.
const FADE_TILE = 1024;

/**
 * The valley floor's height (m) at distance d east of the eye (along -Z): FLOOR_DROP below the
 * eye close by, rising to eye level at the hills' foot (DEPTHS.hills). The village layer
 * stands on it, and the ground east of the eye follows it past the frame (land.js).
 */
export function floorHeight(d) {
  return EYE.y - FLOOR_DROP * (1 - d / DEPTHS.hills);
}

// The distance east (m) at which the ray of tangent ty (up over east) meets the floor.
function floorDepth(ty) {
  return ty < 0 ? 1 / (1 / DEPTHS.hills - ty / FLOOR_DROP) : Infinity;
}

const paintVP = uniform(paintingMatrix());
const paintRot = uniform(paintingRotationMatrix());
const textures = [];

/**
 * The tile of strokes the margins fade by: strokes at the painting's size (about 1.4-2.8 by
 * 0.2-0.3 degrees), lying along the horizon with a slow wave as the world sky's do, each in its
 * own grey (0.08-0.92), drawn wrapping round so the tile repeats without a seam.
 */
let fadeTexture = null;
function fadeStrokes() {
  if (fadeTexture) return fadeTexture;
  const [c, g] = makeCanvas(FADE_TILE, FADE_TILE);
  const rand = seeded(1890);
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, FADE_TILE, FADE_TILE);
  g.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = rand() * FADE_TILE;
    const y = rand() * FADE_TILE;
    const a = Math.sin(x / 300 + y / 170) * 0.3 + (rand() - 0.5) * 0.6;
    const L = 70 + rand() * 70;
    const v = Math.round(20 + rand() * 215);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 9 + rand() * 7;
    const dx = (Math.cos(a) * L) / 2;
    const dy = (Math.sin(a) * L) / 2;
    const reach = L / 2 + 8;
    for (const ox of new Set([0, x < reach ? FADE_TILE : 0, x > FADE_TILE - reach ? -FADE_TILE : 0])) {
      for (const oy of new Set([0, y < reach ? FADE_TILE : 0, y > FADE_TILE - reach ? -FADE_TILE : 0])) {
        g.beginPath();
        g.moveTo(x - dx + ox, y - dy + oy);
        g.lineTo(x + dx + ox, y + dy + oy);
        g.stroke();
      }
    }
  }
  fadeTexture = toTexture(c, true);
  fadeTexture.colorSpace = THREE.NoColorSpace;
  return fadeTexture;
}

/**
 * 1 up to the frame and through about half of each margin (`m`: left, top, right, bottom, px),
 * 0 by the margin's outer end; a side with no margin is cut by the rect. The fade's line
 * wanders by a smooth noise a few degrees across, and in its band each stroke of the fade tile
 * goes when the fade passes its grey: the margin ends in broken stroke tips.
 */
function marginFade(px, py, m) {
  const sides = [
    [m[0], px.negate()],
    [m[1], py.negate()],
    [m[2], px.sub(PAINT_W)],
    [m[3], py.sub(PAINT_H)],
  ].filter(([margin]) => margin > 0);
  if (!sides.length) return float(1);
  const at = vec2(px, py);
  const wobble = mx_noise_float(at.div(FADE.noise)).mul(FADE.wobble);
  let gone = float(0);
  for (const [margin, out] of sides) gone = max(gone, tslSmoothstep(FADE.from, FADE.to, out.div(margin).add(wobble)));
  const grey = texture(fadeStrokes(), at.div(FADE_TILE)).r;
  return float(1).sub(tslSmoothstep(grey.sub(0.06), grey.add(0.06), gone));
}

/** Colour and alpha of a layer image at the painting point that `clip` (its clip position) is. */
function projected(tex, layer, clip) {
  const { rect, margins = [0, 0, 0, 0] } = layer;
  const ndc = clip.xy.div(clip.w);
  const px = ndc.x.mul(0.5).add(0.5).mul(PAINT_W);
  const py = float(0.5).sub(ndc.y.mul(0.5)).mul(PAINT_H); // rows from the top
  const lu = px.sub(rect[0]).div(rect[2]);
  const lv = py.sub(rect[1]).div(rect[3]);
  const inside = step(0, lu).mul(step(lu, 1)).mul(step(0, lv)).mul(step(lv, 1)).mul(step(0, clip.w));
  // The images are upright (flipY false, loadTexture): v runs down the rows like lv.
  const sample = texture(tex, vec2(lu, lv));
  return { color: sample.rgb, alpha: sample.a.mul(inside).mul(marginFade(px, py, margins)) };
}

function layerMaterial(tex, layer, atInfinity = false) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: atInfinity ? THREE.BackSide : THREE.DoubleSide,
  });
  // A point at infinity is a direction: only the eye's turn applies, never its position.
  const clip = atInfinity
    ? paintRot.mul(vec4(positionWorld.sub(cameraPosition), 0))
    : paintVP.mul(vec4(positionWorld, 1));
  const { color, alpha } = projected(tex, layer, clip);
  mat.colorNode = color;
  mat.opacityNode = alpha;
  return mat;
}

const smoothstep = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * A surface over a grid of painting points: `xs` the columns (px), `ys(px, i)` the rows of
 * column i (px from the top, the same count in every column) and `depth(px, py, ty)` the
 * distance from the start eye of the point the painting shows there.
 */
function surface(xs, ys, depth) {
  const cols = xs.map((x, i) => ys(x, i));
  const ny = cols[0].length;
  const pos = new Float32Array(xs.length * ny * 3);
  let k = 0;
  xs.forEach((px, i) => {
    for (const py of cols[i]) {
      const [tx, ty] = paintToTangent(px, py);
      const d = depth(px, py, ty);
      pos[k++] = EYE.x + tx * d;
      pos[k++] = EYE.y + ty * d;
      pos[k++] = EYE.z - d;
    }
  });
  const index = [];
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ny - 1; j++) {
      const a = i * ny + j;
      const b = a + ny;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo;
}

// Evenly spaced values from a to b, `n` of them.
const spread = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

// A flat card facing the eye at `depth`, covering the layer's rect with room to spare.
function card(rect, depth) {
  const xs = spread(rect[0] - SPARE, rect[0] + rect[2] + SPARE, 2);
  return surface(xs, () => spread(rect[1] - SPARE, rect[1] + rect[3] + SPARE, 2), () => depth);
}

/**
 * An upright curtain at `depth` whose top edge follows the layer's painted ridge (a little
 * above it, so the alpha still does the exact cut) and whose bottom reaches below its rect.
 */
function curtain(name, rect, depth) {
  const step = layout.ridges.step;
  const x0 = rect[0] - SPARE;
  const x1 = rect[0] + rect[2] + SPARE;
  const xs = [];
  for (let x = x0; x < x1; x += step / 2) xs.push(x);
  xs.push(x1);
  const bottom = rect[1] + rect[3] + SPARE;
  const top = (px) => {
    const r = ridgeAt(name, px);
    return Math.max(rect[1], r == null ? rect[1] : r) - 24;
  };
  return surface(xs, (px) => [top(px), bottom], () => depth);
}

// The village: the valley floor rising from FLOOR_DROP below the eye to the hills' foot at
// the horizon, with whatever stands above it upright at the tree band's depth, nearer for
// the church and its steeple.
function villageDepth(px, py, ty) {
  const church =
    smoothstep(CHURCH.from - CHURCH.ramp, CHURCH.from, px) * (1 - smoothstep(CHURCH.to, CHURCH.to + CHURCH.ramp, px));
  const upright = DEPTHS.trees + (DEPTHS.church - DEPTHS.trees) * church;
  return Math.min(floorDepth(ty), upright);
}

function village(rect) {
  // Through the margins on both sides and below the frame.
  const x0 = rect[0] - SPARE;
  const x1 = rect[0] + rect[2] + SPARE;
  const xs = spread(x0, x1, Math.ceil((x1 - x0) / 34));
  const ys = (px) => {
    // The ridge follows the roofs; the steeple rises far above them, so across the church
    // the mesh reaches the layer's top.
    const inChurch = px >= CHURCH.from - CHURCH.ramp && px <= CHURCH.to + CHURCH.ramp;
    const r = ridgeAt('village', px);
    const top = (inChurch ? rect[1] : Math.max(rect[1], r == null ? rect[1] : r)) - 40;
    return spread(top, rect[1] + rect[3] + SPARE, 56);
  };
  return surface(xs, ys, villageDepth);
}

/**
 * The cypress's outline row by row from its alpha: centre and half width (px of the painting)
 * at a painting row, smoothed, the rows above its tip and below its foot held.
 */
function cypressProfile(image, rect) {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  const centre = new Float32Array(h).fill(NaN);
  const half = new Float32Array(h).fill(NaN);
  for (let y = 0; y < h; y++) {
    let lo = -1;
    let hi = -1;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 128) {
        if (lo < 0) lo = x;
        hi = x;
      }
    }
    if (lo < 0) continue;
    centre[y] = rect[0] + ((lo + hi + 1) / 2 / w) * rect[2];
    half[y] = Math.max(40, ((hi - lo + 1) / 2 / w) * rect[2]);
  }
  const fill = (arr) => {
    const hold = (y, last) => {
      if (Number.isNaN(arr[y])) arr[y] = last;
      return arr[y];
    };
    let last = NaN;
    for (let y = 0; y < h; y++) last = hold(y, last);
    last = NaN;
    for (let y = h - 1; y >= 0; y--) last = hold(y, last);
    if (Number.isNaN(arr[0])) arr.fill(rect[0] + rect[2] / 2);
    const out = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      let s = 0;
      let n = 0;
      for (let k = Math.max(0, y - 6); k <= Math.min(h - 1, y + 6); k++, n++) s += arr[k];
      out[y] = s / n;
    }
    return out;
  };
  const c = fill(centre);
  const hw = fill(half);
  return (py) => {
    const y = THREE.MathUtils.clamp(((py - rect[1]) / rect[3]) * h - 0.5, 0, h - 1);
    const y0 = Math.floor(y);
    const y1 = Math.min(h - 1, y0 + 1);
    const f = y - y0;
    return { c: c[y0] + (c[y1] - c[y0]) * f, hw: hw[y0] + (hw[y1] - hw[y0]) * f };
  };
}

// The cypress as a shell: its outline at DEPTHS.cypressEdge, its middle bulging toward the
// eye to DEPTHS.cypressCentre, its foot carried on below the frame.
function cypress(rect, image) {
  const profile = cypressProfile(image, rect);
  const xs = spread(rect[0] - SPARE, rect[0] + rect[2] + SPARE, 64);
  const ys = () => spread(rect[1] - SPARE, rect[1] + rect[3] + SPARE * 2, 128);
  const { cypressEdge: edge, cypressCentre: middle } = DEPTHS;
  return surface(xs, ys, (px, py) => {
    const { c, hw } = profile(py);
    const r = (px - c) / hw;
    return edge - (edge - middle) * Math.max(0, 1 - r * r);
  });
}

// Each layer's file, fetched once (the sky's worker decodes the sky's too).
const blobs = {};
export function layerBlob(name) {
  blobs[name] ??= fetch(URLS[name]).then((res) => {
    if (!res.ok) throw new Error(`${URLS[name]}: ${res.status}`);
    return res.blob();
  });
  return blobs[name];
}

// A layer's texture: its image decoded off the main thread (an ImageBitmap) and kept upright,
// as WebGL 2 cannot flip an ImageBitmap on upload (projected() reads it that way up).
async function loadTexture(name) {
  const tex = new THREE.Texture(await decodeLayer(await layerBlob(name)));
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function geometryFor(l, tex) {
  switch (l.name) {
    case 'sky':
      return new THREE.SphereGeometry(DOME_RADIUS, 96, 48);
    case 'far':
      return curtain('far', l.rect, DEPTHS.far);
    case 'hills':
      return curtain('hills', l.rect, DEPTHS.hills);
    case 'village':
      return village(l.rect);
    case 'cypress':
      return cypress(l.rect, tex.image);
    default:
      return card(l.rect, DEPTHS.bushes);
  }
}

/** Builds every layer into `scene`; returns the sky dome, which must follow the eye. */
export async function buildLayers(scene) {
  const loaded = await Promise.all(layout.layers.map((l) => loadTexture(l.name)));
  // In the layers' order (the loads finish in any order): layerImage looks them up by index.
  textures.push(...loaded);
  let dome = null;
  layout.layers.forEach((l, i) => {
    const atInfinity = l.name === 'sky';
    const mesh = new THREE.Mesh(geometryFor(l, loaded[i]), layerMaterial(loaded[i], l, atInfinity));
    mesh.name = `layer-${l.name}`;
    mesh.renderOrder = i;
    mesh.frustumCulled = false;
    scene.add(mesh);
    if (atInfinity) dome = mesh;
  });
  return dome;
}

/** A layer's loaded image (for the painted world to take the painting's colours). */
export function layerImage(name) {
  const i = layout.layers.findIndex((l) => l.name === name);
  return textures[i]?.image ?? null;
}

// Every layer texture, for uploading them one at a time before the first render.
export function layerTextures() {
  return textures;
}
