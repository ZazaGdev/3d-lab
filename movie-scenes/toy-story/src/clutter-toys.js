// Toys on the floor: an open cardboard box between the bookshelf and the bedside table (an
// old blanket inside, a beach ball, a wooden sword and a pinwheel on a stick), three toy cars
// of our own design and five letter blocks scattered round the rug. The box returns its
// footprint for the walk-mode colliders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, instanced, mat4, footprint } from './clutter-kit.js';
import { cardboard, fabric, plastic, paper, metal, wood, WOOD_LIGHT, WOOD_DARK } from './materials.js';
import { boxFor, metresUV } from './shapes.js';
import { makeBlockAtlasTexture, makeBallTexture, makeBoxLabelTexture } from './art-toys.js';

const smoothstep = THREE.MathUtils.smoothstep;

// The box, in its own frame: base on the floor, the open side up, its front (+z) to the room.
// Every flap is half the box's depth, so closed they would meet in the middle.
const BOX = { W: 0.46, D: 0.34, H: 0.27, T: 0.005, fill: 0.17 };
const FLAP = BOX.D / 2;
// The ball on the blanket, in the box's frame.
const BALL = { x: 0.06, z: 0.05, r: 0.08 };

// Height of the blanket bunched inside the box, before the ball presses its dent in: a few
// soft lumps and creases on a level at `fill`, tucked up a little where it meets the walls.
function blanketLevel(x, z) {
  const { W, D, T, fill } = BOX;
  let h = fill;
  for (const [cx, cz, r, a] of [[-0.11, -0.06, 0.07, 0.02], [0.13, -0.09, 0.06, 0.012], [-0.06, 0.1, 0.06, 0.011], [0.16, 0.11, 0.05, 0.008]]) {
    h += a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  }
  h += 0.003 * Math.sin(x * 55 + 2.2 * Math.sin(z * 24)) + 0.002 * Math.sin(z * 70 - x * 20);
  // Two soft folds running across the blanket.
  h += 0.009 * Math.exp(-(((x * 0.6 + z * 0.8 + 0.04) / 0.018) ** 2)) + 0.006 * Math.exp(-(((x * 0.9 - z * 0.45 - 0.1) / 0.015) ** 2));
  const wall = Math.min(W / 2 - T - Math.abs(x), D / 2 - T - Math.abs(z));
  return h + 0.014 * (1 - smoothstep(wall, 0, 0.045));
}

// The ball sinks a centimetre into the blanket; the blanket wraps its underside.
const BALL_Y = blanketLevel(BALL.x, BALL.z) + BALL.r - 0.01;
function blanketHeight(x, z) {
  let h = blanketLevel(x, z);
  const d2 = (x - BALL.x) ** 2 + (z - BALL.z) ** 2;
  if (d2 < BALL.r * BALL.r) h = Math.min(h, BALL_Y - Math.sqrt(BALL.r * BALL.r - d2) - 0.0015);
  return h;
}

// A flap: a sheet of board hinged along local x at the origin, rising along +y, curling a
// little outwards (+z) towards its free edge.
function flapGeometry(width, curl) {
  const g = new THREE.BoxGeometry(width, FLAP, BOX.T, 1, 8, 1);
  g.translate(0, FLAP / 2, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + curl * (pos.getY(i) / FLAP) ** 2);
  g.computeVertexNormals();
  return g;
}

// The blade of the wooden sword, tip at the origin and running up +y: flat, with bevelled
// edges and a pointed tip.
function bladeGeometry(len, width, thick) {
  const g = new THREE.BoxGeometry(width, len, thick, 4, 12, 1);
  g.translate(0, len / 2, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const across = Math.abs(x) / (width / 2);
    pos.setX(i, x * Math.min(1, Math.max(0, y) / 0.055) ** 0.8);
    pos.setZ(i, pos.getZ(i) * (1 - 0.65 * across * across));
  }
  g.computeVertexNormals();
  return metresUV(g);
}

