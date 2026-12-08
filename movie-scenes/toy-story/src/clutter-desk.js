// Things on and around the desk under the window: homework, a pencil cup, a globe, a
// cassette player with headphones, a mug, a hoodie over the chair and two things on the sill.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, instanced, makePlant } from './clutter-kit.js';
import { paper, plastic, metal, fabric } from './materials.js';
import { seeded } from './textures.js';
import { makeHoodieTexture } from './art-cloth.js';
import { makeNotebookTexture, makeSheetTexture, makeDrawingTexture, makeCrayonBoxTexture, makeGlobeTexture, makeRulerTexture } from './art-paper.js';

// The desk top in world space (see makeDesk in furniture.js): x -2.175 to -1.625, z -1.15
// to -0.05, top at y 0.68. Desk-local x runs from the window (-) to the chair (+).
const DESK = { x: -1.9, y: 0.68, z: -0.6 };
// A sheet lying flat, readable from the chair: its width runs along -z (the sitter's left
// to right) and its top points at the window (-x).
const FLAT = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0));

// A sheet w x h lying flat, its right-hand edge curling up by `curl` metres.
function sheetGeometry(w, h, { curl = 0, lift = 0 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const s = Math.max(0, pos.getX(i) / (w / 2) - 0.45) / 0.55;
    const mid = 1 - Math.abs(pos.getX(i) / (w / 2));
    pos.setZ(i, curl * s * s + lift * mid * mid);
  }
  g.computeVertexNormals();
  g.applyMatrix4(FLAT);
  return g;
}

function flat(parent, geo, mat, x, y, z, yaw) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Pencils (tinted hexagonal bodies, sharpened wood and graphite) for the cup and the desk.
function pencils(parent, list) {
  const body = new THREE.CylinderGeometry(0.0036, 0.0036, 1, 6).translate(0, 0.5, 0);
  const wood = new THREE.CylinderGeometry(0.0009, 0.0036, 0.016, 6).translate(0, 0.008, 0);
  const lead = new THREE.CylinderGeometry(0.0002, 0.0009, 0.004, 6).translate(0, 0.018, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const bodies = [];
  const tips = [];
  for (const { base, dir, length, color } of list) {
    const d = new THREE.Vector3(...dir).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, d);
    const b = new THREE.Vector3(...base);
    bodies.push({ matrix: new THREE.Matrix4().compose(b, q, new THREE.Vector3(1, length, 1)), color });
    tips.push(new THREE.Matrix4().compose(b.clone().addScaledVector(d, length), q, new THREE.Vector3(1, 1, 1)));
  }
  parent.add(instanced(body, plastic('#ffffff', { roughness: 0.45 }), bodies));
  parent.add(instanced(wood, plastic('#e3bf8a', { roughness: 0.8 }), tips));
  parent.add(instanced(lead, plastic('#2b2b2e', { roughness: 0.45, metalness: 0.3 }), tips));
}

// Cup of pencils with a ruler, fanned out a little.
function pencilCup(desk) {
  const g = new THREE.Group();
  g.position.set(-0.18, 0, 0.21);
  desk.add(g);
  const kit = new Kit();
  const cup = [[0, 0], [0.04, 0], [0.042, 0.004], [0.042, 0.095], [0.038, 0.095], [0.038, 0.007], [0, 0.007]].map(([x, y]) => new THREE.Vector2(x, y));
  kit.add(new THREE.LatheGeometry(cup, 32), plastic('#3f8f8b', { roughness: 0.38 }));
  const ruler = new THREE.BoxGeometry(0.022, 0.2, 0.0025);
  // The ruler leans against the rim, its face turned towards the room.
  const rm = new THREE.Mesh(ruler, paper('#ffffff', { map: makeRulerTexture(), roughness: 0.6 }));
  rm.position.set(0.004, 0.007 + 0.1 * Math.cos(0.12), -0.004);
  rm.rotation.set(0.12, 1.3, 0, 'YXZ');
  rm.castShadow = true;
  rm.receiveShadow = true;
  g.add(rm);
  kit.build(g);
  const rand = seeded(9);
  const colors = ['#d94b3d', '#f0c23b', '#3a6fb5', '#4f9a4a', '#2b2b2e', '#ef8a3c', '#7a4fa0'];
  const list = colors.map((color, i) => {
    const a = (i / colors.length) * Math.PI * 2 + 0.4;
    const tilt = 0.12 + rand() * 0.06;
    return {
      base: [Math.cos(a) * 0.017, 0.007, Math.sin(a) * 0.017],
      dir: [Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)],
      length: 0.135 + rand() * 0.05,
      color,
    };
  });
  // One pencil left on the desk beside the notebook (relative to the cup).
  list.push({ base: [0.415, 0.0039, -0.13], dir: [-0.15, 0, -1], length: 0.15, color: '#f0c23b' });
  pencils(g, list);
}

