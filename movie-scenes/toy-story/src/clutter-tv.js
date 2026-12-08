// The TV corner against the left wall: a low wooden stand with a middle shelf, a boxy old
// CRT television with a rabbit-ears antenna, a games console of our own design on the shelf
// and its controller on the floor at the end of its cable.
import * as THREE from 'three';
import { Kit, footprint } from './clutter-kit.js';
import { wood, plastic, metal, WOOD_MID } from './materials.js';

// The stand in world space: x -2.18 (against the wall) to -1.76, z 1.0 to 1.9, 0.45 high.
const STAND = { x0: -2.18, x1: -1.76, z0: 1.0, z1: 1.9, h: 0.45 };
const SHELF = 0.235; // top of the middle shelf

function stand(scene) {
  const g = new THREE.Group();
  g.position.set((STAND.x0 + STAND.x1) / 2, 0, (STAND.z0 + STAND.z1) / 2);
  scene.add(g);
  const D = STAND.x1 - STAND.x0;
  const W = STAND.z1 - STAND.z0;
  const t = 0.025;
  const kit = new Kit();
  const board = wood(WOOD_MID);
  kit.box(D, t, W, board, [0, STAND.h - t / 2, 0], [0, 0, 0], 0.005);
  for (const s of [-1, 1]) kit.box(D - 0.01, STAND.h - t, t, board, [-0.005, (STAND.h - t) / 2, s * (W / 2 - t / 2)], [0, 0, 0], 0.004);
  kit.box(D - 0.02, t, W - 2 * t, board, [-0.01, 0.045 + t / 2, 0], [0, 0, 0], 0.003);
  kit.box(D - 0.03, 0.02, W - 2 * t, board, [-0.015, SHELF - 0.01, 0], [0, 0, 0], 0.003);
  // Recessed plinth and a thin back panel.
  kit.box(0.018, 0.045, W - 2 * t, board, [D / 2 - 0.04, 0.0225, 0], [0, 0, 0], 0.003);
  kit.box(0.006, STAND.h - t, W - 2 * t, board, [-D / 2 + 0.003, (STAND.h - t) / 2, 0], [0, 0, 0], 0.002);
  kit.build(g);
  return g;
}

// A sheet bulged towards +x like the face of a picture tube.
function screenGeometry(w, h, bulge) {
  const geo = new THREE.PlaneGeometry(w, h, 20, 16);
  geo.rotateY(Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getZ(i) / (w / 2);
    const v = pos.getY(i) / (h / 2);
    pos.setX(i, bulge * (1 - 0.5 * u * u - 0.5 * v * v));
  }
  geo.computeVertexNormals();
  return geo;
}

