// The Red Keep on its headland, after the show's aerial view, as a simplified castle of our
// own: at the high seaward end (front left, over the bay cliff) a group of tall square brick
// towers with flat crenellated tops and pale trim, two tall round towers and one slim round
// tower with a small gold dome; beside it the long hall whose steep roof is a comb of thin
// spires, with lawns and rows of cypresses before it; and the rings of walls with many small
// round turrets stepping down the pale grey headland (rings.js) to the gatehouse and the
// small buildings of the lower wards. No flags, statues or people. The upper ward is the
// plateau x -10.5..-1.5, z -10..-2 at y = 3 (layout.js).
import * as THREE from 'three';
import { PAL, mat, mapMat } from './palette.js';
import { roadTexture } from './pixels.js';
import { Batch } from './batch.js';
import { addTree, addCypress, addBoulder, LEAF } from './grounds.js';
import { HILL_TOP, rnd } from './towers.js';
import { tallSquare, roundTall } from './tall.js';
import { spiredHall } from './hall.js';
import { walls } from './rings.js';
import { ivy } from './ivy.js';

const BASE = HILL_TOP - 0.05;

// The tall group at the seaward end: the tallest keep behind, towers stepping down round it.
const SQUARES = [
  { x: -8.6, z: -5.5, s: 2.0, h: 9.8, tones: ['rust', 'orange'], turrets: true },
  { x: -9.8, z: -3.8, s: 1.3, h: 8.2, tones: ['orange', 'rust'] },
  { x: -8.35, z: -3.5, s: 1.4, h: 7.0, tones: ['rust', 'rust'] },
  { x: -10.0, z: -5.7, s: 1.0, h: 6.4, tones: ['orange', 'orange'] },
];
const ROUNDS = [
  { x: -6.95, z: -4.4, r: 0.7, h: 8.7, tones: ['orange', 'rust'], face: 0.9 },
  { x: -7.05, z: -6.2, r: 0.55, h: 7.4, tones: ['rust', 'orange'], face: 0.9 },
];
// The slim round tower a little apart at the seaward corner, with its small gold dome.
const SLIM = { x: -10.1, z: -2.75, r: 0.3, h: 7.4, tones: ['rust', 'orange'], face: 0.4, crown: 'dome' };

function tallGroup(b) {
  SQUARES.forEach((t, i) => tallSquare(b, { ...t, seed: i + 1 }));
  ROUNDS.forEach((t, i) => roundTall(b, { ...t, seed: 10 + i }));
  roundTall(b, { ...SLIM, seed: 20 });
}

// A row of cypresses from (x0, z0) along (dx, dz), skipping the indices in `gap`.
function cypressRow(b, y, x0, z0, dx, dz, n, s = 1.1, gap = []) {
  for (let i = 0; i < n; i++) {
    if (gap.includes(i)) continue;
    addCypress(b, x0 + dx * i, y, z0 + dz * i, s * (0.92 + 0.16 * rnd(x0 + i, z0)));
  }
}

// Little beds of flowers on the lawn: a stem and a bright head every quarter unit.
const BLOOMS = [PAL.flowerRed, PAL.flowerPink, PAL.flowerYellow, PAL.cloud, PAL.flowerViolet];
function bed(b, x0, x1, z0, z1, y, seed) {
  for (let x = x0; x <= x1; x += 0.2) {
    for (let z = z0; z <= z1; z += 0.2) {
      const px = x + (rnd(seed + x, z) - 0.5) * 0.1;
      const pz = z + (rnd(seed + z, x) - 0.5) * 0.1;
      b.stand(mat(PAL.grassDark), px, y, pz, 0.05, 0.1, 0.05);
      b.stand(mat(BLOOMS[Math.floor(rnd(seed, x * 7 + z * 3) * BLOOMS.length)]), px, y + 0.1, pz, 0.1, 0.09, 0.1);
    }
  }
}

// The gardens: paths, lawns' beds, rows of cypresses beside the hall and along the terraces,
// and a few round trees.
function gardens(b) {
  const y = HILL_TOP;
  const road = mapMat(roadTexture(), 'road');
  b.stand(road, -3.55, y, -4.0, 4.1, 0.03, 0.5);
  b.stand(road, -4.25, y, -4.95, 0.5, 0.03, 1.9);
  bed(b, -3.9, -2.5, -5.0, -4.5, y, 3);
  bed(b, -6.0, -4.8, -3.5, -3.0, y, 5);
  cypressRow(b, y, -5.9, -5.35, 0.55, 0, 7, 1.15, [3]);
  cypressRow(b, y, -6.6, -9.2, 0, 0.45, 4, 1.05);
  addTree(b, -3.1, y, -3.3, 0.8, 0);
  addTree(b, -5.5, y, -2.85, 0.75, 1);
  addTree(b, -6.4, y, -8.2, 0.8, 0);
  // Ward 2 (y 2): a row beside the wall, a few more by the gate.
  cypressRow(b, 2, -1.4, -9.0, 0, 0.6, 8, 1.05);
  cypressRow(b, 2, -1.2, -3.3, 0.45, 0, 2, 1.0);
  // Ward 3 (y 1) and the ground ward.
  cypressRow(b, 1, 2.0, -5.2, 0, 0.55, 4, 1.0);
  cypressRow(b, 0, 3.0, -7.6, 0.75, 0, 5, 1.1);
  addTree(b, 5.1, 0, -8.9, 0.7, 1);
  addTree(b, 5.2, 0, -5.5, 0.75, 0);
  addTree(b, 3.2, 0, -5.8, 0.7, 1);
}

// Ivy climbing the foot of the tall towers above the front wall.
function ivies(b) {
  ivy(b, -9.8, BASE + 0.05, -3.13, 0, 1.0, 2.4);
  ivy(b, -8.35, BASE + 0.05, -2.79, 0, 1.1, 2.0);
  ivy(b, -10.12, BASE + 0.05, -2.45, 0, 0.8, 1.5);
  ivy(b, -6.4, BASE + 0.05, -3.7, Math.PI / 2, 0.9, 1.5);
}

// Rock and scrub on the headland's ledges: pale boulders and clumps of green.
function scrub(b, terrain) {
  for (const c of terrain.cells.flat()) {
    if (!c || (c.kind !== 'ledge' && c.kind !== 'ledgeG') || c.x > 3 || c.z > 0) continue;
    const r = rnd(c.i * 3.1, c.j);
    if (r < 0.2) addBoulder(b, c.x, c.top, c.z, 0.3 + rnd(c.i, c.j * 2) * 0.35);
    else if (r < 0.5) {
      b.blob(LEAF, mat(PAL.leafDark), c.x - 0.05, c.top + 0.12, c.z, 0.26, 0.2, 0.26);
      b.blob(LEAF, mat(r < 0.35 ? PAL.leaf : PAL.leafLight), c.x + 0.07, c.top + 0.2, c.z + 0.03, 0.17, 0.14, 0.17);
    }
  }
}

export function buildKeep(parent, terrain) {
  const b = new Batch();
  tallGroup(b);
  spiredHall(b, { x: -4.25, z: -6.7, w: 4.1, d: 1.6, h: 2.3 });
  walls(b);
  gardens(b);
  ivies(b);
  scrub(b, terrain);
  const group = new THREE.Group();
  group.name = 'red-keep';
  b.build(group);
  parent.add(group);
  return { group };
}