// Open spiral notebook with its blue card cover and the wire coil down the middle.
function notebook(desk) {
  const g = new THREE.Group();
  g.position.set(0.1, 0.0009, 0.05);
  g.rotation.y = 0.12;
  desk.add(g);
  const kit = new Kit();
  kit.box(0.214, 0.0015, 0.304, paper('#2f5d9c', { roughness: 0.7 }), [0, 0.00075, 0], [0, 0, 0], 0.0005);
  kit.build(g);
  flat(g, sheetGeometry(0.296, 0.21, { lift: 0.004 }), paper('#ffffff', { map: makeNotebookTexture(), roughness: 0.85 }), 0, 0.0017, 0, 0);
  const coil = new Kit();
  const ring = new THREE.TorusGeometry(0.0045, 0.0007, 5, 14);
  const wire = metal('#c9ccd1', { roughness: 0.35 });
  for (let x = -0.098; x <= 0.098; x += 0.0186) coil.add(ring, wire, [x, 0.0072, 0], [0, Math.PI / 2, 0]);
  coil.build(g);
}

// Loose sheets, a crayon drawing and the crayon box with a couple of crayons left out.
function papers(desk) {
  flat(desk, sheetGeometry(0.297, 0.21, { curl: 0.006 }), paper('#ffffff', { map: makeDrawingTexture('house'), roughness: 0.9 }), 0.15, 0.0003, -0.18, -0.2);
  const a4 = sheetGeometry(0.21, 0.297, { curl: 0.004 });
  flat(desk, a4, paper('#ffffff', { map: makeSheetTexture('sums'), roughness: 0.85 }), 0.07, 0.0003, 0.31, -0.15);
  flat(desk, a4, paper('#ffffff', { map: makeSheetTexture('lined'), roughness: 0.85 }), 0.1, 0.0006, 0.33, 0.32);

  // Crayon box: an open tray, its lid standing up at the back.
  const box = new THREE.Group();
  box.position.set(-0.015, 0.0006, -0.21);
  box.rotation.y = 0.4;
  desk.add(box);
  const card = paper('#ffffff', { map: makeCrayonBoxTexture(), roughness: 0.75 });
  const kit = new Kit();
  const L = 0.1;
  const D = 0.075;
  const H = 0.016;
  const t = 0.0015;
  kit.add(new THREE.BoxGeometry(D, t, L), card, [0, t / 2, 0]);
  for (const s of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(t, H, L), card, [s * (D / 2 - t / 2), H / 2, 0]);
    kit.add(new THREE.BoxGeometry(D, H, t), card, [0, H / 2, s * (L / 2 - t / 2)]);
  }
  // Lid hinged on the back edge, leaning back 25 degrees from upright.
  const lean = 0.44;
  kit.add(new THREE.BoxGeometry(t, D, L), card, [-D / 2 - Math.sin(lean) * D / 2, H + Math.cos(lean) * D / 2, 0], [0, 0, lean]);
  kit.build(box);
  const crayon = new THREE.CylinderGeometry(0.0045, 0.0045, 0.058, 10).translate(0, 0.029, 0);
  const tip = new THREE.ConeGeometry(0.0045, 0.01, 10).translate(0, 0.063, 0);
  const crayonGeo = mergeGeometries([crayon, tip]);
  const colors = ['#d94b3d', '#ef8a3c', '#f0c23b', '#4f9a4a', '#3a78c2', '#7a4fa0', '#6b4423', '#222222'];
  const items = colors.map((color, i) => ({
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(-0.035, t + 0.0045, -L / 2 + 0.008 + i * 0.0105),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)),
      new THREE.Vector3(1, 1, 1),
    ),
    color,
  }));
  const wax = plastic('#ffffff', { roughness: 0.55, sheen: 0.3 });
  box.add(instanced(crayonGeo, wax, items));
  // Two crayons out on the drawing.
  const loose = [
    [0.12, 0.0045 + 0.0006, -0.28, 0.9, '#3a78c2'],
    [0.21, 0.0045 + 0.0006, -0.145, -0.5, '#4f9a4a'],
  ].map(([x, y, z, yaw, color]) => ({
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, Math.PI / 2, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    ),
    color,
  }));
  desk.add(instanced(crayonGeo, wax, loose));
}

