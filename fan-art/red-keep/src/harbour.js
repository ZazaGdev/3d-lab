// The small harbour on the bay: the stone quay at the cliff foot with its water gate, a
// wooden pier on posts, a boathouse and a storehouse on the shore, crates and barrels, rocks
// along the sandy shore, and five little boats (hull, mast and one plain sail, no flags):
// three moored at the pier and two drifting about the bay. Static pieces are merged by
// material; only the boats move (transforms only).
import * as THREE from 'three';
import { PAL, mat, mapMat } from './palette.js';
import { plankTexture, sandTexture } from './pixels.js';
import { Batch } from './batch.js';
import { hash, inRect, QUAY, PIER, BOATHOUSE, STOREHOUSE } from './layout.js';
import { WATER_Y } from './terrain.js';
import { STONE, pitchedRoof, litMat, slitMat } from './towers.js';
import { groundAt, LEAF } from './grounds.js';

const ROCK = new THREE.DodecahedronGeometry(1, 0);
const planks = () => mapMat(plankTexture(), 'planks');

// The water gate in the cliff foot, bollards and a stone coping along the quay's edge.
function quay(b) {
  const gx = -5.5;
  const gz = QUAY.z0;
  const y = -0.1;
  b.stand(slitMat, gx, y, gz + 0.03, 0.66, 0.9, 0.05);
  b.stand(STONE.peach, gx - 0.45, y, gz + 0.06, 0.22, 1.1, 0.14);
  b.stand(STONE.peach, gx + 0.45, y, gz + 0.06, 0.22, 1.1, 0.14);
  b.stand(STONE.peach, gx, y + 0.9, gz + 0.06, 1.12, 0.24, 0.14);
  b.stand(STONE.orange, gx, y + 1.14, gz + 0.06, 0.8, 0.14, 0.14);
  b.stand(STONE.peach, (QUAY.x0 + QUAY.x1) / 2, y, QUAY.z1 - 0.07, QUAY.x1 - QUAY.x0, 0.12, 0.14);
  for (let x = QUAY.x0 + 0.7; x < QUAY.x1; x += 1.6) b.stand(mat(PAL.cliffDark), x, y, QUAY.z1 - 0.16, 0.14, 0.24, 0.14);
}

// A wooden pier on posts, with a finger pier and a head, and mooring posts.
function pier(b) {
  const deck = planks();
  const post = mat(PAL.rockDark);
  const y = 0.15;
  const L = PIER.x1 - PIER.x0;
  const cx = (PIER.x0 + PIER.x1) / 2;
  const cz = (PIER.z0 + PIER.z1) / 2;
  b.stand(deck, cx, y, cz, L, 0.1, PIER.z1 - PIER.z0);
  b.stand(deck, -0.9, y, 4.8, 0.8, 0.1, 1.8);
  b.stand(deck, PIER.x0 - 0.15, y, cz, 0.7, 0.1, 1.8);
  for (let x = PIER.x0 + 0.2; x <= PIER.x1 - 0.3; x += 1.05) {
    for (const z of [PIER.z0 + 0.04, PIER.z1 - 0.04]) b.stand(post, x, -0.55, z, 0.14, 1.0, 0.14);
  }
  for (const [x, z] of [[-1.25, 5.6], [-0.55, 5.6], [PIER.x0 - 0.4, 2.2], [PIER.x0 - 0.4, 4.0]]) b.stand(post, x, -0.55, z, 0.15, 1.15, 0.15);
}

function door(b, x, y, z, w, h, ry) {
  b.box(slitMat, x, y + h / 2, z, w, h, 0.06, ry);
}

// A boathouse on the shore: plank walls, a rust roof, a wide water door in its bay-side end.
function boathouse(b, y) {
  const { x0, x1, z0, z1 } = BOATHOUSE;
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  b.stand(planks(), x, y, z, x1 - x0, 1.0, z1 - z0);
  pitchedRoof(b, { x, z, w: x1 - x0 + 0.2, d: z1 - z0 + 0.2, y: y + 1.0, rise: 0.72 });
  b.stand(STONE.peach, x, y, z, x1 - x0 + 0.1, 0.12, z1 - z0 + 0.1);
  door(b, x0 - 0.02, y, z, 1.1, 0.8, -Math.PI / 2);
  b.box(litMat, x, y + 0.6, z1 + 0.015, 0.2, 0.26, 0.05, 0);
  b.box(litMat, x + 0.4, y + 0.6, z0 - 0.015, 0.2, 0.26, 0.05, Math.PI);
}

// A storehouse: plaster walls, a rust roof with its ridge across, a door toward the path.
function storehouse(b, y) {
  const { x0, x1, z0, z1 } = STOREHOUSE;
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  b.stand(mapMat(sandTexture(), 'sand'), x, y, z, x1 - x0, 1.0, z1 - z0);
  b.stand(planks(), x, y, z, x1 - x0 + 0.08, 0.14, z1 - z0 + 0.08);
  pitchedRoof(b, { x, z, w: x1 - x0 + 0.2, d: z1 - z0 + 0.2, y: y + 1.0, rise: 0.7, alongZ: true });
  door(b, x0 - 0.02, y, z, 0.6, 0.78, -Math.PI / 2);
  b.box(litMat, x1 + 0.015, y + 0.6, z, 0.05, 0.26, 0.2, 0);
  b.box(litMat, x, y + 0.6, z1 + 0.015, 0.2, 0.26, 0.05, 0);
}

function crate(b, x, y, z, s, ry) {
  b.stand(planks(), x, y, z, s, s, s, ry);
  b.stand(mat(PAL.rockDark), x, y + s - 0.04, z, s + 0.02, 0.05, s + 0.02, ry);
}

