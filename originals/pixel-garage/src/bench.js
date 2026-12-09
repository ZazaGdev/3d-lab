// The back wall: a long workbench built from scrap (planks on mismatched legs, a drawer unit
// at the right end) with a vice, a soldering stand, a rack of glowing green beakers, two
// chunky monitors with green bars and a blinking cursor, a desk lamp and coils of wire;
// pegboard above it with tool silhouettes, a shelf of jars with coloured labels, and a
// wheeled stool in front. `buildBench(scene)` returns the colliders.
import * as THREE from 'three';
import { GARAGE, rbox, mbox, addMesh, addSunk, footprint } from './garage.js';
import { PAL, mat, mapMat, flatMap, flat } from './palette.js';
import { pegboardTexture, screenTextures, woodTexture } from './pixels.js';
import { GREEN_GLOW, greenGlow, blinker } from './lighting.js';

const WALL = GARAGE.min.z;
const X0 = -1.75;
const X1 = 1.15;
const DEPTH = 0.7;
const TOP = 0.9;
const CZ = WALL + DEPTH / 2;

function buildTable() {
  const group = new THREE.Group();
  group.name = 'workbench';
  const wood = mapMat(woodTexture(), 'wood');
  // Three planks side by side, each a little different in height and colour.
  const pw = DEPTH / 3;
  [[0, wood], [1, mat(PAL.woodLight)], [2, wood]].forEach(([i, m], k) => {
    addMesh(group, mbox(X1 - X0 + (k === 1 ? 0.06 : 0), 0.06 - k * 0.006, pw - 0.01), m, (X0 + X1) / 2, TOP - 0.03, WALL + pw * (i + 0.5));
  });
  // Mismatched legs: a fat painted post, a steel pipe and a stack of two crates' worth of
  // plank, plus a back rail.
  addMesh(group, rbox(0.12, TOP - 0.06, 0.12, 0.03), mat(PAL.teal), X0 + 0.12, (TOP - 0.06) / 2, WALL + DEPTH - 0.12);
  addMesh(group, rbox(0.12, TOP - 0.06, 0.12, 0.03), mat(PAL.woodDark), X0 + 0.12, (TOP - 0.06) / 2, WALL + 0.12);
  const pipe = mat(PAL.steelDark);
  for (const z of [WALL + 0.12, WALL + DEPTH - 0.12]) addMesh(group, new THREE.CylinderGeometry(0.04, 0.05, TOP - 0.06, 10), pipe, -0.25, (TOP - 0.06) / 2, z);
  addMesh(group, rbox(X1 - X0 - 0.3, 0.08, 0.05, 0.02), mat(PAL.wood), (X0 + X1) / 2, 0.25, WALL + 0.08);
  // The drawer unit at the right end: three drawers with big round knobs.
  const dx = X1 - 0.24;
  addMesh(group, rbox(0.46, TOP - 0.06, DEPTH - 0.04, 0.03), mat(PAL.mustard), dx, (TOP - 0.06) / 2, CZ);
  for (let i = 0; i < 3; i++) {
    const y = 0.16 + i * 0.25;
    addSunk(group, [0.38, 0.2, 0.03], mat(PAL.cream), [dx, y, WALL + DEPTH - 0.02 + 0.015], ['-z'], { r: 0.02 });
    const knob = addMesh(group, new THREE.SphereGeometry(0.035, 10, 8), mat(PAL.coral), dx, y, WALL + DEPTH + 0.02);
    knob.name = 'drawer-knob';
  }
  return group;
}