// A small plastic globe on a stand, its axis tilted, turned to show the made-up map.
function globe(desk) {
  const g = new THREE.Group();
  g.position.set(-0.155, 0, -0.07);
  g.rotation.y = -0.5;
  desk.add(g);
  const R = 0.07;
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.41);
  const centre = new THREE.Vector3(0.03, 0.012 + 0.024 + R + 0.01, 0);
  const south = new THREE.Vector3(0, -(R + 0.01), 0).applyQuaternion(tilt).add(centre);
  const kit = new Kit();
  const stand = plastic('#2a2622', { roughness: 0.45 });
  const brass = metal('#c9a54a', { roughness: 0.45 });
  kit.add(new THREE.CylinderGeometry(0.045, 0.05, 0.012, 32), stand, [south.x, 0.006, south.z]);
  kit.rod([south.x, 0.012, south.z], [south.x, south.y, south.z], 0.005, stand);
  const arc = new THREE.TorusGeometry(R + 0.01, 0.0025, 6, 40, Math.PI).rotateZ(-Math.PI / 2);
  arc.applyQuaternion(tilt);
  kit.add(arc, brass, centre.toArray());
  kit.build(g);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32),
    plastic('#ffffff', { map: makeGlobeTexture(), roughness: 0.45 }),
  );
  ball.position.copy(centre);
  ball.quaternion.copy(tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2.2));
  ball.castShadow = true;
  ball.receiveShadow = true;
  g.add(ball);
}