// Boxy CRT: a bevelled front cabinet with the screen and controls, and the tube's housing
// tapering towards the wall. Built facing +x with its base at y = 0 and its front at x = 0.
function television() {
  const g = new THREE.Group();
  const kit = new Kit();
  const shell = plastic('#3a3835', { roughness: 0.5 });
  const dark = plastic('#1c1b1a', { roughness: 0.4 });
  const H = 0.42;
  const W = 0.5;
  kit.box(0.2, H, W, shell, [-0.1, H / 2, 0], [0, 0, 0], 0.02);
  // Tube housing: a box whose back face shrinks towards the wall.
  const back = new THREE.BoxGeometry(0.18, H - 0.03, W - 0.03);
  const pos = back.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) < 0) {
      pos.setY(i, pos.getY(i) * 0.6);
      pos.setZ(i, pos.getZ(i) * 0.58);
    }
  }
  back.computeVertexNormals();
  kit.add(back, shell, [-0.29, H / 2 + 0.01, 0]);
  // Screen surround: a raised dark rim round the glass.
  const sw = 0.37;
  const sh = 0.28;
  const sy = 0.25;
  const r = 0.018;
  kit.box(0.008, r, sw + 2 * r, dark, [0.003, sy + sh / 2 + r / 2, 0], [0, 0, 0], 0.003);
  kit.box(0.008, r, sw + 2 * r, dark, [0.003, sy - sh / 2 - r / 2, 0], [0, 0, 0], 0.003);
  for (const s of [-1, 1]) kit.box(0.008, sh, r, dark, [0.003, sy, s * (sw / 2 + r / 2)], [0, 0, 0], 0.003);
  // Controls below the screen: two knobs, a power button, a standby lamp and speaker slots.
  for (const z of [0.17, 0.205]) kit.add(new THREE.CylinderGeometry(0.011, 0.012, 0.012, 20), dark, [0.006, 0.055, z], [0, 0, Math.PI / 2]);
  kit.box(0.01, 0.018, 0.032, plastic('#8a8780', { roughness: 0.45 }), [0.004, 0.055, 0.12], [0, 0, 0], 0.003);
  for (let i = 0; i < 7; i++) kit.add(new THREE.BoxGeometry(0.003, 0.05, 0.006), dark, [0.0005, 0.06, -0.2 + i * 0.014]);
  kit.build(g);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.003, 10, 8), plastic('#ff3b2f', { roughness: 0.3, emissive: '#ff2a1a', emissiveIntensity: 0.8 }));
  lamp.position.set(0.001, 0.055, 0.095);
  g.add(lamp);
  // Dark glass with a faint reflection of the room.
  const screen = new THREE.Mesh(screenGeometry(sw + 0.006, sh + 0.006, 0.012), plastic('#141916', { roughness: 0.1 }));
  screen.position.set(-0.002, sy, 0);
  screen.castShadow = true;
  screen.receiveShadow = true;
  g.add(screen);

  // Rabbit-ears antenna on the cabinet's top: a weighted base and two telescopic rods in a V.
  const ant = new Kit();
  const chrome = metal('#c9ccd1', { roughness: 0.3 });
  const base = new THREE.Vector3(-0.13, H, 0);
  ant.add(new THREE.SphereGeometry(0.04, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark, base.toArray(), [0, 0, 0], [1, 0.45, 1]);
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(-0.18, 1, s * 0.6).normalize();
    const start = base.clone().add(new THREE.Vector3(0, 0.014, s * 0.012));
    let p = start;
    [[0.1, 0.0032], [0.1, 0.0025], [0.1, 0.0018]].forEach(([len, rad]) => {
      const q = p.clone().addScaledVector(dir, len);
      ant.rod(p.toArray(), q.toArray(), rad, chrome, 8);
      p = q.clone().addScaledVector(dir, -0.004);
    });
    ant.add(new THREE.SphereGeometry(0.0045, 10, 8), chrome, p.clone().addScaledVector(dir, 0.004).toArray());
  }
  ant.build(g);
  return g;
}

// Our own games console in invented colours: a low slate-blue case with a cream lid, a
// cartridge slot, an orange power slider, a reset button, a yellow pin stripe and two
// controller ports on the front. Front at +x, base at y = 0. Returns the console and the
// front port the cable leaves from (local).
function gamesConsole() {
  const g = new THREE.Group();
  const kit = new Kit();
  const slate = plastic('#34506e', { roughness: 0.45 });
  const lid = plastic('#e9e1cf', { roughness: 0.42 });
  const dark = plastic('#1f2a36', { roughness: 0.4 });
  const D = 0.19;
  const W = 0.26;
  kit.box(D, 0.05, W, slate, [-D / 2, 0.025, 0], [0, 0, 0], 0.008);
  kit.box(D * 0.62, 0.018, W * 0.9, lid, [-D * 0.56, 0.058, 0], [0, 0, 0], 0.006);
  // Cartridge slot with its sprung flap.
  kit.box(0.03, 0.004, 0.12, dark, [-D * 0.56, 0.0675, 0], [0, 0, 0], 0.0015);
  // Power slider, reset button and the stripe across the front edge of the top.
  kit.box(0.02, 0.008, 0.028, plastic('#ef8a3c', { roughness: 0.4 }), [-0.04, 0.052, 0.085], [0, 0, 0], 0.003);
  kit.box(0.02, 0.008, 0.028, dark, [-0.04, 0.052, 0.045], [0, 0, 0], 0.003);
  kit.box(0.004, 0.006, W * 0.92, plastic('#f0c23b', { roughness: 0.4 }), [-0.002, 0.042, 0], [0, 0, 0], 0.0015);
  // Controller ports on the front face.
  for (const z of [-0.06, 0.06]) kit.box(0.006, 0.02, 0.04, dark, [0.0015, 0.02, z], [0, 0, 0], 0.004);
  kit.build(g);
  return { group: g, port: new THREE.Vector3(0.004, 0.02, 0.06) };
}

