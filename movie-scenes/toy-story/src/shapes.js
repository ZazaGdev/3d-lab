// Geometry helpers: boxes with softly rounded edges and UVs in metres, and gently rumpled
// soft furnishings (quilt, hanging cloth, pillows).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './textures.js';

const shift = seeded(2417);
const smooth = THREE.MathUtils.smoothstep;

// Rewrites a box-like geometry's UVs in metres, projected onto each face's plane, with the
// texture's v axis along the box's longest side, so wood grain and brush strokes run along
// the board. A random shift keeps neighbouring boards from showing the same grain.
export function metresUV(geometry) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3()).toArray();
  const grain = size.indexOf(Math.max(...size));
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const du = shift() * 3;
  const dv = shift() * 3;
  const p = [0, 0, 0];
  const n = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    n[0] = Math.abs(nor.getX(i));
    n[1] = Math.abs(nor.getY(i));
    n[2] = Math.abs(nor.getZ(i));
    const face = n.indexOf(Math.max(...n));
    p[0] = pos.getX(i);
    p[1] = pos.getY(i);
    p[2] = pos.getZ(i);
    const [a, b] = [0, 1, 2].filter((k) => k !== face);
    const along = grain === a || grain === b ? grain : b;
    const across = along === a ? b : a;
    uv.setXY(i, p[across] + du, p[along] + dv);
  }
  uv.needsUpdate = true;
  return geometry;
}

// A box with softly rounded edges so they catch the light. Small boxes get one rounding
// segment to keep the vertex count down.
export function bevelBox(w, h, d, radius = 0.004) {
  const r = Math.min(radius, Math.min(w, h, d) * 0.3);
  return new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.25 ? 2 : 1, r);
}

// The box for a material: bevelled, with UVs in metres when the material is laid out that
// way (wood, plain paint). Multi-material boxes (books) keep their per-face UVs.
export function boxFor(w, h, d, material, radius) {
  const geo = bevelBox(w, h, d, radius);
  if (!Array.isArray(material) && material.userData.metres) metresUV(geo);
  return geo;
}

// Vertex normals averaged over every vertex at the same position, so a mesh built from
// separate faces or with seams shades as one soft surface.
export function smoothNormals(geometry) {
  geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const key = (i) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  const sums = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    if (!sums.has(k)) sums.set(k, new THREE.Vector3());
    sums.get(k).add(new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)));
  }
  for (let i = 0; i < pos.count; i++) {
    const s = sums.get(key(i)).clone().normalize();
    nor.setXYZ(i, s.x, s.y, s.z);
  }
  nor.needsUpdate = true;
  return geometry;
}

// A few soft lumps and shallow creases, as a height offset over a w x l area.
function rumpleField(w, l, seed, { lump = 0.012, crease = 0.0025 } = {}) {
  const rand = seeded(seed);
  const lumps = Array.from({ length: 5 }, () => ({
    x: (rand() - 0.5) * w * 0.8,
    z: (rand() - 0.5) * l * 0.8,
    r: 0.12 + rand() * 0.16,
    h: (rand() - 0.35) * lump,
  }));
  const creases = Array.from({ length: 3 }, () => ({
    c: Math.cos(rand() * Math.PI),
    s: Math.sin(rand() * Math.PI),
    f: 8 + rand() * 9,
    p: rand() * 6.283,
    a: crease * (0.6 + rand() * 0.6),
  }));
  return (x, z) => {
    let dy = 0;
    for (const L of lumps) dy += L.h * Math.exp(-((x - L.x) ** 2 + (z - L.z) ** 2) / (L.r * L.r));
    for (const k of creases) dy += k.a * Math.sin((x * k.c + z * k.s) * k.f + k.p);
    return dy;
  };
}

// A quilt lying on the mattress: a soft slab w x t x l whose top has gentle lumps and
// creases and whose edges round down onto the mattress. UVs as a box (0 to 1 per face).
// Returns the geometry and heightAt(x, z): the top surface's height in the quilt's frame.
export function quiltGeometry(w, t, l, seed = 7) {
  const field = rumpleField(w, l, seed);
  const edge = (x, z) => Math.max(smooth(Math.abs(x), w / 2 - 0.07, w / 2), smooth(Math.abs(z), l / 2 - 0.05, l / 2));
  const top = (x, z) => {
    const e = edge(x, z);
    return t / 2 + field(x, z) * (1 - e) - e * t * 0.55;
  };
  const geo = new THREE.BoxGeometry(w, t, l, 40, 1, 60);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) pos.setY(i, top(pos.getX(i), pos.getZ(i)));
  }
  smoothNormals(geo);
  return { geometry: geo, heightAt: top };
}

// A hanging cloth panel w x h (a plane facing +z) with soft vertical folds that deepen
// towards the hem and only ever push outwards (+z).
export function drapeGeometry(w, h, { folds = 6, depth = 0.012, seed = 3 } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, Math.ceil(w * 40), 6);
  const rand = seeded(seed);
  const phase = rand() * 6.283;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = 0.5 - pos.getY(i) / h; // 0 at the top, 1 at the hem
    const wave = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * folds + phase + Math.sin(x * 7) * 0.6);
    pos.setZ(i, depth * wave * (0.2 + 0.8 * t));
  }
  geo.computeVertexNormals();
  return geo;
}

// A stuffed pillow w x h x d: fullest in the middle and pinched to a seam round the edge,
// the edges pulled in between plump corners, a flattened underside resting on the bed and
// a shallow dent where a head lay. The seam is at y = 0; the underside reaches y = -bottom.
export function pillowGeometry(w, h, d, seed = 5) {
  const rand = seeded(seed);
  const above = h * 0.78;
  const bottom = h - above;
  const dent = { x: (rand() - 0.5) * w * 0.25, z: (rand() - 0.5) * d * 0.25, r: Math.min(w, d) * 0.32 };
  const field = rumpleField(w, d, seed + 1, { lump: 0.006, crease: 0.0015 });
  const half = (sign) => {
    const g = new THREE.PlaneGeometry(2, 2, 40, 28);
    g.rotateX(-sign * Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getZ(i);
      const f = Math.max(0, (1 - u * u) * (1 - v * v));
      const x = (u * w) / 2 * (1 - 0.07 * (1 - v * v));
      const z = (v * d) / 2 * (1 - 0.07 * (1 - u * u));
      let y;
      if (sign > 0) {
        const hollow = 0.22 * above * Math.exp(-((x - dent.x) ** 2 + (z - dent.z) ** 2) / (dent.r * dent.r));
        y = Math.max(0, f ** 0.55 * above - hollow * f ** 0.5 + field(x, z) * f);
      } else {
        y = -bottom * Math.min(1, f ** 0.35 * 1.5);
      }
      pos.setXYZ(i, x, y, z);
    }
    return g;
  };
  const geo = mergeGeometries([half(1), half(-1)]);
  smoothNormals(geo);
  geo.userData.bottom = bottom;
  return geo;
}