// Portable cassette player with its headphones lying beside it and the cord between them.
function music(desk) {
  const player = new THREE.Group();
  player.position.set(0.07, 0, -0.45);
  player.rotation.y = 0.3;
  desk.add(player);
  const kit = new Kit();
  const shell = plastic('#b9bec6', { metalness: 0.35, roughness: 0.4 });
  const dark = plastic('#1f2226', { roughness: 0.3 });
  const orange = plastic('#ef8a3c', { roughness: 0.4 });
  kit.box(0.08, 0.026, 0.115, shell, [0, 0.013, 0], [0, 0, 0], 0.005);
  kit.add(new THREE.BoxGeometry(0.052, 0.002, 0.072), dark, [0.004, 0.0265, -0.008]);
  for (const z of [-0.026, 0.01]) kit.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.0025, 14), plastic('#f4f1ea'), [0.004, 0.0268, z]);
  [0, 1, 2, 3].forEach((i) => kit.add(new THREE.BoxGeometry(0.012, 0.004, 0.007), i === 1 ? orange : dark, [-0.02 + i * 0.014, 0.028, 0.05]));
  kit.add(new THREE.CylinderGeometry(0.003, 0.003, 0.006, 10), dark, [0.028, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  kit.build(player);

  // Headphones lying flat: the band in a U on the desk, the cups standing on their rims.
  const phones = new THREE.Group();
  phones.position.set(0.2, 0.0006, -0.37);
  phones.rotation.y = Math.PI / 2 + 0.2;
  desk.add(phones);
  const hk = new Kit();
  const band = plastic('#2a2d33', { roughness: 0.35 });
  const pad = fabric('#cf5a3a', { repeat: 2, roughness: 1.3, sheenColor: '#f0b090' });
  hk.add(new THREE.TorusGeometry(0.07, 0.0045, 8, 40, Math.PI).rotateX(Math.PI / 2), band, [0, 0.0045, 0]);
  for (const s of [-1, 1]) {
    hk.add(new THREE.CylinderGeometry(0.031, 0.031, 0.016, 24), band, [s * 0.072, 0.031, 0.012], [0, 0, Math.PI / 2]);
    hk.add(new THREE.TorusGeometry(0.022, 0.008, 10, 24), pad, [s * 0.058, 0.031, 0.012], [0, Math.PI / 2, 0]);
  }
  hk.build(phones);

  // Cord from the player's jack, over the desk, to the left cup.
  const jack = new THREE.Vector3(0.028, 0.02, 0.066).applyMatrix4(new THREE.Matrix4().makeRotationY(0.3)).add(player.position);
  const cup = new THREE.Vector3(-0.072, 0.012, 0.012).applyMatrix4(new THREE.Matrix4().makeRotationY(phones.rotation.y)).add(phones.position);
  const cord = new Kit();
  // The cord ends inside the cup's lower rim, where the plug would be.
  cord.tube([
    jack.toArray(),
    [jack.x + 0.014, 0.004, jack.z + 0.025],
    [cup.x - 0.066, 0.0018, cup.z - 0.023],
    [cup.x - 0.046, 0.0018, cup.z + 0.017],
    [cup.x - 0.011, 0.006, cup.z + 0.012],
    cup.toArray(),
  ], 0.0014, band, { segments: 60, radial: 5 });
  cord.build(desk);
}

// Mug of cold cocoa with a red band.
function mug(desk) {
  const g = new THREE.Group();
  g.position.set(0.175, 0.0009, 0.44);
  g.rotation.y = 2.5;
  desk.add(g);
  const kit = new Kit();
  const glaze = plastic('#f4efe4', { roughness: 0.35 });
  const body = [[0, 0], [0.036, 0], [0.039, 0.004], [0.04, 0.095], [0.036, 0.095], [0.035, 0.008], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y));
  kit.add(new THREE.LatheGeometry(body, 32), glaze);
  kit.add(new THREE.TorusGeometry(0.024, 0.006, 10, 20, Math.PI).rotateZ(-Math.PI / 2), glaze, [0.04, 0.05, 0]);
  kit.add(new THREE.CylinderGeometry(0.0404, 0.0404, 0.016, 32, 1, true), plastic('#c8463c', { roughness: 0.35 }), [0, 0.06, 0]);
  kit.add(new THREE.CircleGeometry(0.0355, 24), plastic('#4a2a18', { roughness: 0.15 }), [0, 0.068, 0], [-Math.PI / 2, 0, 0]);
  kit.build(g);
}

// Hoodie hung over the chair's back rail by its middle: a front and a back panel with soft
// vertical folds, ribbed hems and a pocket, sleeves hanging down the back and the hood lying
// against it with its drawstrings. Built in the chair's frame (its back rail runs along z at
// x 0.16, top at y 0.84).
//
// Its colour, and how the body hangs over the rail (a round of radius R at (cx, cy)): the
// front panel down to y 0.55, the back to y 0.4.
const HOODIE = '#4a6b52';
const DRAPE = { R: 0.036, cx: 0.16, cy: 0.83, W: 0.46 };
DRAPE.front = DRAPE.cy - 0.55;
DRAPE.back = DRAPE.cy - 0.4;
DRAPE.arc = Math.PI * DRAPE.R;
DRAPE.top = DRAPE.front + DRAPE.arc / 2;

// The soft vertical folds of the body, `s` metres along it from the front hem, at z.
function drapeFold(s, z) {
  const away = Math.min(1, Math.abs(s - DRAPE.top) / 0.35);
  const side = s < DRAPE.top ? 0 : 2.1;
  return 0.016 * away * (0.5 + 0.5 * Math.sin(z * 34 + Math.sin(z * 11 + side) * 1.6 + side));
}

// The x of the back panel's outer surface at a height below the rail.
function backPanelX(y, z) {
  const { R, cx, cy, W, front, arc } = DRAPE;
  const s = front + arc + (cy - y);
  const away = Math.min(1, Math.abs(s - DRAPE.top) / 0.35);
  return cx + R + drapeFold(s, z) + THREE.MathUtils.smoothstep(Math.abs(z / W), 0.42, 0.5) * 0.008 * away;
}

