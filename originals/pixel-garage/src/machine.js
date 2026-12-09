// The right side of the garage: the big home-built machine. A round teal tank on short legs
// with three cyan glowing portholes, pipes running up to the ceiling and along it, a wall
// panel of dials, toggle switches and blinking LEDs, a bundle of cables snaking across the
// floor to a small generator, and a rubber mat in front. `buildMachine(scene)` returns the
// colliders.
import * as THREE from 'three';
import { GARAGE, rbox, addMesh, addSunk, footprint } from './garage.js';
import { PAL, mat } from './palette.js';
import { CYAN_GLOW, cyanGlow, blinker } from './lighting.js';

const TANK = { x: 2.25, z: CYAN_GLOW.z, r: 0.6, y0: 0.3, h: 1.3 };
const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);

function buildTank() {
  const group = new THREE.Group();
  group.name = 'machine-tank';
  const { x, z, r, y0, h } = TANK;
  addMesh(group, new THREE.CylinderGeometry(r, r, h, 24), mat(PAL.teal), x, y0 + h / 2, z);
  const dome = addMesh(group, new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(PAL.tealDark), x, y0 + h, z);
  dome.scale.y = 0.45;
  addMesh(group, new THREE.CylinderGeometry(r * 0.7, r * 0.8, 0.12, 20), mat(PAL.tealDark), x, y0 - 0.04, z);
  // Steel bands round the tank and four stubby legs.
  for (const y of [y0 + 0.12, y0 + h - 0.12]) {
    const band = addMesh(group, new THREE.TorusGeometry(r + 0.01, 0.035, 6, 28), mat(PAL.steelDark), x, y, z);
    band.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    addMesh(group, rbox(0.1, y0, 0.1, 0.03), mat(PAL.steelDark), x + Math.cos(a) * r * 0.65, y0 / 2, z + Math.sin(a) * r * 0.65);
  }
  // Three portholes facing into the room, climbing round the tank on a slant: steel rims
  // round cyan glowing glass.
  for (const [a, y] of [[-0.62, 0.68], [0, 1.0], [0.62, 1.32]]) {
    const d = new THREE.Vector3(-Math.cos(a), 0, Math.sin(a));
    const glass = addMesh(group, new THREE.CylinderGeometry(0.15, 0.15, 0.04, 18), cyanGlow(), x + d.x * (r - 0.005), y, z + d.z * (r - 0.005), { cast: false });
    glass.quaternion.setFromUnitVectors(UP, d);
    const rim = addMesh(group, new THREE.TorusGeometry(0.16, 0.04, 6, 18), mat(PAL.steel), x + d.x * (r + 0.01), y, z + d.z * (r + 0.01));
    rim.quaternion.setFromUnitVectors(FRONT, d);
    // Four fat bolts round each rim.
    for (let k = 0; k < 4; k++) {
      const t = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const side = new THREE.Vector3(-d.z, 0, d.x);
      const p = new THREE.Vector3(x, y, z).addScaledVector(d, r + 0.03).addScaledVector(side, Math.cos(t) * 0.2).add(new THREE.Vector3(0, Math.sin(t) * 0.2, 0));
      addMesh(group, new THREE.SphereGeometry(0.025, 6, 5), mat(PAL.steelDark), p.x, p.y, p.z, { cast: false });
    }
  }
  return group;
}

// A straight pipe from a to b with round joints at both ends.
function pipe(group, a, b, r, material) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = addMesh(group, new THREE.CylinderGeometry(r, r, d.length(), 10), material, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, { cast: false });
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  for (const p of [a, b]) addMesh(group, new THREE.SphereGeometry(r * 1.35, 10, 8), material, p.x, p.y, p.z, { cast: false });
}

function buildPipes() {
  const group = new THREE.Group();
  group.name = 'machine-pipes';
  const { x, z, y0, h } = TANK;
  const top = GARAGE.h - 0.28;
  const V = (px, py, pz) => new THREE.Vector3(px, py, pz);
  const steel = mat(PAL.steel);
  const brass = mat(PAL.mustard);
  // From the dome straight up, then forward under the ceiling and down the front corner.
  pipe(group, V(x, y0 + h + 0.2, z), V(x, top, z), 0.06, steel);
  pipe(group, V(x, top, z), V(x, top, 1.6), 0.06, steel);
  pipe(group, V(x, top, 1.6), V(GARAGE.max.x - 0.1, top, 1.6), 0.06, steel);
  // A thinner brass pipe from the tank's back up the right wall and back along the ceiling.
  const wx = GARAGE.max.x - 0.12;
  pipe(group, V(x + 0.45, y0 + h - 0.3, z - 0.35), V(wx, y0 + h - 0.3, z - 0.35), 0.04, brass);
  pipe(group, V(wx, y0 + h - 0.3, z - 0.35), V(wx, top - 0.12, z - 0.35), 0.04, brass);
  pipe(group, V(wx, top - 0.12, z - 0.35), V(wx, top - 0.12, GARAGE.min.z + 0.1), 0.04, brass);
  // A pressure gauge on the tall pipe.
  const gauge = addMesh(group, new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14), mat(PAL.cream), x - 0.08, 2.15, z);
  gauge.rotation.z = Math.PI / 2;
  addMesh(group, rbox(0.01, 0.07, 0.015, 0.004), mat(PAL.ink), x - 0.11, 2.17, z + 0.01, { cast: false }).rotation.x = 0.6;
  return group;
}