// Everything standing on the bench top.
function buildTools() {
  const group = new THREE.Group();
  group.name = 'bench-top';
  const steel = mat(PAL.steel);
  const steelDark = mat(PAL.steelDark);
  // Vice at the left end, clamped over the front edge.
  const vx = X0 + 0.3;
  const vz = WALL + DEPTH - 0.14;
  addMesh(group, rbox(0.2, 0.06, 0.24, 0.02), steelDark, vx, TOP + 0.03, vz);
  addMesh(group, rbox(0.18, 0.14, 0.07, 0.02), mat(PAL.teal), vx, TOP + 0.13, vz - 0.06);
  addMesh(group, rbox(0.18, 0.14, 0.07, 0.02), mat(PAL.teal), vx, TOP + 0.13, vz + 0.06);
  const screw = addMesh(group, new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), steel, vx, TOP + 0.1, vz + 0.2);
  screw.rotation.x = Math.PI / 2;
  addMesh(group, rbox(0.2, 0.035, 0.035, 0.015), steel, vx, TOP + 0.1, vz + 0.33);
  // Soldering stand: a round base, a coiled holder and the iron with a coral grip.
  const sx = X0 + 0.75;
  const sz = CZ + 0.05;
  addMesh(group, new THREE.CylinderGeometry(0.1, 0.11, 0.04, 14), steelDark, sx, TOP + 0.02, sz);
  for (let i = 0; i < 3; i++) {
    const ring = addMesh(group, new THREE.TorusGeometry(0.035, 0.012, 6, 10), mat(PAL.mustard), sx, TOP + 0.12 + i * 0.045, sz);
    ring.rotation.x = Math.PI / 2;
  }
  const iron = new THREE.Group();
  addMesh(iron, new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), mat(PAL.coral), 0, 0.07, 0);
  addMesh(iron, new THREE.CylinderGeometry(0.008, 0.012, 0.14, 6), steel, 0, -0.07, 0);
  iron.position.set(sx, TOP + 0.18, sz);
  iron.rotation.z = 0.5;
  group.add(iron);
  // Coils of wire beside it.
  for (const [x, z, c] of [[X0 + 1.05, CZ + 0.18, PAL.coral], [X0 + 1.12, CZ - 0.12, PAL.teal]]) {
    for (let i = 0; i < 2; i++) {
      const coil = addMesh(group, new THREE.TorusGeometry(0.08, 0.025, 6, 14), mat(c), x, TOP + 0.025 + i * 0.04, z);
      coil.rotation.x = Math.PI / 2;
    }
  }
  // The beaker rack: a wooden step with five glowing beakers and a round flask.
  const bx = GREEN_GLOW.x;
  const bz = WALL + 0.25;
  addMesh(group, rbox(0.7, 0.06, 0.26, 0.02), mat(PAL.woodDark), bx, TOP + 0.03, bz);
  addMesh(group, rbox(0.7, 0.14, 0.04, 0.015), mat(PAL.woodDark), bx, TOP + 0.13, bz - 0.12);
  const beaker = greenGlow();
  [0.18, 0.24, 0.16, 0.22, 0.2].forEach((h, i) => {
    const x = bx - 0.28 + i * 0.14;
    addMesh(group, new THREE.CylinderGeometry(0.05, 0.05, h, 12), beaker, x, TOP + 0.06 + h / 2, bz);
    addMesh(group, new THREE.CylinderGeometry(0.056, 0.056, 0.03, 12), mat(PAL.cream), x, TOP + 0.06 + h - 0.015, bz);
  });
  addMesh(group, new THREE.SphereGeometry(0.1, 14, 10), beaker, bx + 0.12, TOP + 0.1, bz + 0.25);
  addMesh(group, new THREE.CylinderGeometry(0.03, 0.035, 0.12, 10), mat(PAL.cream), bx + 0.12, TOP + 0.24, bz + 0.25);
  // The desk lamp: a weighted base, two arms and a mustard shade with its bulb.
  const lx = -0.75;
  const lz = WALL + 0.2;
  addMesh(group, new THREE.CylinderGeometry(0.09, 0.1, 0.05, 12), steelDark, lx, TOP + 0.025, lz);
  const arm1 = addMesh(group, rbox(0.035, 0.4, 0.035, 0.012), steel, lx, TOP + 0.24, lz + 0.06);
  arm1.rotation.x = 0.35;
  const arm2 = addMesh(group, rbox(0.035, 0.32, 0.035, 0.012), steel, lx, TOP + 0.48, lz + 0.22);
  arm2.rotation.x = -0.9;
  addMesh(group, new THREE.CylinderGeometry(0.05, 0.12, 0.14, 12), mat(PAL.mustard), lx, TOP + 0.5, lz + 0.38);
  addMesh(group, new THREE.SphereGeometry(0.05, 10, 8), flat(PAL.bulb), lx, TOP + 0.42, lz + 0.38, { cast: false, receive: false });
  // Two chunky monitors, each with green bars and a blinking cursor block.
  const screens = screenTextures();
  [[0.43, -0.12, 0.46, 0.38], [0.93, -0.32, 0.4, 0.34]].forEach(([x, turn, w, h], i) => {
    const mon = new THREE.Group();
    mon.name = `monitor-${i}`;
    addMesh(mon, rbox(w, h, 0.36, 0.06), mat(i ? PAL.cream : PAL.steel), 0, h / 2 + 0.06, 0);
    addMesh(mon, rbox(0.2, 0.06, 0.2, 0.02), steelDark, 0, 0.03, 0);
    const screen = addMesh(mon, new THREE.PlaneGeometry(w - 0.1, h - 0.1), flatMap(screens[i], `screen-${i}`), 0, h / 2 + 0.06, 0.182, { cast: false, receive: false });
    screen.name = 'screen';
    addMesh(mon, rbox(0.05, 0.03, 0.01, 0.004), blinker(PAL.green, 1.1, i * 0.4), -0.04 + i * 0.05, h / 2 - 0.04, 0.188, { cast: false });
    mon.position.set(x, TOP, WALL + 0.32);
    mon.rotation.y = turn;
    group.add(mon);
  });
  return group;
}