function hoodieGeometry() {
  const { R, cx, cy, W, front, back, arc } = DRAPE;
  const g = new THREE.PlaneGeometry(1, 1, 46, 70);
  const pos = g.attributes.position;
  const at = (s) => {
    if (s < front) return [cx - R, 0.55 + s, -1, 0];
    if (s < front + arc) {
      const a = Math.PI - (s - front) / R;
      return [cx + R * Math.cos(a), cy + R * Math.sin(a), Math.cos(a), Math.sin(a)];
    }
    return [cx + R, cy - (s - front - arc), 1, 0];
  };
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i) + 0.5;
    const z = u * W;
    // Uneven hems: the front rides up at one side, the back sags in the middle.
    const s0 = 0.02 * Math.sin(u * 4 + 1) + 0.015;
    const s1 = front + arc + back - 0.03 * (1 - 4 * u * u) - 0.01;
    const s = s0 + v * (s1 - s0);
    const [x, y, nx, ny] = at(s);
    const away = Math.min(1, Math.abs(s - DRAPE.top) / 0.35);
    const fold = drapeFold(s, z);
    const edge = THREE.MathUtils.smoothstep(Math.abs(u), 0.42, 0.5) * 0.008 * away;
    pos.setXYZ(i, x + nx * (fold + edge), y + ny * (fold + edge), z);
  }
  g.computeVertexNormals();
  return g;
}

function hoodie(scene) {
  const g = new THREE.Group();
  // Same place and turn as the chair (furniture.js).
  g.position.set(-1.43, 0, -0.52);
  g.rotation.y = 0.12;
  scene.add(g);
  // The body carries the painted hems and pocket; the sleeves and hood are plain knit.
  const body = fabric('#ffffff', { map: makeHoodieTexture(HOODIE), repeat: [5, 9], roughness: 1.25, sheenColor: '#a9c4ae', side: THREE.DoubleSide });
  const plain = fabric(HOODIE, { repeat: [3, 6], roughness: 1.25, sheenColor: '#a9c4ae' });
  const ribbed = fabric('#3f5d47', { repeat: [12, 1], roughness: 1.2, sheenColor: '#a9c4ae' });
  const kit = new Kit();
  kit.add(hoodieGeometry(), body);
  for (const s of [-1, 1]) {
    kit.tube([[0.19, 0.835, s * 0.235], [0.215, 0.74, s * 0.258], [0.222, 0.56, s * 0.262], [0.214, 0.4, s * 0.25]], 0.029, plain, { segments: 24, radial: 14 });
    kit.add(new THREE.TorusGeometry(0.026, 0.008, 8, 16), ribbed, [0.214, 0.4, s * 0.25], [Math.PI / 2, 0, 0]);
  }
  // The hood lies flat against the back panel below the rail.
  const hood = { x: 0.212, y: 0.7, z: 0.01, t: 0.022, h: 0.11, w: 0.1, tilt: 0.1 };
  kit.add(new THREE.SphereGeometry(1, 24, 16), plain, [hood.x, hood.y, hood.z], [0, 0, hood.tilt], [hood.t, hood.h, hood.w]);
  // The x of the hood's outer surface at (y, z), or 0 off it: the outer root of the tilted
  // ellipsoid's equation along x.
  const hoodX = (y, z) => {
    const c = Math.cos(hood.tilt);
    const s = Math.sin(hood.tilt);
    const dy = y - hood.y;
    const k = 1 - ((z - hood.z) / hood.w) ** 2;
    const A = (c / hood.t) ** 2 + (s / hood.h) ** 2;
    const B = 2 * dy * s * c * (1 / hood.t ** 2 - 1 / hood.h ** 2);
    const C = dy * dy * ((s / hood.t) ** 2 + (c / hood.h) ** 2) - k;
    const disc = B * B - 4 * A * C;
    return disc > 0 ? hood.x + (-B + Math.sqrt(disc)) / (2 * A) : 0;
  };
  // Two drawstrings out of the neckline at the rail, down over the hood's bulge and on down
  // the back panel, each ending in a plastic tip. Each point sits a cord's width off
  // whichever surface is outermost there.
  const cord = 0.0024;
  const lace = plastic('#efe9dc', { roughness: 0.45 });
  const aglet = plastic('#2b2f36', { roughness: 0.4 });
  for (const [z, end] of [[-0.028, 0.53], [0.034, 0.5]]) {
    const pts = [];
    for (let y = 0.815; y >= end; y -= 0.01) {
      const zc = z + 0.004 * Math.sin(y * 40);
      pts.push([Math.max(hoodX(y, zc), backPanelX(y, zc)) + cord + 0.0012, y, zc]);
    }
    // Drape over the hood's top and bottom edges instead of stepping on and off them: no
    // point falls back more than 5 mm on its neighbour (one pass each way).
    for (let i = 1; i < pts.length; i++) pts[i][0] = Math.max(pts[i][0], pts[i - 1][0] - 0.005);
    for (let i = pts.length - 2; i >= 0; i--) pts[i][0] = Math.max(pts[i][0], pts[i + 1][0] - 0.005);
    kit.tube(pts, cord, lace, { segments: 80, radial: 6 });
    const tip = pts[pts.length - 1];
    kit.rod([tip[0], tip[1] + 0.002, tip[2]], [tip[0], tip[1] - 0.018, tip[2]], cord * 1.3, aglet, 8);
  }
  kit.build(g);
}