// The control panel on the right wall: three big dials, a row of blinking LEDs and four
// chunky toggle switches.
function buildPanel() {
  const group = new THREE.Group();
  group.name = 'machine-panel';
  const wx = GARAGE.max.x;
  const cz = 0.55;
  const cy = 1.25;
  const face = wx - 0.14;
  addSunk(group, [0.14, 0.62, 0.84], mat(PAL.steel), [wx - 0.07, cy, cz], ['+x'], { r: 0.03 });
  for (let i = 0; i < 3; i++) {
    const z = cz - 0.26 + i * 0.26;
    const rim = addMesh(group, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), mat(PAL.steelDark), face - 0.01, cy + 0.14, z);
    rim.rotation.z = Math.PI / 2;
    const dial = addMesh(group, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), mat(PAL.cream), face - 0.02, cy + 0.14, z);
    dial.rotation.z = Math.PI / 2;
    const needle = addMesh(group, rbox(0.012, 0.1, 0.018, 0.005), mat(PAL.coral), face - 0.04, cy + 0.15, z, { cast: false });
    needle.rotation.x = -0.9 + i * 0.8;
  }
  const leds = [PAL.green, PAL.coral, PAL.mustard, PAL.cyan, PAL.green];
  leds.forEach((c, i) => {
    addMesh(group, new THREE.SphereGeometry(0.025, 8, 6), blinker(c, 0.7 + i * 0.37, i * 0.21, 0.55), face - 0.01, cy - 0.02, cz - 0.24 + i * 0.12, { cast: false });
  });
  for (let i = 0; i < 4; i++) {
    const z = cz - 0.27 + i * 0.18;
    addMesh(group, rbox(0.03, 0.1, 0.08, 0.01), mat(PAL.steelDark), face - 0.01, cy - 0.17, z);
    const lever = addMesh(group, rbox(0.1, 0.03, 0.03, 0.012), mat(i % 2 ? PAL.coral : PAL.mustard), face - 0.05, cy - 0.17 + (i % 2 ? 0.02 : -0.02), z);
    lever.rotation.z = i % 2 ? -0.5 : 0.5;
  }
  return group;
}

// Three cables from the tank's foot across the floor to the generator.
function buildCables() {
  const group = new THREE.Group();
  group.name = 'cable-bundle';
  [[PAL.ink, 0], [PAL.coral, 0.07], [PAL.tealDark, -0.07]].forEach(([c, o]) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(TANK.x - 0.35 + o, 0.04, TANK.z + 0.5),
      new THREE.Vector3(1.75 + o, 0.035, 0.55),
      new THREE.Vector3(1.95 - o, 0.035, 1.35),
      new THREE.Vector3(2.0 + o, 0.035, 1.9),
    ]);
    addMesh(group, new THREE.TubeGeometry(curve, 28, 0.035, 6), mat(c), 0, 0, 0, { cast: false });
  });
  return group;
}

// The small generator in the front-right corner: a mustard body in a steel frame, a round
// fan grille, an exhaust stub and two little wheels.
function buildGenerator() {
  const group = new THREE.Group();
  group.name = 'generator';
  addMesh(group, rbox(0.5, 0.42, 0.7, 0.08), mat(PAL.mustard), 0, 0.33, 0);
  const frame = mat(PAL.steelDark);
  for (const sx of [-1, 1]) {
    addMesh(group, rbox(0.04, 0.04, 0.78, 0.015), frame, sx * 0.27, 0.56, 0);
    addMesh(group, rbox(0.04, 0.04, 0.78, 0.015), frame, sx * 0.27, 0.1, 0);
    for (const sz of [-1, 1]) addMesh(group, rbox(0.04, 0.5, 0.04, 0.015), frame, sx * 0.27, 0.33, sz * 0.37);
  }
  const grille = addMesh(group, new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), mat(PAL.ink), -0.26, 0.33, 0.05);
  grille.rotation.z = Math.PI / 2;
  const ring = addMesh(group, new THREE.TorusGeometry(0.14, 0.025, 6, 16), mat(PAL.steel), -0.27, 0.33, 0.05);
  ring.rotation.y = Math.PI / 2;
  addMesh(group, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), frame, 0.1, 0.6, -0.22);
  addMesh(group, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), mat(PAL.coral), -0.05, 0.56, 0.2);
  for (const sz of [-0.3, 0.3]) {
    const w = addMesh(group, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), mat(PAL.ink), -0.3, 0.07, sz);
    w.rotation.z = Math.PI / 2;
  }
  group.position.set(2.4, 0, 2.3);
  return group;
}

// A rubber mat in front of the portholes, with raised ridges.
function buildMat() {
  const group = new THREE.Group();
  group.name = 'rubber-mat';
  addMesh(group, rbox(0.7, 0.02, 1.3, 0.008), mat(PAL.ink), 1.28, 0.01, TANK.z, { cast: false });
  for (let i = 0; i < 5; i++) addMesh(group, rbox(0.58, 0.01, 0.04, 0.004), mat(PAL.steelDark), 1.28, 0.022, TANK.z - 0.5 + i * 0.25, { cast: false });
  return group;
}

export function buildMachine(scene) {
  const tank = buildTank();
  const panel = buildPanel();
  const generator = buildGenerator();
  scene.add(tank, buildPipes(), panel, buildCables(), generator, buildMat());
  return [footprint(tank), footprint(panel), footprint(generator)];
}