// A flat controller lying on the floor: a rounded body, a cross pad, two round buttons and
// two small pill buttons. Built with its long side along x and the cable leaving its top
// edge (-z). Returns the group and the cable's exit point (local).
function controller() {
  const g = new THREE.Group();
  const kit = new Kit();
  const body = plastic('#e9e1cf', { roughness: 0.45 });
  const dark = plastic('#34506e', { roughness: 0.38 });
  const L = 0.13;
  const D = 0.058;
  const T = 0.022;
  kit.box(L - D, T, D, body, [0, T / 2, 0], [0, 0, 0], 0.006);
  for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(D / 2, D / 2, T, 28), body, [s * (L - D) / 2, T / 2, 0]);
  kit.box(0.024, 0.005, 0.008, dark, [-0.042, T + 0.002, 0], [0, 0, 0], 0.0015);
  kit.box(0.008, 0.005, 0.024, dark, [-0.042, T + 0.002, 0], [0, 0, 0], 0.0015);
  const buttons = [[0.036, 0.008, '#ef8a3c'], [0.054, -0.006, '#f0c23b']];
  for (const [x, z, c] of buttons) kit.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 18), plastic(c, { roughness: 0.35 }), [x, T + 0.002, z]);
  for (const x of [-0.008, 0.01]) kit.box(0.012, 0.003, 0.005, dark, [x, T + 0.001, 0.008], [0, 0.4, 0], 0.0015);
  kit.build(g);
  return { group: g, exit: new THREE.Vector3(0, 0.011, -D / 2) };
}

// Builds the TV corner; returns the stand's footprint for the walk-mode colliders.
export function buildTvCorner(scene) {
  const s = stand(scene);
  const box = footprint(s);

  const tv = television();
  tv.position.set(STAND.x1 - 0.02, STAND.h, (STAND.z0 + STAND.z1) / 2);
  scene.add(tv);

  const { group: con, port } = gamesConsole();
  con.position.set(STAND.x1 - 0.03, SHELF, 1.42);
  con.rotation.y = 0.04;
  scene.add(con);

  const { group: pad, exit } = controller();
  pad.position.set(-1.4, 0, 1.2);
  pad.rotation.y = Math.PI / 2 + 0.35;
  scene.add(pad);

  // The cable: out of the console's port, over the shelf's front edge, down to the floor and
  // across it in a loose curve to the controller.
  con.updateMatrixWorld(true);
  pad.updateMatrixWorld(true);
  const a = port.clone().applyMatrix4(con.matrixWorld);
  const b = exit.clone().applyMatrix4(pad.matrixWorld);
  const out = new THREE.Vector3(0, 0, -1).transformDirection(pad.matrixWorld);
  const r = 0.0022;
  const cable = new Kit();
  cable.tube([
    a.toArray(),
    [a.x + 0.012, a.y - 0.004, a.z + 0.002],
    [STAND.x1 + 0.01, SHELF + r + 0.002, a.z + 0.008],
    [STAND.x1 + 0.03, SHELF - 0.08, a.z + 0.02],
    [STAND.x1 + 0.06, r + 0.01, a.z + 0.02],
    [STAND.x1 + 0.12, r, a.z - 0.03],
    [-1.6, r, 1.3],
    [-1.52, r, 1.36],
    [b.x + out.x * 0.08, r, b.z + out.z * 0.08 + 0.03],
    [b.x + out.x * 0.02, r + 0.004, b.z + out.z * 0.02],
    b.toArray(),
  ], r, plastic('#232427', { roughness: 0.4 }), { segments: 120, radial: 6 });
  cable.build(scene);
  return box;
}