// On the window sill (top at y 0.9, between the curtains): a little plant and a jar of marbles.
function sill(scene) {
  const plant = makePlant({ potR: 0.038, potH: 0.068, leaves: 15, size: 0.032, spread: 0.07, height: 0.1, seed: 4 });
  plant.position.set(-2.19, 0.9, -0.33);
  scene.add(plant);

  const jar = new THREE.Group();
  jar.position.set(-2.19, 0.9, -0.86);
  scene.add(jar);
  const glass = plastic('#eef6f2', { roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false });
  const wall = [[0, 0], [0.03, 0], [0.033, 0.004], [0.034, 0.07], [0.03, 0.078], [0.029, 0.085], [0.026, 0.085], [0.027, 0.077], [0.031, 0.07], [0.03, 0.006], [0, 0.006]];
  const jarMesh = new THREE.Mesh(new THREE.LatheGeometry(wall.map(([x, y]) => new THREE.Vector2(x, y)), 32), glass);
  jarMesh.castShadow = true;
  jar.add(jarMesh);
  const kit = new Kit();
  kit.add(new THREE.CylinderGeometry(0.031, 0.031, 0.012, 28), metal('#c9b25a', { roughness: 0.4 }), [0, 0.091, 0]);
  kit.build(jar);
  // Marbles in layers: seven, six, seven, then a few on top.
  const r = 0.0078;
  const items = [];
  const rand = seeded(13);
  const palette = ['#d94b3d', '#3a78c2', '#f0c23b', '#4f9a4a', '#ef8a3c', '#8fd1e6', '#7a4fa0', '#f4f1ea'];
  for (let layer = 0; layer < 4; layer++) {
    const y = 0.006 + r + layer * 0.0136;
    const ring = layer === 3 ? 3 : 6;
    const spots = layer % 2 === 0 && layer < 3 ? [[0, 0]] : [];
    for (let k = 0; k < ring; k++) {
      const a = (k / 6) * Math.PI * 2 + (layer % 2) * (Math.PI / 6);
      spots.push([Math.cos(a) * 0.0172, Math.sin(a) * 0.0172]);
    }
    for (const [x, z] of spots) {
      items.push({
        matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r, r)),
        color: palette[Math.floor(rand() * palette.length)],
      });
    }
  }
  jar.add(instanced(new THREE.SphereGeometry(1, 16, 12), plastic('#ffffff', { roughness: 0.12 }), items));
}

export function buildDeskClutter(scene, books) {
  const desk = new THREE.Group();
  desk.position.set(DESK.x, DESK.y, DESK.z);
  scene.add(desk);
  pencilCup(desk);
  notebook(desk);
  papers(desk);
  globe(desk);
  music(desk);
  mug(desk);
  // A stack of three exercise books lying on the sheets, a little askew.
  desk.updateMatrixWorld(true);
  const colors = ['#c8463c', '#2f6db5', '#3f8f8b'];
  colors.forEach((color, i) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(-0.12 + i * 0.004, 0.001 + 0.003 + i * 0.006, 0.42 - i * 0.006),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.08 - i * 0.07, Math.PI / 2, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    );
    books.add(desk.matrixWorld.clone().multiply(m), [0.006, 0.235, 0.17], color);
  });
  hoodie(scene);
  sill(scene);
}
