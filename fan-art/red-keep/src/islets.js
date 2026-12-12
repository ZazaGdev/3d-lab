// Life around the island: four little floating islets (a grass top, a ring of soil and a
// cone of rock, with a tree or two) that bob slowly out of phase, and a few small flocks of
// dark pixel birds that flap and glide in loops round the island. The islets are merged
// meshes in their own groups; the birds are one instanced mesh. Animation changes
// transforms only (instance matrices for the birds).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL, mat, mapMat } from './palette.js';
import { grassTexture, soilTexture, rockTexture } from './pixels.js';
import { Batch } from './batch.js';
import { addTree, addPine, addBush, addBoulder } from './grounds.js';

// [x, y, z, radius, depth of rock, bob phase, things standing on it]
const ISLETS = [
  { at: [-17, 6, 7], r: 2.3, depth: 2.8, phase: 0, trees: [[-0.5, 0.2, 1.0, 0], [0.8, -0.5, 0.8, 1]], pines: [], bush: [[0.2, 0.9]], boulder: [[1.1, 0.7, 0.3]] },
  { at: [16, -3, -8], r: 1.9, depth: 2.4, phase: 2.1, trees: [[0.3, 0.1, 1.0, 1]], pines: [[-0.8, -0.4, 0.9]], bush: [], boulder: [[-0.2, 0.9, 0.28]] },
  { at: [-8, 4, -17], r: 1.6, depth: 2.0, phase: 4.0, trees: [], pines: [[0.1, 0.1, 1.1], [-0.7, 0.5, 0.8]], bush: [[0.6, -0.5]], boulder: [] },
  { at: [13, -8.5, -2], r: 2.1, depth: 2.6, phase: 5.3, trees: [[0.4, -0.2, 0.9, 0]], pines: [[-0.8, 0.3, 0.9]], bush: [[0.9, 0.7]], boulder: [[-0.3, -1.0, 0.3]] },
];

function buildIslet(spec) {
  const { r, depth } = spec;
  const b = new Batch();
  b.cylinder(mapMat(grassTexture(), 'grass'), 0, -0.35, 0, r, 0.35, r, 9);
  b.cylinder(mapMat(soilTexture(), 'soil'), 0, -0.95, 0, r * 0.88, 0.6, r * 0.98, 9);
  b.cylinder(mapMat(rockTexture(), 'rock'), 0, -0.95 - depth, 0, r * 0.1, depth, r * 0.9, 8);
  b.cylinder(mapMat(rockTexture(), 'rock'), r * 0.45, -0.95 - depth * 0.6, r * 0.2, r * 0.05, depth * 0.6, r * 0.4, 6);
  b.cylinder(mapMat(rockTexture(), 'rock'), -r * 0.4, -0.95 - depth * 0.5, -r * 0.3, r * 0.05, depth * 0.5, r * 0.35, 6);
  for (const [x, z, s, v] of spec.trees) addTree(b, x, 0, z, s, v);
  for (const [x, z, s] of spec.pines) addPine(b, x, 0, z, s);
  for (const [x, z] of spec.bush) addBush(b, x, 0, z, 1);
  for (const [x, z, s] of spec.boulder) addBoulder(b, x, 0, z, s);
  const group = new THREE.Group();
  b.build(group);
  group.position.set(...spec.at);
  return group;
}

// One bird facing +x: a body and two wings spread in a shallow V.
function birdGeometry() {
  const body = new THREE.BoxGeometry(0.26, 0.09, 0.1);
  const wing = (side) => {
    const g = new THREE.BoxGeometry(0.2, 0.05, 0.44);
    g.translate(0, 0, side * 0.24);
    g.rotateX(side * -0.5);
    return g;
  };
  return mergeGeometries([body, wing(1), wing(-1)]);
}

// [birds, loop radius x, loop radius z, height, turns per second, phase, spread]
const FLOCKS = [
  [5, 21, 17, 9.5, 0.011, 0.0, 1.5],
  [4, 24, 20, 1.5, -0.0085, 2.0, 1.3],
  // (a wider loop than before, so it swings round the frozen dragon instead of through it)
  [3, 24, 15, 11, 0.013, 4.1, 1.1],
  [6, 26, 22, -2.5, -0.0095, 5.2, 1.7],
];

export function buildLife(scene) {
  const islets = ISLETS.map((spec) => {
    const group = buildIslet(spec);
    scene.add(group);
    return { group, baseY: spec.at[1], phase: spec.phase };
  });

  const total = FLOCKS.reduce((n, f) => n + f[0], 0);
  const mesh = new THREE.InstancedMesh(birdGeometry(), mat(PAL.ink), total);
  mesh.frustumCulled = false;
  mesh.name = 'birds';
  const birds = [];
  FLOCKS.forEach(([n, rx, rz, h, speed, phase, spread], f) => {
    for (let k = 0; k < n; k++) {
      const r = (s) => {
        const v = Math.sin((f * 17 + k + 1) * 12.9898 + s * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      birds.push({ flock: { rx, rz, h, speed, phase }, off: [(r(1) - 0.5) * spread * 2, (r(2) - 0.5) * spread * 0.6, (r(3) - 0.5) * spread * 2], flap: r(4) * 6.28, rate: 7 + r(5) * 2 });
    }
  });
  scene.add(mesh);
  return { islets, birds, mesh };
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function updateLife(life, t) {
  for (const i of life.islets) {
    i.group.position.y = i.baseY + Math.sin(t * 0.55 + i.phase) * 0.28;
    i.group.rotation.y = Math.sin(t * 0.13 + i.phase) * 0.12;
  }
  life.birds.forEach((b, k) => {
    const { rx, rz, h, speed, phase } = b.flock;
    const a = (t * speed + phase) * Math.PI * 2;
    // The flock's loop and the direction it flies along it.
    const dx = -Math.sin(a) * rx * Math.sign(speed);
    const dz = Math.cos(a) * rz * Math.sign(speed);
    const heading = -Math.atan2(dz, dx);
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const ox = b.off[0] * c + b.off[2] * s;
    const oz = -b.off[0] * s + b.off[2] * c;
    _p.set(Math.cos(a) * rx + ox, h + Math.sin(a * 2) * 0.8 + b.off[1] + Math.sin(t * 1.7 + b.flap) * 0.12, Math.sin(a) * rz + oz);
    _q.setFromAxisAngle(_up, heading);
    // Flap: the wings' V closes and opens (a squash along the bird's up axis).
    _s.set(1, 0.25 + 0.85 * (0.5 + 0.5 * Math.sin(t * b.rate + b.flap)), 1);
    life.mesh.setMatrixAt(k, _m.compose(_p, _q, _s));
  });
  life.mesh.instanceMatrix.needsUpdate = true;
}