function barrel(b, x, y, z) {
  b.cylinder(mat(PAL.rockLight), x, y, z, 0.19, 0.4, 0.19, 8);
  b.cylinder(mat(PAL.rockDark), x, y + 0.08, z, 0.205, 0.05, 0.205, 8);
  b.cylinder(mat(PAL.rockDark), x, y + 0.27, z, 0.205, 0.05, 0.205, 8);
}

// A boat in its own group (hull, bow, mast, boom and a triangular sail), built facing +x.
const sailShape = new THREE.Shape();
sailShape.moveTo(0, 0);
sailShape.lineTo(0.55, 0);
sailShape.lineTo(0, 0.95);
const SAIL = new THREE.ExtrudeGeometry(sailShape, { depth: 0.05, bevelEnabled: false });
const _m = new THREE.Matrix4();
function makeBoat(hullColor, scale) {
  const b = new Batch();
  const hull = mat(hullColor);
  b.box(hull, 0, 0.1, 0, 0.95, 0.18, 0.36);
  b.box(hull, 0.5, 0.15, 0, 0.26, 0.26, 0.24);
  b.box(mat(PAL.rockDark), -0.5, 0.17, 0, 0.1, 0.22, 0.34);
  b.box(mat(PAL.rockDark), -0.05, 0.62, 0, 0.07, 1.04, 0.07);
  b.box(mat(PAL.rockDark), 0.18, 0.28, 0, 0.5, 0.05, 0.05);
  b.add(SAIL, mat(PAL.cloud), _m.makeRotationY(Math.PI).setPosition(0.22, 0.3, 0.025));
  const g = new THREE.Group();
  b.build(g);
  g.scale.setScalar(scale);
  return g;
}

// [hull colour, scale, centre x, z, radius x, z, turns per second (0 = moored), phase, heading]
const BOATS = [
  [PAL.rock, 1.4, -5.5, 3.0, 3.5, 1.5, 0.045, 0.5, 0],
  [PAL.rustDeep, 1.3, -8.0, 3.6, 1.3, 1.8, -0.07, 2.5, 0],
  [PAL.rockLight, 1.4, 0.35, 4.9, 0, 0, 0, 0.7, Math.PI / 2],
  [PAL.rust, 1.3, -2.15, 5.2, 0, 0, 0, 1.9, -Math.PI / 2],
  [PAL.rock, 1.35, -0.4, 2.45, 0, 0, 0, 3.3, Math.PI],
];

export function buildHarbour(terrain, parent) {
  const b = new Batch();
  const y0 = (x, z) => groundAt(terrain, x, z, true) ?? 0;
  quay(b);
  pier(b);
  boathouse(b, y0(3.0, 0.8));
  storehouse(b, y0(6.2, 1.3));
  const crates = [[2.6, 2.55, 0.42, 0.2], [3.1, 2.7, 0.36, -0.3], [2.62, 2.55, 0.3, 0.5, 0.42], [7.55, 1.0, 0.42, 0.1], [7.6, 1.55, 0.38, -0.2], [7.55, 1.02, 0.3, 0.4, 0.42]];
  for (const [x, z, s, ry, lift = 0] of crates) crate(b, x, y0(x, z) + lift, z, s, ry);
  for (const [x, z] of [[2.45, 4.55], [2.9, 4.8], [3.35, 4.5], [7.5, 2.25], [7.9, 1.8], [5.0, 3.1]]) barrel(b, x, y0(x, z), z);
  // Rocks and pebbles along the sandy shore, bigger ones in clumps.
  for (const c of terrain.cells.flat()) {
    if (!c || c.kind !== 'sand' || inRect(PIER, c.x, c.z)) continue;
    const r = hash(c.i, c.j, 61);
    if (r < 0.1) {
      b.blob(ROCK, mat(PAL.cliff), c.x, c.top + 0.08, c.z, 0.26, 0.2, 0.24, c.x);
      b.blob(ROCK, mat(PAL.cliffLight), c.x + 0.16, c.top + 0.04, c.z + 0.1, 0.14, 0.1, 0.13, c.z);
    } else if (r < 0.22) {
      b.blob(ROCK, mat(PAL.cliffLight), c.x, c.top + 0.03, c.z, 0.1, 0.07, 0.09, c.x);
    } else if (r < 0.26) {
      b.blob(LEAF, mat(PAL.grass), c.x, c.top + 0.06, c.z, 0.14, 0.12, 0.14);
    }
  }
  b.build(parent);

  const boats = BOATS.map(([hull, scale, cx, cz, rx, rz, speed, phase, heading]) => {
    const group = makeBoat(hull, scale);
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    parent.add(group);
    return { group, center: [cx, cz], rx, rz, speed, phase, heading };
  });
  return { boats };
}

// The drifting boats sail their loops; every boat bobs on the water.
export function updateBoats(boats, t) {
  for (const b of boats) {
    const bob = WATER_Y + 0.03 + Math.sin(t * 1.3 + b.phase) * 0.02;
    if (b.speed === 0) {
      b.group.position.set(b.center[0], bob, b.center[1]);
      b.group.rotation.y = b.heading;
    } else {
      const a = t * b.speed * Math.PI * 2 + b.phase;
      b.group.position.set(b.center[0] + Math.cos(a) * b.rx, bob, b.center[1] + Math.sin(a) * b.rz);
      // Along the loop: the tangent of the ellipse, the bow (+x) pointing forward.
      const dx = -Math.sin(a) * b.rx * Math.sign(b.speed);
      const dz = Math.cos(a) * b.rz * Math.sign(b.speed);
      b.group.rotation.y = -Math.atan2(dz, dx);
    }
    b.group.rotation.z = Math.sin(t * 1.1 + b.phase) * 0.03;
  }
}
