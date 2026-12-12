// The keep's grounds on the island: groves of round trees and pines, hedges, flower beds,
// grass tufts, boulders and outcrops, lamp posts, benches, the fountain and a garden pavilion.
// Everything static is merged by material (batch.js).
import * as THREE from 'three';
import { PAL, mat, mapMat, flat } from './palette.js';
import { cliffTexture, roofTexture } from './pixels.js';
import { Batch } from './batch.js';
import { hash, inRect, RESERVED, FOUNTAIN, PAVILION } from './layout.js';
import { STONE } from './towers.js';
import { SUN_DIR } from './lighting.js';

export const LEAF = new THREE.IcosahedronGeometry(1, 1);
// A faceted leaf clump (20 triangles) for the many small clusters (ivy).
export const LEAF_LOW = new THREE.IcosahedronGeometry(1, 0);
const ROCK = new THREE.DodecahedronGeometry(1, 0);

// Leaf ramps, deep to highlight: the canopy of a round tree takes one of two.
const CANOPY = [
  [PAL.leafDeep, PAL.leafDark, PAL.leaf, PAL.leafLight, PAL.leafHi],
  [PAL.leafDeep, PAL.leafDeep, PAL.leafDark, PAL.leaf, PAL.leafLight],
];

// The sun's direction, so each clump takes a ramp step from how far it sits toward the sun.
const TOWARD_SUN = SUN_DIR;
const _d = new THREE.Vector3();
function leafTone(ramp, dx, dy, dz) {
  _d.set(dx, dy, dz).normalize();
  const lit = _d.dot(TOWARD_SUN);
  return mat(ramp[lit > 0.78 ? 4 : lit > 0.42 ? 3 : lit > 0.0 ? 2 : lit > -0.45 ? 1 : 0]);
}

// Clumps of a round canopy: [x, y, z, radius] round a core at y 1.1, a lower ring, a middle
// ring and a crown. Each is lit or shaded by the side it faces.
const CLUMPS = [
  [-0.4, 0.78, 0.04, 0.3], [0.38, 0.82, -0.08, 0.3], [0.04, 0.74, 0.4, 0.29], [-0.06, 0.8, -0.38, 0.28],
  [-0.28, 1.14, 0.22, 0.3], [0.3, 1.18, -0.16, 0.3], [0.2, 1.12, 0.32, 0.27], [-0.2, 1.1, -0.3, 0.26],
  [0.0, 1.5, 0.0, 0.3], [0.2, 1.46, 0.18, 0.2], [-0.18, 1.44, -0.14, 0.2],
];
const CANOPY_CENTRE = [0, 1.1, 0];

// A round tree standing on y: a brown trunk and a canopy of leaf clumps, the sunward ones
// light and the far ones deep.
export function addTree(batch, x, y, z, s, v) {
  const ramp = CANOPY[v];
  batch.stand(mat(PAL.rock), x, y, z, 0.16 * s, 0.8 * s, 0.16 * s);
  batch.blob(LEAF, mat(ramp[0]), x, y + 1.05 * s, z, 0.5 * s, 0.4 * s, 0.5 * s);
  for (const [cx, cy, cz, r] of CLUMPS) {
    const m = leafTone(ramp, cx - CANOPY_CENTRE[0], cy - CANOPY_CENTRE[1] + 0.15, cz - CANOPY_CENTRE[2]);
    batch.blob(LEAF, m, x + cx * s, y + cy * s, z + cz * s, r * s, r * 0.85 * s, r * s);
  }
}

// A pine: four stacked cones, the lower ones deeper, a lit crown.
export function addPine(batch, x, y, z, s) {
  const tiers = [PAL.leafDeep, PAL.leafDark, PAL.leaf, PAL.leafLight];
  batch.stand(mat(PAL.rock), x, y, z, 0.14 * s, 0.35 * s, 0.14 * s);
  batch.cylinder(mat(tiers[0]), x, y + 0.22 * s, z, 0.5 * s, 0.5 * s, 0.03, 7);
  batch.cylinder(mat(tiers[1]), x, y + 0.55 * s, z, 0.42 * s, 0.46 * s, 0.03, 7);
  batch.cylinder(mat(tiers[2]), x, y + 0.86 * s, z, 0.32 * s, 0.46 * s, 0.03, 7);
  batch.cylinder(mat(tiers[3]), x, y + 1.14 * s, z, 0.22 * s, 0.44 * s, 0.02, 7);
}

