// The garage's clutter: cardboard boxes stacked in the back-left corner, a mini fridge with
// plain coloured magnets, a standing fan whose blades turn, a paint can, a toolbox, an
// extension reel, a small whiteboard with scribbled diagrams (shapes only) and a pinned
// blueprint (abstract pale lines on blue). `buildClutter(scene)` returns the colliders.
import * as THREE from 'three';
import { GARAGE, rbox, addMesh, addSunk, footprint } from './garage.js';
import { PAL, mat, mapMat } from './palette.js';
import { blueprintTexture, cardboardTexture, whiteboardTexture } from './pixels.js';
import { spin } from './lighting.js';

function buildBoxes() {
  const group = new THREE.Group();
  group.name = 'box-stack';
  const box = mapMat(cardboardTexture(), 'cardboard');
  for (const [x, y, z, w, h, d, turn] of [
    [0, 0, 0, 0.6, 0.45, 0.55, 0],
    [0.02, 0.45, 0.02, 0.5, 0.38, 0.48, 0.12],
    [0, 0.83, -0.02, 0.38, 0.28, 0.36, -0.1],
    [0.62, 0, 0.05, 0.5, 0.36, 0.45, 0.2],
    [0, 0, 0.62, 0.45, 0.32, 0.5, -0.15],
  ]) {
    const m = addMesh(group, rbox(w, h, d, 0.02), box, x, y + h / 2, z);
    m.rotation.y = turn;
  }
  group.position.set(GARAGE.min.x + 0.42, 0, GARAGE.min.z + 0.4);
  return group;
}

// The mini fridge in the back-right corner, door facing the room, with round and square
// magnets in plain colours.
function buildFridge() {
  const group = new THREE.Group();
  group.name = 'mini-fridge';
  addMesh(group, rbox(0.6, 0.95, 0.6, 0.07), mat(PAL.cream), 0, 0.5, 0);
  addMesh(group, rbox(0.62, 0.05, 0.62, 0.02), mat(PAL.steelDark), 0, 0.025, 0);
  // The door seam and a fat steel handle.
  addMesh(group, rbox(0.56, 0.015, 0.01, 0.005), mat(PAL.ink), 0, 0.72, 0.301, { cast: false });
  addSunk(group, [0.05, 0.28, 0.05], mat(PAL.steel), [0.22, 0.45, 0.325], ['-z'], { r: 0.02 });
  const shapes = [[-0.18, 0.55, PAL.coral, 'round'], [-0.05, 0.42, PAL.teal, 'square'], [-0.15, 0.3, PAL.mustard, 'round'], [0.05, 0.58, PAL.greenDark, 'square'], [0.15, 0.85, PAL.coral, 'square']];
  for (const [x, y, c, kind] of shapes) {
    if (kind === 'round') {
      const m = addMesh(group, new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), mat(c), x, y, 0.31, { cast: false });
      m.rotation.x = Math.PI / 2;
    } else addMesh(group, rbox(0.07, 0.07, 0.02, 0.008), mat(c), x, y, 0.31, { cast: false });
  }
  // On top: a small steel tin and a mug.
  addMesh(group, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), mat(PAL.steel), -0.15, 1.04, -0.05);
  addMesh(group, new THREE.CylinderGeometry(0.05, 0.045, 0.1, 10), mat(PAL.teal), 0.12, 1.03, 0.08);
  group.position.set(2.6, 0, GARAGE.min.z + 0.36);
  return group;
}

// A standing fan beside the fridge: round base, steel post, and a head with three mustard
// blades in a steel ring. The blades turn slowly (rotation only).
function buildFan() {
  const group = new THREE.Group();
  group.name = 'standing-fan';
  addMesh(group, new THREE.CylinderGeometry(0.16, 0.18, 0.05, 14), mat(PAL.steelDark), 0, 0.025, 0);
  addMesh(group, new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), mat(PAL.steel), 0, 0.55, 0);
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0);
  head.rotation.y = -0.45;
  addMesh(head, rbox(0.14, 0.14, 0.16, 0.06), mat(PAL.teal), 0, 0, -0.08);
  const ring = addMesh(head, new THREE.TorusGeometry(0.24, 0.02, 6, 20), mat(PAL.steel), 0, 0, 0.04, { cast: false });
  ring.name = 'fan-ring';
  // A back guard ring and a cross brace, so it reads as a fan cage.
  addMesh(head, new THREE.TorusGeometry(0.24, 0.015, 6, 20), mat(PAL.steel), 0, 0, -0.01, { cast: false });
  addMesh(head, rbox(0.48, 0.02, 0.02, 0.008), mat(PAL.steel), 0, 0, 0.045, { cast: false });
  const blades = new THREE.Group();
  blades.position.z = 0.03;
  for (let i = 0; i < 3; i++) {
    const b = addMesh(blades, rbox(0.15, 0.19, 0.015, 0.05), mat(PAL.mustard), 0, 0.11, 0, { cast: false });
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / 3) * Math.PI * 2;
    pivot.add(b);
    blades.add(pivot);
  }
  addMesh(blades, new THREE.SphereGeometry(0.04, 8, 6), mat(PAL.coral), 0, 0, 0.01, { cast: false });
  head.add(blades);
  spin(blades, 3.5);
  group.add(head);
  group.position.set(1.75, 0, GARAGE.min.z + 0.5);
  return group;
}

