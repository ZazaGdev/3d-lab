// Building blocks for the castle: drum and square towers with crowns, crenellated walls,
// pitched roofs and openings. Everything is added to a Batch (merged by material). Sizes are
// chosen so merlons, slits and windows stay at least two render pixels wide at the start
// zoom (about 0.07 world units per render pixel on a laptop).
import * as THREE from 'three';
import { PAL, mat, mapMat, flat } from './palette.js';
import { stoneRustTexture, stoneOrangeTexture, stonePeachTexture, roofTexture } from './pixels.js';

export const HILL_TOP = 3;
const HALF_DOME = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();

// Two red-brown bricks (rust: deeper, orange: warmer) and the pale sandstone trim (peach),
// courses drawn on the textures.
export const STONE = {
  rust: mapMat(stoneRustTexture(), 'stoneRust'),
  orange: mapMat(stoneOrangeTexture(), 'stoneOrange'),
  peach: mapMat(stonePeachTexture(), 'stonePeach'),
};
// A little of the stone's own colour is added on top of the lighting, so the shaded faces
// still glow warm like sunlit sandstone instead of going brown.
for (const [key, m] of Object.entries(STONE)) {
  m.emissive = new THREE.Color('#ffffff');
  m.emissiveMap = m.map;
  m.emissiveIntensity = key === 'peach' ? 0.22 : 0.3;
}
const roof = mapMat(roofTexture(), 'roof');
const band = mat(PAL.brickDeep);
// Merlons are cut from the same pale sandstone as the trim.
const merlonMat = STONE.peach;
const slitMat = mat(PAL.ink);
const litMat = flat(PAL.windowLit);

// A small repeatable random value per (seed, k).
export function rnd(seed, k) {
  const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// One opening on a vertical face: a slit (dark, tall and thin) or a window (dark or lit).
// `x, z` is the face's point at height y; `ry` turns it to face outward (0 faces +z).
function opening(b, kind, lit, x, y, z, ry) {
  if (kind === 'slit') b.box(slitMat, x, y, z, 0.12, 0.3, 0.05, ry);
  else b.box(lit ? litMat : slitMat, x, y, z, 0.16, 0.2, 0.05, ry);
}

// Merlons along the top edge of an axis-aligned rectangle (x0..x1, z0..z1) at height y.
export function rectCrenels(b, x0, z0, x1, z1, y, inset = 0.06, material = merlonMat) {
  const step = 0.3;
  const sx = Math.max(2, Math.round((x1 - x0) / step));
  for (let i = 0; i <= sx; i++) {
    const x = x0 + ((x1 - x0) * i) / sx;
    for (const z of [z0 + inset, z1 - inset]) b.stand(material, x, y, z, 0.15, 0.18, 0.12);
  }
  const sz = Math.max(2, Math.round((z1 - z0) / step));
  for (let i = 1; i < sz; i++) {
    const z = z0 + ((z1 - z0) * i) / sz;
    for (const x of [x0 + inset, x1 - inset]) b.stand(material, x, y, z, 0.12, 0.18, 0.15);
  }
}

// A single row of merlons along a wall's top, from (x0, z0) to (x1, z1), t thick.
function lineCrenels(b, x0, z0, x1, z1, y, t) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const n = Math.max(2, Math.round(len / 0.3));
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * len;
    const x = alongX ? Math.min(x0, x1) + u : x0;
    const z = alongX ? z0 : Math.min(z0, z1) + u;
    b.stand(merlonMat, x, y, z, alongX ? 0.15 : t, 0.18, alongX ? t : 0.15);
  }
}

// A drum tower with a flat, crenellated top (no cone: the show's towers are flat-topped).
// o: x, z, r, h (to the top of its parapet), tones [lower, upper], base (defaults to the
// hilltop), seed (varies the openings).
export function drumTower(b, o) {
  const { x, z, r, h, tones = ['orange', 'peach'], base = HILL_TOP - 0.05, seed = 1 } = o;
  const lowH = h * 0.6;
  const top = base + h;
  b.cylinder(STONE[tones[0]], x, base, z, r, lowH, r, 12);
  b.cylinder(band, x, base + lowH, z, r + 0.035, 0.09, r + 0.035, 12);
  b.cylinder(STONE[tones[1]], x, base + lowH + 0.09, z, r, h - lowH - 0.29, r, 12);
  b.cylinder(STONE[tones[1]], x, top - 0.2, z, r + 0.07, 0.2, r + 0.07, 12);
  const R = r + 0.04;
  const n = Math.max(6, Math.round((Math.PI * 2 * R) / 0.26));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.box(merlonMat, x + Math.sin(a) * R, top + 0.09, z + Math.cos(a) * R, 0.15, 0.18, 0.12, a);
  }
  // Rows of arrow slits and small windows up the shaft, some lit.
  const rows = Math.max(1, Math.min(4, Math.round(h / 0.9)));
  for (let row = 0; row < rows; row++) {
    const y = base + 0.45 + ((h - 1.0) * (row + 0.5)) / rows;
    const per = r > 0.28 ? 3 : 2;
    for (let k = 0; k < per; k++) {
      const a = ((row * 0.37 + k / per + rnd(seed, row * 3 + k) * 0.12) % 1) * Math.PI * 2;
      const R = r + 0.015;
      const win = rnd(seed + 5, row * 3 + k) < 0.45;
      opening(b, win ? 'win' : 'slit', win && rnd(seed + 9, row * 3 + k) < 0.75, x + Math.sin(a) * R, y, z + Math.cos(a) * R, a);
    }
  }
}