// A cypress: a tall narrow flame of stacked ellipsoids in dark green, each with a lighter
// clump on its sunward side. `s` scales it (1 is about 1.7 units tall).
export function addCypress(batch, x, y, z, s = 1) {
  const deep = mat(PAL.cypressDeep);
  const dark = mat(PAL.cypressDark);
  const mid = mat(PAL.cypress);
  const light = mat(PAL.cypressLight);
  batch.stand(mat(PAL.rockDark), x, y, z, 0.1 * s, 0.3 * s, 0.1 * s);
  const rings = [[0.4, 0.23, deep], [0.72, 0.22, dark], [1.02, 0.19, dark], [1.3, 0.15, mid], [1.55, 0.1, mid]];
  for (const [cy, r, m] of rings) {
    batch.blob(LEAF, m, x, y + cy * s, z, r * s, 0.27 * s, r * s);
    batch.blob(LEAF, light, x + r * 0.45 * s, y + (cy + 0.05) * s, z + r * 0.25 * s, r * 0.62 * s, 0.17 * s, r * 0.62 * s);
  }
  batch.blob(LEAF, mid, x, y + 1.72 * s, z, 0.05 * s, 0.14 * s, 0.05 * s);
}

export function addBush(batch, x, y, z, s = 1) {
  batch.blob(LEAF, mat(PAL.grassDark), x - 0.06 * s, y + 0.1 * s, z - 0.02 * s, 0.22 * s, 0.17 * s, 0.22 * s);
  batch.blob(LEAF, mat(PAL.grass), x + 0.03 * s, y + 0.14 * s, z + 0.03 * s, 0.2 * s, 0.16 * s, 0.2 * s);
  batch.blob(LEAF, mat(PAL.grassLight), x + 0.1 * s, y + 0.21 * s, z + 0.05 * s, 0.13 * s, 0.11 * s, 0.13 * s);
}

export function addBoulder(batch, x, y, z, s) {
  batch.blob(ROCK, mat(PAL.cliff), x, y + 0.12, z, s, s * 0.75, s * 0.9, x);
  batch.blob(ROCK, mat(PAL.cliffLight), x + s * 0.7, y + 0.06, z + s * 0.3, s * 0.5, s * 0.4, s * 0.5, z);
}

// A taller outcrop of three stacked rocks.
function addOutcrop(batch, x, y, z, s) {
  batch.blob(ROCK, mat(PAL.cliffDark), x, y + 0.2 * s, z, 0.7 * s, 0.55 * s, 0.6 * s, x);
  batch.blob(ROCK, mat(PAL.cliff), x + 0.12 * s, y + 0.62 * s, z, 0.5 * s, 0.5 * s, 0.45 * s, z);
  batch.blob(ROCK, mat(PAL.cliffLight), x - 0.05 * s, y + 0.98 * s, z + 0.05 * s, 0.3 * s, 0.32 * s, 0.28 * s, x + z);
}

// Where trees grow: rectangles and the share of every other cell that gets one.
const GROVES = [
  { x0: 7.8, x1: 11.6, z0: 2.5, z1: 11.6, p: 0.4 },
  { x0: 2.5, x1: 7.2, z0: 10.0, z1: 11.6, p: 0.3 },
  { x0: 2.5, x1: 7.2, z0: -11.8, z1: -10.2, p: 0.5 },
  { x0: 7.8, x1: 11.6, z0: -11.6, z1: -4.8, p: 0.36 },
  { x0: 8.0, x1: 11.6, z0: -2.2, z1: 2.5, p: 0.3 },
  { x0: -11.6, x1: -6.4, z0: 7.0, z1: 11.6, p: 0.38 },
  { x0: -4.0, x1: 1.5, z0: 8.0, z1: 11.6, p: 0.28 },
  { x0: -11.8, x1: -10.6, z0: -2.0, z1: 7.0, p: 0.4 },
  { x0: -1.8, x1: 1.5, z0: 5.5, z1: 8.0, p: 0.2 },
];

// Flower beds: rectangles and the share of cells carrying a cluster.
const BEDS = [
  { x0: 8.2, x1: 11.0, z0: 4.4, z1: 8.0, p: 0.5 },
  { x0: 2.6, x1: 4.0, z0: 4.2, z1: 10.0, p: 0.55 },
  { x0: 5.0, x1: 8.4, z0: 3.0, z1: 5.6, p: 0.4 },
  { x0: 4.9, x1: 8.2, z0: 9.6, z1: 10.6, p: 0.5 },
  { x0: -8.5, x1: -6.5, z0: 6.8, z1: 9.0, p: 0.4 },
];
const FLOWERS = [[PAL.flowerRed, PAL.windowLit], [PAL.cloud, PAL.flowerPink], [PAL.flowerPink, PAL.windowLit], [PAL.flowerRed, PAL.cloud]];

