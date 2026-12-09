// The left side of the garage: a small round two-seat microcar of our own shape (coral body,
// cream roof, big round headlights, chunky tyres, a roof rack with a crate and a coiled
// rope) parked in the painted bay with its nose to the door, plus a stack of spare tyres and
// a broom. `buildCar(scene)` returns the colliders.
import * as THREE from 'three';
import { GARAGE, rbox, addMesh, addSunk, footprint } from './garage.js';
import { PAL, mat, mapMat } from './palette.js';
import { woodTexture } from './pixels.js';

const CAR = { x: -1.77, z: 0.55 };
const LEN = 2.5;
const WID = 1.36;

// A fat tyre with a steel hub and a cream hub cap, its axle along x.
function wheel(group, x, z) {
  const r = 0.27;
  const tyre = addMesh(group, new THREE.CylinderGeometry(r, r, 0.24, 18), mat(PAL.ink), x, r, z);
  tyre.rotation.z = Math.PI / 2;
  const side = Math.sign(x);
  const hub = addMesh(group, new THREE.CylinderGeometry(0.15, 0.15, 0.04, 14), mat(PAL.steel), x + side * 0.12, r, z);
  hub.rotation.z = Math.PI / 2;
  const cap = addMesh(group, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), mat(PAL.cream), x + side * 0.14, r, z);
  cap.rotation.z = Math.PI / 2;
}

function buildMicrocar() {
  const car = new THREE.Group();
  car.name = 'microcar';
  const body = mat(PAL.coral);
  const dark = mat(PAL.ink);
  const glass = mat(PAL.nightDeep);
  // The chunky lower body and a softer, narrower bonnet hump at the front.
  addMesh(car, rbox(WID, 0.62, LEN, 0.24), body, 0, 0.6, 0);
  addMesh(car, rbox(WID - 0.2, 0.3, 0.9, 0.14), body, 0, 0.86, 0.68);
  // The cabin: glass all round under a fat cream roof, with coral pillars at the corners.
  addMesh(car, rbox(WID - 0.18, 0.46, 1.3, 0.16), glass, 0, 1.12, -0.2);
  for (const sx of [-1, 1]) {
    for (const z of [-0.8, 0.4]) addMesh(car, rbox(0.08, 0.46, 0.1, 0.03), body, sx * (WID / 2 - 0.12), 1.12, z);
    // A dark door line under each side window.
    addMesh(car, rbox(0.02, 0.4, 0.04, 0.01), dark, sx * (WID / 2 + 0.002), 0.62, 0.15);
    // A round door handle.
    addMesh(car, rbox(0.04, 0.05, 0.12, 0.02), mat(PAL.cream), sx * (WID / 2 + 0.01), 0.75, -0.1);
  }
  addMesh(car, rbox(WID - 0.1, 0.14, 1.42, 0.07), mat(PAL.cream), 0, 1.4, -0.2);
  // The nose: big round headlights in steel rims, a little grille and a steel bumper.
  for (const sx of [-1, 1]) {
    const rim = addMesh(car, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), mat(PAL.steel), sx * 0.38, 0.7, LEN / 2 - 0.02);
    rim.rotation.x = Math.PI / 2;
    const lamp = addMesh(car, new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), mat(PAL.cream), sx * 0.38, 0.7, LEN / 2 + 0.01);
    lamp.rotation.x = Math.PI / 2;
    // Mustard tail lights at the back.
    addMesh(car, rbox(0.18, 0.12, 0.05, 0.02), mat(PAL.mustard), sx * 0.45, 0.72, -LEN / 2);
  }
  addMesh(car, rbox(0.34, 0.12, 0.04, 0.03), dark, 0, 0.56, LEN / 2 - 0.005);
  for (const z of [LEN / 2 + 0.02, -LEN / 2 - 0.02]) addMesh(car, rbox(WID - 0.1, 0.1, 0.08, 0.04), mat(PAL.steelDark), 0, 0.38, z);
  // Chunky tyres poking out of the round body.
  for (const sx of [-1, 1]) for (const z of [-0.78, 0.8]) wheel(car, sx * (WID / 2 - 0.08), z);
  // The roof rack: two steel rails on short feet, a wooden crate and a coil of rope.
  const rail = mat(PAL.steelDark);
  for (const sx of [-1, 1]) {
    addMesh(car, rbox(0.04, 0.04, 1.2, 0.015), rail, sx * 0.48, 1.55, -0.2);
    for (const z of [-0.7, 0.3]) addMesh(car, rbox(0.04, 0.09, 0.04, 0.01), rail, sx * 0.48, 1.5, z);
  }
  for (const z of [-0.65, 0.25]) addMesh(car, rbox(1.0, 0.035, 0.04, 0.012), rail, 0, 1.57, z);
  addMesh(car, rbox(0.5, 0.26, 0.42, 0.03), mapMat(woodTexture(), 'wood'), -0.17, 1.72, -0.45);
  const rope = mat(PAL.mustard);
  for (let i = 0; i < 2; i++) {
    const coil = addMesh(car, new THREE.TorusGeometry(0.15, 0.04, 6, 14), rope, 0.25, 1.63 + i * 0.07, 0.05);
    coil.rotation.x = Math.PI / 2;
  }
  car.position.set(CAR.x, 0, CAR.z);
  return car;
}

// Three spare tyres stacked flat in the back-left corner, behind the car.
function buildTyres() {
  const group = new THREE.Group();
  group.name = 'tyre-stack';
  for (let i = 0; i < 3; i++) {
    const t = addMesh(group, new THREE.TorusGeometry(0.24, 0.1, 8, 16), mat(PAL.ink), (i % 2) * 0.03, 0.1 + i * 0.19, 0);
    t.rotation.x = Math.PI / 2;
  }
  // A steel rim lying on top.
  const rim = addMesh(group, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), mat(PAL.steel), 0.02, 0.6, 0);
  rim.name = 'tyre-rim';
  group.position.set(GARAGE.min.x + 0.42, 0, -1.65);
  return group;
}

// A broom leaning on the left wall near the door: wooden stick, mustard bristles.
function buildBroom() {
  const group = new THREE.Group();
  group.name = 'broom';
  addMesh(group, rbox(0.035, 1.3, 0.035, 0.012), mat(PAL.wood), 0, 0.75, 0);
  addSunk(group, [0.08, 0.1, 0.3], mat(PAL.woodDark), [0, 0.07, 0], [], { r: 0.02 });
  addMesh(group, rbox(0.1, 0.12, 0.28, 0.02), mat(PAL.mustard), 0, 0.06, 0, { cast: false });
  // Tilted so its top rests against the wall.
  group.rotation.z = 0.22;
  group.position.set(GARAGE.min.x + 0.4, 0.02, 2.7);
  return group;
}

export function buildCar(scene) {
  const car = buildMicrocar();
  const tyres = buildTyres();
  const broom = buildBroom();
  scene.add(car, tyres, broom);
  return [footprint(car), footprint(tyres)];
}