// The pegboard above the bench and the shelf of jars over it.
function buildWallParts() {
  const group = new THREE.Group();
  group.name = 'pegboard';
  const cx = -0.35;
  const w = 2.4;
  const y0 = 1.17;
  const h = 0.9;
  addSunk(group, [w + 0.08, h + 0.08, 0.03], mat(PAL.woodDark), [cx, y0 + h / 2, WALL + 0.015], ['-z'], { r: 0.01, cast: false });
  addMesh(group, new THREE.PlaneGeometry(w, h), mapMat(pegboardTexture(), 'pegboard'), cx, y0 + h / 2, WALL + 0.032, { cast: false });
  // The jar shelf: a plank on two brackets.
  const shelfY = 2.25;
  const sx = -0.6;
  addMesh(group, mbox(1.5, 0.04, 0.22), mapMat(woodTexture(), 'wood'), sx, shelfY, WALL + 0.11);
  for (const dx of [-0.6, 0.6]) addSunk(group, [0.04, 0.14, 0.16], mat(PAL.steelDark), [sx + dx, shelfY - 0.09, WALL + 0.08], ['-z'], { r: 0.01 });
  const bodies = [PAL.cyanDark, PAL.greenDark, PAL.mustard, PAL.coral, PAL.teal, PAL.tealDark, PAL.cream];
  const lids = [PAL.coral, PAL.steel, PAL.teal, PAL.mustard];
  const labels = [PAL.coral, PAL.teal, PAL.mustard, PAL.cyanDark];
  bodies.forEach((c, i) => {
    const x = sx - 0.6 + i * 0.2;
    const r = 0.055 + (i % 3) * 0.01;
    const jh = 0.14 + (i % 2) * 0.04;
    addMesh(group, new THREE.CylinderGeometry(r, r, jh, 12), mat(c), x, shelfY + 0.02 + jh / 2, WALL + 0.12);
    addMesh(group, new THREE.CylinderGeometry(r + 0.006, r + 0.006, 0.035, 12), mat(lids[i % lids.length]), x, shelfY + 0.02 + jh + 0.017, WALL + 0.12);
    // A cream label with a colour block on it, a big flat shape (never writing).
    addMesh(group, new THREE.CylinderGeometry(r + 0.003, r + 0.003, 0.06, 12), mat(PAL.cream), x, shelfY + 0.02 + jh * 0.45, WALL + 0.12, { cast: false });
    addMesh(group, rbox(0.04, 0.03, 0.01, 0.004), mat(labels[i % labels.length]), x, shelfY + 0.02 + jh * 0.45, WALL + 0.12 + r + 0.005, { cast: false });
  });
  return group;
}

// The wheeled stool in front of the bench: five spokes on casters, a steel post and a fat
// coral seat.
function buildStool() {
  const group = new THREE.Group();
  group.name = 'stool';
  const dark = mat(PAL.ink);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = addMesh(group, rbox(0.04, 0.035, 0.24, 0.012), mat(PAL.steelDark), Math.sin(a) * 0.12, 0.08, Math.cos(a) * 0.12);
    spoke.rotation.y = a;
    addMesh(group, new THREE.SphereGeometry(0.035, 8, 6), dark, Math.sin(a) * 0.23, 0.035, Math.cos(a) * 0.23);
  }
  addMesh(group, new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), mat(PAL.steel), 0, 0.3, 0);
  addMesh(group, new THREE.CylinderGeometry(0.22, 0.2, 0.09, 16), mat(PAL.coral), 0, 0.55, 0);
  group.position.set(-0.05, 0, -2.15);
  return group;
}

export function buildBench(scene) {
  const table = buildTable();
  const stool = buildStool();
  scene.add(table, buildTools(), buildWallParts(), stool);
  return [footprint(table), footprint(stool)];
}