// Hedges: [x0, z0, x1, z1] (axis-aligned).
const HEDGES = [
  [5.3, 5.9, 7.7, 5.9], [5.3, 9.2, 7.7, 9.2], [3.4, 4.4, 3.4, 5.6], [8.6, 4.4, 11.0, 4.4],
];
const BENCHES = [[6.5, 5.45, 0], [6.5, 9.55, Math.PI], [8.55, 7.5, -Math.PI / 2], [4.25, 6.0, Math.PI / 2], [-8.25, -0.75, 0], [-2.0, -0.75, 0]];
const LAMPS = [
  [1.75, -5.25], [3.75, -6.25], [5.75, -4.25], [4.3, -2.95], [3.75, 4.75],
  [-8.25, -1.25], [-1.75, -1.25], [4.25, 8.75], [8.75, 8.75],
];
const BOULDERS = [
  [3.4, -10.9, 0.34], [8.8, -6.5, 0.36], [9.4, -8.8, 0.4], [-11.0, 5.0, 0.34], [-9.5, 9.6, 0.36],
  [-3.2, 10.6, 0.34], [0.2, 9.6, 0.32], [10.9, 1.2, 0.34], [9.4, 3.4, 0.3],
  [-2.2, 11.0, 0.3], [7.8, -1.6, 0.3], [-10.9, -3.2, 0.34], [-7.0, 10.9, 0.3],
];
const OUTCROPS = [[10.4, -7.4, 1.2], [-11.0, -1.2, 1.0], [-1.2, 11.0, 0.9], [11.0, 6.4, 1.0]];

// The ground's height at a point if it is grass, a terrace or (with `any`) any dry land.
export function groundAt(terrain, x, z, any = false) {
  const c = terrain.cellAt(x, z);
  if (!c) return null;
  if (any) return c.kind === 'water' ? null : c.top;
  return c.kind === 'grass' || c.kind === 'terrace' ? c.top : null;
}

function lamp(b, x, y, z) {
  b.stand(mat(PAL.ink), x, y, z, 0.08, 1.05, 0.08);
  b.stand(mat(PAL.ink), x, y + 1.0, z, 0.2, 0.05, 0.2);
  b.stand(flat(PAL.windowLit), x, y + 1.05, z, 0.14, 0.16, 0.14);
  b.stand(mat(PAL.ink), x, y + 1.21, z, 0.2, 0.05, 0.2);
}

function bench(b, x, y, z, ry) {
  const wood = mat(PAL.rockLight);
  b.box(wood, x, y + 0.28, z, 0.85, 0.07, 0.28, ry);
  b.box(wood, x, y + 0.5, z - 0.12 * Math.cos(ry), 0.85, 0.2, 0.05, ry);
  for (const s of [-0.34, 0.34]) b.box(mat(PAL.rockDark), x + s * Math.cos(ry), y + 0.13, z - s * Math.sin(ry), 0.07, 0.26, 0.24, ry);
}

function hedge(b, x0, z0, x1, z1, y) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = Math.hypot(x1 - x0, z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  b.stand(mat(PAL.grassDark), cx, y, cz, alongX ? len : 0.4, 0.38, alongX ? 0.4 : len);
  b.stand(mat(PAL.grass), cx, y + 0.38, cz, alongX ? len - 0.06 : 0.3, 0.08, alongX ? 0.3 : len - 0.06);
}

function fountain(b, y) {
  const { x, z } = FOUNTAIN;
  const stone = mapMat(cliffTexture(), 'cliff');
  b.cylinder(stone, x, y, z, 0.95, 0.4, 0.95, 12);
  b.cylinder(stone, x, y + 0.4, z, 1.03, 0.07, 1.03, 12);
  b.cylinder(mat(PAL.waterLight), x, y + 0.36, z, 0.82, 0.05, 0.82, 12);
  b.cylinder(stone, x, y + 0.4, z, 0.17, 0.75, 0.15, 8);
  b.cylinder(stone, x, y + 1.1, z, 0.42, 0.1, 0.42, 10);
  b.cylinder(mat(PAL.waterLight), x, y + 1.18, z, 0.34, 0.04, 0.34, 10);
  b.cylinder(mat(PAL.cloud), x, y + 1.22, z, 0.07, 0.3, 0.02, 6);
}