// A square tower with a flat crenellated top.
export function squareTower(b, o) {
  const { x, z, s, h, tones = ['orange', 'peach'], base = HILL_TOP - 0.05, seed = 1 } = o;
  const lowH = h * 0.6;
  const top = base + h;
  b.stand(STONE[tones[0]], x, base, z, s, lowH, s);
  b.stand(band, x, base + lowH, z, s + 0.07, 0.09, s + 0.07);
  b.stand(STONE[tones[1]], x, base + lowH + 0.09, z, s, h - lowH - 0.29, s);
  b.stand(STONE[tones[1]], x, top - 0.2, z, s + 0.12, 0.2, s + 0.12);
  rectCrenels(b, x - s / 2 - 0.02, z - s / 2 - 0.02, x + s / 2 + 0.02, z + s / 2 + 0.02, top, 0.05);
  const rows = Math.max(1, Math.min(4, Math.round(h / 0.9)));
  for (let row = 0; row < rows; row++) {
    const y = base + 0.45 + ((h - 1.0) * (row + 0.5)) / rows;
    const win = rnd(seed, row) < 0.5;
    const lit = rnd(seed + 3, row) < 0.55;
    const off = s / 2 + 0.015;
    opening(b, win ? 'win' : 'slit', lit, x, y, z + off, 0);
    opening(b, win ? 'slit' : 'win', lit, x + off, y, z, Math.PI / 2);
    opening(b, 'slit', false, x, y, z - off, Math.PI);
    opening(b, 'slit', false, x - off, y, z, -Math.PI / 2);
  }
}

// A plain stone block, optionally crenellated on top and with arrow slits on its long faces.
export function block(b, o) {
  const { x, z, w, d, h, tone = 'orange', base = HILL_TOP - 0.05, crenel = true, slits = true, seed = 1 } = o;
  // The body ends a hair under the rim's top, so the two never share a face plane.
  b.stand(STONE[tone], x, base, z, w, h - 0.06, d);
  b.stand(STONE.peach, x, base + h - 0.12, z, w + 0.1, 0.12, d + 0.1);
  if (crenel) rectCrenels(b, x - w / 2 - 0.05, z - d / 2 - 0.05, x + w / 2 + 0.05, z + d / 2 + 0.05, base + h, 0.05);
  if (slits) {
    const y = base + h * 0.5;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < Math.floor(w / 0.6); i++) {
        const px = x - w / 2 + 0.3 + i * 0.6;
        const win = rnd(seed, i * 2 + (sx > 0 ? 1 : 0)) < 0.35;
        opening(b, win ? 'win' : 'slit', win && rnd(seed + 2, i) < 0.5, px, y, z + (sx * d) / 2 + sx * 0.015, sx > 0 ? 0 : Math.PI);
      }
    }
  }
}

// A crenellated wall along one axis from (x0, z0) to (x1, z1), thickness t, with slits.
export function wall(b, o) {
  const { x0, z0, x1, z1, h, t = 0.24, tone = 'orange', base = HILL_TOP - 0.05, seed = 1 } = o;
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const w = alongX ? len : t;
  const d = alongX ? t : len;
  // The body ends under the cap's top, and the cap runs a hair past its ends, so no faces are flush.
  b.stand(STONE[tone], cx, base, cz, w, h - 0.05, d);
  b.stand(STONE.peach, cx, base + h - 0.1, cz, w + (alongX ? 0.02 : 0.08), 0.1, d + (alongX ? 0.08 : 0.02));
  lineCrenels(b, x0, z0, x1, z1, base + h, t);
  // Slits along the wall on both faces.
  const n = Math.floor(len / 0.7);
  for (let i = 0; i < n; i++) {
    const u = -len / 2 + (len * (i + 0.5)) / n;
    for (const side of [-1, 1]) {
      if (rnd(seed, i * 2 + side) < 0.25) continue;
      const px = alongX ? cx + u : cx + side * (t / 2 + 0.015);
      const pz = alongX ? cz + side * (t / 2 + 0.015) : cz + u;
      const ry = alongX ? (side > 0 ? 0 : Math.PI) : side > 0 ? Math.PI / 2 : -Math.PI / 2;
      opening(b, 'slit', false, px, base + h * 0.5, pz, ry);
    }
  }
}

// A pitched roof over a rectangle: ridge along x (or along z when `alongZ`), dark rust.
export function pitchedRoof(b, o) {
  const { x, z, w, d, y, rise = 0.55, alongZ = false } = o;
  const span = alongZ ? w : d;
  const len = alongZ ? d : w;
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2 - 0.07, 0);
  shape.lineTo(span / 2 + 0.07, 0);
  shape.lineTo(0, rise);
  const g = new THREE.ExtrudeGeometry(shape, { depth: len + 0.12, bevelEnabled: false });
  g.translate(0, 0, -(len + 0.12) / 2);
  // The extrusion runs along z with the span across x; turn it for a ridge along x.
  _q.setFromEuler(_e.set(0, alongZ ? 0 : Math.PI / 2, 0));
  b.add(g, roof, _m.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1)));
  g.dispose();
}

// A dark arch face on a vertical wall: a square opening with a round top, facing `ry`.
export function archway(b, x, y0, z, w, h, ry) {
  b.box(slitMat, x, y0 + (h - w / 2) / 2, z, w, h - w / 2, 0.06, ry);
  const g = new THREE.CylinderGeometry(w / 2, w / 2, 0.06, 12);
  _q.setFromEuler(_e.set(Math.PI / 2, ry, 0, 'YXZ'));
  b.add(g, slitMat, _m.compose(new THREE.Vector3(x, y0 + h - w / 2, z), _q, new THREE.Vector3(1, 1, 1)));
  g.dispose();
}

export { litMat, slitMat, merlonMat, HALF_DOME, roof, band };