// A paper pinwheel facing +z: four blades, each one triangle of a square sheet with one
// corner curled in to the pin at the centre. Vertex colours give each blade its colour.
function pinwheelGeometry(s, colors) {
  const parts = colors.map((hex, k) => {
    const g = new THREE.PlaneGeometry(1, 1, 10, 10);
    const pos = g.attributes.position;
    const col = new THREE.Color(hex);
    const tint = [];
    for (let i = 0; i < pos.count; i++) {
      // u runs out from the centre, v from the blade's flat corner to its curled one.
      const u = 0.06 + 0.94 * (pos.getX(i) + 0.5);
      const v = pos.getY(i) + 0.5;
      const f = u * u * v * v * v;
      const x = u * s + f * (0.25 * s - s);
      const y = u * (-s + 2 * s * v) + f * (0.08 * s - s);
      const z = f * 0.5 * s + 0.25 * s * u * Math.sin(Math.PI * v);
      const a = (k * Math.PI) / 2;
      pos.setXYZ(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z);
      tint.push(col.r, col.g, col.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    return g;
  });
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

// The open box of toys between the bookshelf and the bedside table.
function toyBox(scene) {
  const { W, D, H, T } = BOX;
  const g = new THREE.Group();
  g.position.set(0.02, 0, -2.15);
  g.rotation.y = 0.05;
  scene.add(g);
  const card = cardboard({ repeat: 1 });
  const kit = new Kit();
  // Four walls and the bottom; the side walls sit between the front and back.
  for (const sz of [-1, 1]) kit.add(new RoundedBoxGeometry(W, H, T, 1, 0.0015), card, [0, H / 2, sz * (D / 2 - T / 2)]);
  for (const sx of [-1, 1]) kit.add(new RoundedBoxGeometry(T, H, D - 2 * T, 1, 0.0015), card, [sx * (W / 2 - T / 2), H / 2, 0]);
  kit.add(new THREE.BoxGeometry(W - 2 * T, T, D - 2 * T), card, [0, T / 2, 0]);
  // The flaps, hinged on the walls' top edges and splayed up and out at different angles
  // (the back one less, as it nearly touches the wall). A little narrower than their wall,
  // as on a real box, so neighbouring flaps do not overlap at the corners.
  const flaps = [
    { yaw: 0, at: D / 2, width: W - 0.008, tilt: 0.85, curl: 0.012 },
    { yaw: Math.PI, at: D / 2, width: W - 0.008, tilt: 0.5, curl: 0.006 },
    { yaw: Math.PI / 2, at: W / 2, width: D - 0.008, tilt: 1.0, curl: 0.01 },
    { yaw: -Math.PI / 2, at: W / 2, width: D - 0.008, tilt: 0.7, curl: 0.016 },
  ];
  for (const f of flaps) {
    const m = new THREE.Matrix4().makeRotationY(f.yaw).multiply(mat4([0, H, f.at - T / 2], [f.tilt, 0, 0]));
    kit.add(flapGeometry(f.width, f.curl), card, m);
  }

  // The old blanket filling the box to about two thirds, so the toys rest on it.
  const iw = W - 2 * T - 0.003;
  const id = D - 2 * T - 0.003;
  const blanket = new THREE.PlaneGeometry(iw, id, 46, 34);
  blanket.rotateX(-Math.PI / 2);
  const bp = blanket.attributes.position;
  for (let i = 0; i < bp.count; i++) bp.setY(i, blanketHeight(bp.getX(i), bp.getZ(i)));
  blanket.computeVertexNormals();
  kit.add(blanket, fabric('#6d8f7e', { repeat: 5, roughness: 1.25, sheenColor: '#cfe0d0' }));

  // A wooden sword stood handle-up in the back corner on the +x side: its tip on the blanket,
  // the blade leaning on the rim's inside corner, the hilt out over the corner between the
  // two flaps. The blade's width runs across the corner's diagonal.
  const lean = new THREE.Vector3(1, 0, -1).normalize();
  const reach = 0.0185; // the blade's half-width and half-thickness across the diagonal
  const rim = new THREE.Vector3(W / 2 - T - reach - 0.001, H, -(D / 2 - T - reach - 0.001));
  const tipXZ = rim.clone().addScaledVector(lean, -0.042);
  const tip = new THREE.Vector3(tipXZ.x, blanketHeight(tipXZ.x, tipXZ.z) - 0.004, tipXZ.z);
  const axis = rim.clone().sub(tip).normalize();
  const across = new THREE.Vector3(1, 0, 1).normalize();
  const sword = new THREE.Matrix4().makeBasis(across, axis, new THREE.Vector3().crossVectors(across, axis)).setPosition(tip);
  const at = (pos, rot) => sword.clone().multiply(mat4(pos, rot));
  const blade = wood(WOOD_LIGHT, { clearcoat: 0 });
  const hilt = wood(WOOD_DARK, { clearcoat: 0 });
  kit.add(bladeGeometry(0.36, 0.04, 0.011), blade, sword);
  kit.add(boxFor(0.11, 0.02, 0.024, hilt, 0.004), hilt, at([0, 0.37, 0]));
  kit.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.09, 14), fabric('#7a2f2a', { repeat: [2, 6], roughness: 1.1, sheenColor: '#d89a8a' }), at([0, 0.425, 0]));
  kit.add(new THREE.SphereGeometry(0.018, 14, 10), hilt, at([0, 0.485, 0]));

  // A pinwheel on a 55 cm stick in the front corner on the -x side, leaning out over the
  // rim so its head stands well above the flaps, turned towards the room.
  const out = new THREE.Vector3(-1, 0, 1).normalize();
  const stickR = 0.0035;
  const top = new THREE.Vector3(-(W / 2 - T - stickR - 0.003), H, D / 2 - T - stickR - 0.003);
  const foot = top.clone().addScaledVector(out, -(H - BOX.fill) * Math.tan(0.14));
  foot.y = blanketHeight(foot.x, foot.z) - 0.004;
  const dir = top.clone().sub(foot).normalize();
  const end = foot.clone().addScaledVector(dir, 0.55);
  kit.rod(foot.toArray(), end.toArray(), stickR, blade, 8);
  const head = new THREE.Matrix4().compose(
    foot.clone().addScaledVector(dir, 0.525),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.28, 0.4, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  const headAt = (pos, rot) => head.clone().multiply(mat4(pos, rot));
  const pinMetal = metal('#c9ccd1', { roughness: 0.4 });
  // The blades keep their vertex colours, so they are a mesh of their own.
  const wheel = new THREE.Mesh(
    pinwheelGeometry(0.07, ['#d94b3d', '#f0c23b', '#3a78c2', '#4f9a4a']).applyMatrix4(headAt([0, 0, 0.014])),
    paper('#ffffff', { vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
  );
  wheel.castShadow = true;
  wheel.receiveShadow = true;
  g.add(wheel);
  kit.add(new THREE.SphereGeometry(0.0065, 12, 8), plastic('#f4f1ea', { roughness: 0.4 }), headAt([0, 0, 0.014 + 0.036]));
  kit.rod(new THREE.Vector3(0, 0, -0.004).applyMatrix4(head).toArray(), new THREE.Vector3(0, 0, 0.05).applyMatrix4(head).toArray(), 0.0012, pinMetal, 6);

  // The marker label on the front.
  kit.add(new THREE.PlaneGeometry(0.2, 0.1), paper('#ffffff', { map: makeBoxLabelTexture(), alphaTest: 0.5, roughness: 0.9 }), [0.02, H * 0.55, D / 2 + 0.0008]);
  kit.build(g);

  // The beach ball, a separate mesh so its gores keep the sphere's own UVs.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 48, 32), plastic('#ffffff', { map: makeBallTexture(), roughness: 0.32 }));
  ball.position.set(BALL.x, BALL_Y, BALL.z);
  ball.rotation.set(0.5, 0.3, 0.35);
  ball.castShadow = true;
  ball.receiveShadow = true;
  g.add(ball);
  return footprint(g);
}

// A toy car of our own: a rounded body, a glass cabin under a roof, a white stripe down the
// bonnet, chunky wheels with silver hubs, headlights and tail lights. Front towards +x,
// wheels on y = 0; returns one geometry per material, all in the car's frame.
function carParts() {
  const merged = (list) => mergeGeometries(list.map(([geo, m]) => (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m)));
  const wheel = (r, w) => new THREE.CylinderGeometry(r, r, w, 20);
  const wheels = [];
  const hubs = [];
  for (const x of [-0.045, 0.045]) {
    for (const z of [-1, 1]) {
      wheels.push([wheel(0.016, 0.012), mat4([x, 0.016, z * 0.031], [Math.PI / 2, 0, 0])]);
      hubs.push([wheel(0.0085, 0.0126), mat4([x, 0.016, z * 0.031], [Math.PI / 2, 0, 0])]);
    }
  }
  const lamp = (x, z) => [new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12), mat4([x, 0.03, z], [0, 0, Math.PI / 2])];
  return {
    body: merged([
      [new RoundedBoxGeometry(0.14, 0.03, 0.064, 3, 0.01), mat4([0, 0.024, 0])],
      [new RoundedBoxGeometry(0.058, 0.008, 0.058, 2, 0.003), mat4([-0.014, 0.063, 0])],
    ]),
    glass: merged([[new RoundedBoxGeometry(0.068, 0.026, 0.055, 3, 0.009), mat4([-0.012, 0.048, 0])]]),
    stripe: merged([
      [new THREE.BoxGeometry(0.04, 0.0012, 0.012), mat4([0.038, 0.0392, 0])],
      [new THREE.BoxGeometry(0.05, 0.0012, 0.012), mat4([-0.014, 0.0672, 0])],
    ]),
    tyres: merged(wheels),
    hubs: merged(hubs),
    lights: merged([lamp(0.0695, -0.021), lamp(0.0695, 0.021)]),
    tails: merged([lamp(-0.0695, -0.021), lamp(-0.0695, 0.021)]),
  };
}

function toyCars(scene) {
  const parts = carParts();
  // The stripe on the roof is the car's highest point, so the upturned one rests on it.
  const roof = 0.0678;
  const cars = [
    { matrix: mat4([-0.35, 0, -0.2], [0, 0.7, 0]), color: '#c8302c' },
    { matrix: mat4([0.05, roof, -0.01], [Math.PI, 2.1, 0, 'YXZ']), color: '#2f5d9c' },
    { matrix: mat4([-0.5, 0, 0.08], [0, -1.2, 0]), color: '#e8a325' },
  ];
  const matrices = cars.map((c) => c.matrix);
  scene.add(instanced(parts.body, plastic('#ffffff', { roughness: 0.32 }), cars));
  scene.add(instanced(parts.glass, plastic('#1d2733', { roughness: 0.3 }), matrices));
  scene.add(instanced(parts.stripe, plastic('#f4f1ea', { roughness: 0.35 }), matrices));
  scene.add(instanced(parts.tyres, plastic('#1b1b1d', { roughness: 0.45 }), matrices));
  scene.add(instanced(parts.hubs, metal('#c9ccd1', { roughness: 0.35 }), matrices));
  scene.add(instanced(parts.lights, plastic('#fff2c4', { roughness: 0.3 }), matrices));
  scene.add(instanced(parts.tails, plastic('#b3241e', { roughness: 0.3 }), matrices));
}

// Five letter blocks as one instanced mesh: each face of the rounded box shows one cell of
// the 3 x 2 letter atlas. RoundedBoxGeometry's faces are equal sixths of its vertices
// (+x, -x, +y, -y, +z, -z), each with 0-1 UVs, so each sixth is squeezed into its cell.
function letterBlocks(scene) {
  const S = 0.05;
  const geo = new RoundedBoxGeometry(S, S, S, 2, 0.004);
  const uv = geo.attributes.uv;
  const sixth = uv.count / 6;
  const inset = 0.03;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / sixth);
    const u = inset + uv.getX(i) * (1 - 2 * inset);
    const v = inset + uv.getY(i) * (1 - 2 * inset);
    uv.setXY(i, ((face % 3) + u) / 3, (Math.floor(face / 3) + v) / 2);
  }
  // Floor blocks stand on the boards, rug blocks on the rug; each lands on a different face
  // and turns a different way.
  const blocks = [
    [-0.84, 0, 0.5, [0, 0.4, 0]],
    [-0.95, 0, 0.85, [Math.PI / 2, -0.3, 0, 'YXZ']],
    [0.95, 0, 1.38, [0, 1.1, Math.PI / 2, 'YXZ']],
    [1.05, 0.005, 0.95, [-Math.PI / 2, 0.7, 0, 'YXZ']],
    [-0.7, 0.005, 0.62, [Math.PI, -0.9, 0, 'YXZ']],
  ];
  const items = blocks.map(([x, y, z, rot]) => mat4([x, y + S / 2, z], rot));
  scene.add(instanced(geo, plastic('#ffffff', { map: makeBlockAtlasTexture(), roughness: 0.42 }), items));
}

export function buildToyClutter(scene) {
  toyCars(scene);
  letterBlocks(scene);
  return toyBox(scene);
}