// Small things along the front-right wall: a paint can, a toolbox and an extension reel.
function buildFloorBits() {
  const group = new THREE.Group();
  group.name = 'floor-bits';
  // Paint can with a lid, a wire handle and a coral drip down its side.
  const can = new THREE.Group();
  addMesh(can, new THREE.CylinderGeometry(0.13, 0.13, 0.26, 14), mat(PAL.teal), 0, 0.13, 0);
  addMesh(can, new THREE.CylinderGeometry(0.135, 0.135, 0.03, 14), mat(PAL.steel), 0, 0.27, 0);
  addMesh(can, rbox(0.04, 0.12, 0.02, 0.01), mat(PAL.coral), 0, 0.2, 0.13, { cast: false });
  const handle = addMesh(can, new THREE.TorusGeometry(0.12, 0.01, 4, 12, Math.PI), mat(PAL.steelDark), 0, 0.28, 0, { cast: false });
  handle.rotation.y = 0.6;
  can.position.set(1.7, 0, GARAGE.max.z - 0.3);
  // Toolbox: a coral box, a mustard latch and a steel carry handle.
  const box = new THREE.Group();
  box.name = 'toolbox';
  addMesh(box, rbox(0.5, 0.24, 0.26, 0.04), mat(PAL.coral), 0, 0.12, 0);
  addMesh(box, rbox(0.52, 0.03, 0.28, 0.01), mat(PAL.ink), 0, 0.17, 0, { cast: false });
  addMesh(box, rbox(0.08, 0.06, 0.02, 0.01), mat(PAL.mustard), 0, 0.17, -0.14, { cast: false });
  addMesh(box, rbox(0.3, 0.04, 0.04, 0.015), mat(PAL.steelDark), 0, 0.3, 0);
  for (const dx of [-0.13, 0.13]) addMesh(box, rbox(0.03, 0.06, 0.03, 0.01), mat(PAL.steelDark), dx, 0.27, 0);
  box.position.set(2.62, 0, 1.25);
  box.rotation.y = Math.PI / 2 + 0.1;
  // Extension reel: two mustard discs, a drum of dark cable and a steel stand.
  const reel = new THREE.Group();
  for (const dz of [-0.09, 0.09]) {
    const disc = addMesh(reel, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16), mat(PAL.mustard), 0, 0.23, dz);
    disc.rotation.x = Math.PI / 2;
  }
  const drum = addMesh(reel, new THREE.CylinderGeometry(0.15, 0.15, 0.16, 14), mat(PAL.ink), 0, 0.23, 0);
  drum.rotation.x = Math.PI / 2;
  addMesh(reel, rbox(0.3, 0.03, 0.26, 0.01), mat(PAL.steelDark), 0, 0.015, 0);
  reel.position.set(1.15, 0, GARAGE.max.z - 0.35);
  reel.rotation.y = 0.4;
  group.add(can, box, reel);
  return { group, toolbox: box };
}

// The whiteboard on the right wall between the machine and the fridge, and the blueprint
// pinned to the back wall above the boxes.
function buildBoards() {
  const group = new THREE.Group();
  group.name = 'wall-boards';
  const wx = GARAGE.max.x;
  addSunk(group, [0.03, 0.72, 0.96], mat(PAL.steel), [wx - 0.015, 1.55, -1.95], ['+x'], { r: 0.012, cast: false });
  const board = addMesh(group, new THREE.PlaneGeometry(0.88, 0.64), mapMat(whiteboardTexture(), 'whiteboard'), wx - 0.032, 1.55, -1.95, { cast: false });
  board.rotation.y = -Math.PI / 2;
  // A marker tray along the bottom with a teal marker.
  addSunk(group, [0.06, 0.03, 0.7], mat(PAL.steelDark), [wx - 0.03, 1.2, -1.95], ['+x'], { r: 0.01 });
  addMesh(group, rbox(0.03, 0.03, 0.13, 0.012), mat(PAL.teal), wx - 0.06, 1.23, -1.85, { cast: false });
  // The blueprint, pinned at its top corners with coral pins.
  const wz = GARAGE.min.z;
  const print = addMesh(group, new THREE.PlaneGeometry(0.6, 0.8), mapMat(blueprintTexture(), 'blueprint'), -2.35, 1.75, wz + 0.006, { cast: false });
  print.name = 'blueprint';
  for (const dx of [-0.26, 0.26]) {
    addMesh(group, new THREE.SphereGeometry(0.022, 8, 6), mat(PAL.coral), -2.35 + dx, 2.11, wz + 0.02, { cast: false });
  }
  return group;
}

export function buildClutter(scene) {
  const boxes = buildBoxes();
  const fridge = buildFridge();
  const fan = buildFan();
  const bits = buildFloorBits();
  scene.add(boxes, fridge, fan, bits.group, buildBoards());
  return [footprint(boxes), footprint(fridge), footprint(fan), footprint(bits.toolbox)];
}