// An open pavilion: four stone posts, a floor and a four-sided rust roof.
function pavilion(b, y) {
  const x = (PAVILION.x0 + PAVILION.x1) / 2;
  const z = (PAVILION.z0 + PAVILION.z1) / 2;
  b.stand(STONE.peach, x, y, z, 1.5, 0.12, 1.5);
  for (const [px, pz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) b.stand(STONE.orange, x + px, y + 0.12, z + pz, 0.14, 1.15, 0.14);
  b.stand(STONE.peach, x, y + 1.27, z, 1.5, 0.1, 1.5);
  b.cylinder(mapMat(roofTexture(), 'roof'), x, y + 1.37, z, 1.2, 0.62, 0.04, 4, Math.PI / 4);
  b.stand(mat(PAL.rockDark), x, y + 0.12, z, 0.4, 0.28, 0.4);
}

export function buildGrounds(terrain, parent) {
  const skipped = [];
  const b = new Batch();
  const tufts = new Batch();
  const place = (what, x, z, any = false) => {
    const y = groundAt(terrain, x, z, any);
    if (y === null) skipped.push(`${what} ${x},${z} on ${terrain.kindAt(x, z)}`);
    return y;
  };

  for (const c of terrain.cells.flat()) {
    if (!c || RESERVED.some((r) => inRect(r, c.x, c.z))) continue;
    const grassy = c.kind === 'grass' || c.kind === 'terrace';
    if (!grassy) continue;
    const jx = (hash(c.i, c.j, 31) - 0.5) * 0.3;
    const jz = (hash(c.i, c.j, 32) - 0.5) * 0.3;
    // Trees on every other cell of a grove.
    if (c.i % 2 === 0 && c.j % 2 === 0) {
      const grove = GROVES.find((g) => inRect(g, c.x, c.z));
      if (grove && hash(c.i, c.j, 33) < grove.p) {
        const s = 0.85 + hash(c.i, c.j, 34) * 0.4;
        const kind = hash(c.i, c.j, 35);
        if (kind < 0.2) addPine(b, c.x + jx, c.top, c.z + jz, s);
        else if (kind < 0.4) addCypress(b, c.x + jx, c.top, c.z + jz, s * 0.95);
        else addTree(b, c.x + jx, c.top, c.z + jz, s, kind < 0.7 ? 0 : 1);
        continue;
      }
    }
    const bed = BEDS.find((g) => inRect(g, c.x, c.z));
    if (bed && hash(c.i, c.j, 36) < bed.p) {
      const [a, d] = FLOWERS[Math.floor(hash(c.i, c.j, 37) * FLOWERS.length)];
      for (let k = 0; k < 5; k++) {
        const fx = c.x + (hash(c.i, c.j, 40 + k) - 0.5) * 0.4;
        const fz = c.z + (hash(c.i, c.j, 50 + k) - 0.5) * 0.4;
        tufts.stand(mat(PAL.grassDark), fx, c.top, fz, 0.06, 0.12, 0.06);
        tufts.stand(mat(k % 2 ? a : d), fx, c.top + 0.12, fz, 0.13, 0.11, 0.13);
      }
      continue;
    }
    // Grass tufts and small stones everywhere else, so no stretch of lawn is bare.
    const r = hash(c.i, c.j, 38);
    if (r < 0.2) {
      tufts.stand(mat(PAL.grassDark), c.x + jx, c.top, c.z + jz, 0.1, 0.17, 0.1);
      tufts.stand(mat(PAL.grassLight), c.x + jx + 0.1, c.top, c.z + jz + 0.04, 0.08, 0.12, 0.08);
    } else if (r < 0.25) {
      tufts.blob(ROCK, mat(PAL.cliffLight), c.x + jx, c.top + 0.04, c.z + jz, 0.11, 0.08, 0.1, c.x);
    } else if (r < 0.3 && c.kind === 'grass') {
      addBush(tufts, c.x + jx, c.top, c.z + jz, 0.8 + hash(c.i, c.j, 39) * 0.5);
    }
  }

  // Tufts on the cliff ledges that have grass tops.
  for (const c of terrain.cells.flat()) {
    if (c?.kind !== 'ledgeG') continue;
    tufts.blob(LEAF, mat(PAL.grass), c.x, c.top + 0.1, c.z, 0.24, 0.18, 0.24);
    tufts.blob(LEAF, mat(PAL.grassLight), c.x + 0.1, c.top + 0.16, c.z - 0.06, 0.14, 0.12, 0.14);
  }

  for (const [x0, z0, x1, z1] of HEDGES) {
    const y = place('hedge', x0, z0);
    if (y !== null) hedge(b, x0, z0, x1, z1, y);
  }
  for (const [x, z, ry] of BENCHES) {
    const y = place('bench', x, z, true);
    if (y !== null) bench(b, x, y, z, ry);
  }
  for (const [x, z] of LAMPS) {
    const y = place('lamp', x, z, true);
    if (y !== null) lamp(b, x, y, z);
  }
  for (const [x, z, s] of BOULDERS) {
    const y = groundAt(terrain, x, z, true);
    if (y === null) skipped.push(`boulder ${x},${z}`);
    else addBoulder(b, x, y, z, s);
  }
  for (const [x, z, s] of OUTCROPS) {
    const y = groundAt(terrain, x, z, true);
    if (y === null) skipped.push(`outcrop ${x},${z}`);
    else addOutcrop(b, x, y, z, s);
  }
  fountain(b, 0);
  pavilion(b, 0);

  b.build(parent);
  tufts.build(parent, { cast: false });
  return { skipped };
}
