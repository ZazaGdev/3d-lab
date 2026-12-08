// Things on the floor: a school backpack slumped against the desk, a waste basket of crumpled
// paper, a milk crate of records and comics, a stack of books, a pair of sneakers and a
// laundry basket. Each returns its footprint for the walk-mode colliders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, instanced, mat4, footprint, bandGeometry } from './clutter-kit.js';
import { buildLaundryBasket } from './clutter-clothes.js';
import { fabric, paper, plastic, metal } from './materials.js';
import { smoothNormals } from './shapes.js';
import { seeded } from './textures.js';
import { makePrintTexture, makeSheetTexture } from './art-paper.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = THREE.MathUtils.smoothstep;

// The school backpack's size. Everything on the bag is built in its own frame (base on the
// floor, back towards -z) and then pushed through slump(), so the pocket, zips, handle and
// strap follow the soft body.
const PACK = { W: 0.3, H: 0.4, D: 0.14 };
// max(0, y - at), with the corner rounded over about `w`.
const softKnee = (y, at, w) => (Math.sqrt((y - at) ** 2 + w * w) + (y - at) - w) / 2;

// How the half-empty bag slumps: its top corners round off, the sides and front bulge, the
// unfilled top sags, and above a soft crease the body bends back onto the desk leg and
// flops a little sideways.
function slump(p) {
  const { W, H, D } = PACK;
  let { x, y, z } = p;
  // Rounded top: above half height the square corners are pulled in onto a superellipse
  // (a smooth max over the 2.5-norm, so no crease runs along the diagonal).
  const y0 = H * 0.5;
  if (y > y0) {
    const a = (y - y0) / (H - y0);
    const b = Math.abs(x) / (W / 2);
    if (a + b > 1e-6) {
      const s = (a ** 8 + b ** 8) ** (1 / 8) / (a ** 2.5 + b ** 2.5) ** (1 / 2.5);
      x *= s;
      y = y0 + (y - y0) * s;
    }
  }
  const u = Math.min(1, Math.abs(x) / (W / 2));
  const t = clamp01(y / H);
  const across = Math.max(0, 1 - u * u);
  // The sides bulge round the middle and the bottom spreads under the weight.
  x *= 1 + 0.05 * (1 - t) + 0.06 * Math.sin(Math.PI * t);
  // The front bulges low down, with a soft crease where the body bends.
  if (z > 0) {
    const front = Math.min(1, z / (D / 2));
    z += front * across * (0.036 * Math.sin(Math.PI * Math.min(1, t * 1.4)) - 0.009 * Math.exp(-(((t - 0.6) / 0.06) ** 2)));
  }
  // The unfilled top sags in the middle.
  y -= 0.03 * across * t ** 4;
  // Above the crease the body leans back onto the desk leg and slumps sideways.
  z -= 0.07 * y + 0.25 * softKnee(y, 0.2, 0.03);
  x += 0.035 * t * t;
  return p.set(x, y, z);
}

// A copy of `geo`, placed by `matrix` in the bag's frame and slumped with the body.
function slumped(geo, matrix) {
  const g = geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    slump(v.fromBufferAttribute(pos, i));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  if (g.index) g.computeVertexNormals();
  else smoothNormals(g);
  return g;
}

// School backpack slumped against the desk's front leg: a soft body, a front pocket, zips, a
// grab handle and one padded shoulder strap flopped out flat across the floor, ending in a
// buckle and a short webbing tail.
function backpack(scene) {
  const { W, H, D } = PACK;
  const g = new THREE.Group();
  // Its slumped back touches the leg's front face (under a millimetre clear, measured
  // against the body's vertices).
  g.position.set(-1.75, 0, 0.0615);
  g.rotation.y = 0.08;
  scene.add(g);

  const body = slumped(new RoundedBoxGeometry(W, H, D, 5, 0.05), mat4([0, H / 2, 0]));
  const navy = fabric('#2b4f86', { repeat: [4, 5], roughness: 1.15, sheenColor: '#9fb8e0' });
  const red = fabric('#c8463c', { repeat: [3, 2], roughness: 1.15, sheenColor: '#f0b0a0' });
  const webbing = fabric('#1f2a36', { repeat: [1, 8], roughness: 1.0, sheenColor: '#7f8fa8' });
  const padding = fabric('#22354f', { repeat: 25, roughness: 1.1, sheenColor: '#8a9ab8' });
  const tape = fabric('#1f2a36', { repeat: 40, roughness: 1.0, sheenColor: '#7f8fa8' });
  const zip = metal('#b9bec6', { roughness: 0.4 });
  const kit = new Kit();
  kit.add(body, navy);
  // Front pocket, bulging with the body, with its zip along the top.
  kit.add(slumped(new RoundedBoxGeometry(0.22, 0.16, 0.05, 3, 0.02), mat4([0, 0.115, D / 2 + 0.012])), red);
  const pocketZip = [[-0.1, 0.193, D / 2 + 0.03], [0, 0.197, D / 2 + 0.034], [0.1, 0.193, D / 2 + 0.03]].map((p) => new THREE.Vector3(...p));
  kit.add(slumped(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pocketZip), 20, 0.0025, 5)), webbing);
  kit.add(slumped(new THREE.BoxGeometry(0.008, 0.022, 0.003), mat4([0.1, 0.18, D / 2 + 0.038])), zip);
  // Main zip over the top and part way down each side, on the rounded box's section at the
  // zip's depth, with its pull.
  const r = 0.05;
  const zipZ = D / 2 - 0.035;
  const inset = r - Math.sqrt(r * r - (zipZ - (D / 2 - r)) ** 2);
  const top = H - inset;
  const rc = r - inset + 0.0022;
  const zipPts = [];
  for (const side of [-1, 1]) {
    const run = [new THREE.Vector3(side * (W / 2 - inset + 0.0022), H * 0.55, zipZ)];
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * (Math.PI / 2);
      run.push(new THREE.Vector3(side * (W / 2 - r + Math.cos(a) * rc), H - r + Math.sin(a) * rc, zipZ));
    }
    if (side > 0) zipPts.push(new THREE.Vector3(0, top + 0.0022, zipZ));
    zipPts.push(...(side < 0 ? run : run.reverse()));
  }
  kit.add(slumped(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipPts), 60, 0.0025, 5)), webbing);
  kit.add(slumped(new THREE.BoxGeometry(0.008, 0.003, 0.024), mat4([0.075, top + 0.004, zipZ + 0.014], [0, 0.3, 0])), zip);
  // Grab handle on top, flopped back.
  kit.add(slumped(new THREE.TorusGeometry(0.032, 0.006, 8, 18, Math.PI), mat4([0, top - 0.004, -0.015], [-0.6, 0, 0])), webbing);

  // One padded shoulder strap: from the top of the back, round the back edge, down the
  // side and out flat across the floor, then a buckle and a short webbing tail.
  // Points sit about 5 mm off the body's surface (its edges are rounded with radius r); on
  // the floor the band's underside clears the boards by under a millimetre.
  const flat = 0.0048;
  const strap = [
    [-0.07, H - 0.04, -D / 2 - 0.005],
    [-0.122, H - 0.06, -0.0705],
    [-W / 2 + 0.011, H - 0.11, -D / 2 + 0.011],
    [-W / 2 - 0.006, H - 0.18, -0.025],
    [-W / 2 - 0.006, 0.12, 0.0],
    [-W / 2 - 0.008, 0.035, 0.03],
    [-W / 2 - 0.04, flat, 0.075],
    [-W / 2 - 0.085, flat, 0.14],
    [-W / 2 - 0.05, flat, 0.205],
    [-0.06, flat, 0.22],
  ].map((q) => slump(new THREE.Vector3(...q)));
  const bodyPos = body.attributes.position;
  const bodyNor = body.attributes.normal;
  const up = new THREE.Vector3(0, 1, 0);
  const near = new THREE.Vector3();
  // The band lies against the body where it touches it and flat on the floor elsewhere.
  const faceAt = (p) => {
    let best = Infinity;
    let k = 0;
    for (let i = 0; i < bodyPos.count; i++) {
      const d = near.fromBufferAttribute(bodyPos, i).distanceToSquared(p);
      if (d < best) {
        best = d;
        k = i;
      }
    }
    const onBody = (1 - smoothstep(Math.sqrt(best), 0.015, 0.035)) * smoothstep(p.y, 0.008, 0.05);
    return new THREE.Vector3().fromBufferAttribute(bodyNor, k).multiplyScalar(onBody).addScaledVector(up, 1 - onBody).normalize();
  };
  const strapCurve = new THREE.CatmullRomCurve3(strap);
  kit.add(bandGeometry(strapCurve, faceAt, 0.045, 0.008, { segments: 90 }), padding);
  // The buckle and the webbing tail run on from the strap's end along the floor.
  const end = strap[strap.length - 1];
  const dir = strapCurve.getTangentAt(1).setY(0).normalize();
  const yaw = Math.atan2(-dir.z, dir.x);
  kit.add(new RoundedBoxGeometry(0.018, 0.005, 0.034, 1, 0.0015), plastic('#18191c', { roughness: 0.4 }), mat4([end.x + dir.x * 0.012, 0.0032, end.z + dir.z * 0.012], [0, yaw, 0]));
  const tail = [0.01, 0.07, 0.12].map((s, i) => new THREE.Vector3(end.x + dir.x * s, 0.0018, end.z + dir.z * s - [0, 0.01, 0.035][i]));
  kit.add(bandGeometry(new THREE.CatmullRomCurve3(tail), () => up, 0.025, 0.0022, { segments: 24, radial: 10 }), tape);
  kit.build(g);
  return footprint(g);
}

// A crumpled paper ball: a sphere pushed in and out by its own position, so the vertices
// that the faces share all move together and the surface stays closed.
function paperBallGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const n = 0.09 * Math.sin(v.x * 7.1 + v.y * 3.3) + 0.07 * Math.sin(v.y * 9.7 - v.z * 5.2 + 1.3) + 0.05 * Math.sin(v.z * 11.3 + v.x * 6.1 + 2.1);
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Plastic waste basket by the desk, full of crumpled homework, with two balls that missed.
function wasteBasket(scene) {
  const g = new THREE.Group();
  g.position.set(-1.72, 0, -1.42);
  scene.add(g);
  const H = 0.28;
  const R0 = 0.1;
  const R1 = 0.12;
  const t = 0.004;
  const profile = [
    [0, 0], [R0 - 0.004, 0], [R0, 0.004], [R1, H - 0.004], [R1 + 0.005, H], [R1 + 0.004, H + 0.006],
    [R1 - 0.002, H + 0.006], [R1 - t, H - 0.004], [R0 - t, t + 0.002], [0, t + 0.002],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const kit = new Kit();
  kit.add(new THREE.LatheGeometry(profile, 48), plastic('#7fa7c9', { roughness: 0.5 }));
  kit.build(g);

  const rand = seeded(41);
  const items = [];
  const ball = (x, y, z, r) => {
    items.push(mat4([x, y, z], [rand() * 6.3, rand() * 6.3, rand() * 6.3], r));
  };
  // Layers of balls filling the basket, each layer resting on the one below; the top few
  // stand proud of the rim.
  const inner = (y) => R0 - t + (R1 - R0) * (y / H);
  [[0.045, 4], [0.1, 4], [0.155, 4], [0.21, 4], [0.262, 3]].forEach(([y, n], layer) => {
    const r = 0.038 + rand() * 0.004;
    // The ball's bumps reach about 1.2 times its radius.
    const d = Math.min(0.05, inner(y) - r * 1.2 - 0.002);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + layer * 0.8;
      ball(Math.cos(a) * d, y, Math.sin(a) * d, r);
    }
  });
  ball(0.01, 0.312, -0.006, 0.04);
  const geo = paperBallGeometry();
  const mat = paper('#ffffff', { map: makeSheetTexture('lined'), roughness: 0.9 });
  g.add(instanced(geo, mat, items));
  const box = footprint(g);
  // Two on the floor that missed, each resting on its lowest bump.
  const floor = [
    mat4([-1.52, 0, -1.25], [0.4, 1.2, 0.2], 0.039),
    mat4([-1.62, 0, -1.67], [2.1, 0.3, 1.0], 0.036),
  ];
  const v = new THREE.Vector3();
  for (const m of floor) {
    let low = Infinity;
    for (let i = 0; i < geo.attributes.position.count; i++) low = Math.min(low, v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(m).y);
    m.elements[13] -= low;
  }
  scene.add(instanced(geo, mat, floor));
  return box;
}

// Red plastic milk crate in the corner: open slatted sides, records leaning one way at the
// back and comics leaning the other way at the front, all with plain covers.
function milkCrate(scene) {
  const g = new THREE.Group();
  g.position.set(-1.96, 0, -2.26);
  g.rotation.y = 0.04;
  scene.add(g);
  const S = 0.35;
  const H = 0.28;
  const w = 0.012;
  const red = plastic('#c8302c', { roughness: 0.55 });
  const kit = new Kit();
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const m = (x, y, z) => new THREE.Matrix4().makeRotationY(yaw).multiply(mat4([x, y, z]));
    const zf = S / 2 - w / 2;
    kit.add(new RoundedBoxGeometry(S - 0.03, 0.04, w, 1, 0.004), red, m(0, H - 0.02, zf));
    kit.add(new RoundedBoxGeometry(S - 0.03, 0.025, w, 1, 0.004), red, m(0, 0.0125, zf));
    kit.add(new RoundedBoxGeometry(S - 0.03, 0.016, w, 1, 0.003), red, m(0, 0.14, zf));
    for (let k = 0; k < 6; k++) kit.add(new THREE.BoxGeometry(0.014, H - 0.06, w * 0.8), red, m(-0.135 + k * 0.054, H / 2 - 0.005, zf));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add(new RoundedBoxGeometry(0.03, H, 0.03, 1, 0.006), red, mat4([sx * (S / 2 - 0.015), H / 2, sz * (S / 2 - 0.015)]));
  kit.add(new THREE.BoxGeometry(S - 0.02, 0.008, S - 0.02), red, mat4([0, 0.008, 0]));
  kit.build(g);

  const cover = paper('#ffffff', { map: makePrintTexture(), roughness: 0.6 });
  const inside = S / 2 - w;
  const floor = 0.012;
  // Records (31.5 cm sleeves) leaning towards -x, the first against the wall of the crate.
  const recordColors = ['#2f4b7c', '#c8463c', '#e2a33b', '#3f8f8b', '#6b4a8c', '#1f2a36', '#d9786a', '#5f8a3a', '#f4f1ea', '#24506e', '#b8862b', '#8a3b52', '#3a78c2', '#ef8a3c'];
  const L = 0.315;
  const tilt = 0.15;
  const x0 = -inside + L * Math.sin(tilt) + 0.002;
  const records = recordColors.map((color, i) => {
    const xb = x0 + i * 0.0042;
    return { matrix: mat4([xb - (L / 2) * Math.sin(tilt), floor + (L / 2) * Math.cos(tilt), 0], [0, 0, tilt]), color };
  });
  g.add(instanced(new THREE.BoxGeometry(0.004, L, L), cover, records));
  // Comics leaning towards +x, the last against the front wall of the crate.
  const comicColors = ['#f0c23b', '#d94b3d', '#3a78c2', '#4f9a4a', '#ef8a3c', '#7a4fa0', '#e85d75', '#2bb3a3', '#f6ead0', '#c8463c'];
  const CH = 0.26;
  const ctilt = 0.22;
  const xl = inside - CH * Math.sin(ctilt) - 0.0015;
  const comics = comicColors.map((color, i) => {
    const xb = xl - (comicColors.length - 1 - i) * 0.0032;
    return { matrix: mat4([xb + (CH / 2) * Math.sin(ctilt), floor + (CH / 2) * Math.cos(ctilt), 0.03 + (i % 3) * 0.006], [0, 0, -ctilt]), color };
  });
  g.add(instanced(new THREE.BoxGeometry(0.003, CH, 0.17), cover, comics));
  return footprint(g);
}

// Library books dumped in a stack on the floor by the bed, each a little askew.
function bookStack(books) {
  const list = [
    [0.035, 0.27, 0.2, '#2f4b7c', 0.0, 0.0, 0.3],
    [0.025, 0.25, 0.18, '#c8463c', 0.012, -0.008, 0.45],
    [0.03, 0.23, 0.17, '#5f8a3a', -0.006, 0.01, 0.2],
    [0.02, 0.24, 0.165, '#e2a33b', 0.004, -0.004, 0.55],
    [0.028, 0.2, 0.15, '#6b4a8c', -0.01, 0.006, 0.35],
  ];
  const cx = 0.88;
  const cz = -1.6;
  let y = 0;
  for (const [t, h, d, color, dx, dz, yaw] of list) {
    books.add(mat4([cx + dx, y + t / 2, cz + dz], [0, yaw, Math.PI / 2, 'YXZ']), [t, h, d], color);
    y += t;
  }
  return new THREE.Box3(new THREE.Vector3(cx - 0.17, 0, cz - 0.17), new THREE.Vector3(cx + 0.17, y, cz + 0.17));
}

// A child's plain velcro sneaker (no stripes): a white rubber sole, a canvas upper with the
// foot opening at the back, a padded collar, a tongue and two hook-and-loop straps. Built
// with the toe towards +x and the sole on y = 0.
const SHOE = { L: 0.2, W: 0.075, sole: 0.022 };
// px runs along the shoe from -1 (heel) to +1 (toe).
const shoeWidth = (px) => SHOE.W * (0.86 + 0.14 * px);
// Height of the upper's ridge above the sole: tallest at the ankle, square at the heel,
// rounding down to the toe.
const shoeHeight = (px) => 1.5 * (0.034 + 0.05 * ((1 - px) / 2) ** 0.9) * Math.sqrt(Math.max(0, px < 0 ? 1 - px ** 8 : 1 - px * px));
// Half-width of the upper's cross-section at px.
const shoeHalf = (px) => (shoeWidth(px) / 2) * 0.96 * Math.sqrt(Math.max(0, 1 - px * px));
// Point on the upper's surface at px and angle a round its cross-section (0 = on top).
const shoeSurface = (px, a, off = 0) => [
  px * (SHOE.L / 2) * 0.95,
  SHOE.sole - 0.004 + Math.max(0, Math.cos(a)) ** 0.75 * shoeHeight(px) + off * Math.cos(a),
  Math.sin(a) * (shoeHalf(px) + off),
];

function sneaker() {
  const { L, W, sole } = SHOE;
  const g = new THREE.Group();
  const kit = new Kit();
  const rubber = plastic('#f2efe8', { roughness: 0.6 });
  const canvas = fabric('#3a6fb5', { repeat: [6, 3], roughness: 1.1, sheenColor: '#a9c3ea' });
  // The straps are the upper's canvas, standing a little proud of it.
  const strapMat = fabric('#3a6fb5', { repeat: [1, 4], roughness: 1.05, sheenColor: '#a9c3ea', side: THREE.DoubleSide });
  // Sole: the footprint outline extruded upwards with rounded edges.
  const outline = new THREE.Shape();
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const p = [(L / 2) * Math.cos(a), (shoeWidth(Math.cos(a)) / 2) * Math.sin(a)];
    if (k === 0) outline.moveTo(...p);
    else outline.lineTo(...p);
  }
  const soleGeo = new THREE.ExtrudeGeometry(outline, { depth: sole - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2, curveSegments: 4 });
  soleGeo.rotateX(-Math.PI / 2);
  soleGeo.translate(0, 0.004, 0);
  kit.add(soleGeo, rubber);

  // Upper: a sphere stretched over the sole, high at the heel and low at the toe, with a
  // dark pit where the foot goes in (marked by vertex colour).
  const up = new THREE.SphereGeometry(1, 40, 20);
  const pos = up.attributes.position;
  const colors = [];
  const open = { x: -0.05, rx: 0.028, rz: 0.019 };
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const ring = Math.max(1e-4, Math.sqrt(Math.max(0, 1 - px * px)));
    const a = Math.atan2(pos.getZ(i) / ring, pos.getY(i) / ring);
    let [x, y, z] = shoeSurface(px, a);
    // The underside tucks into the sole.
    if (Math.cos(a) < 0) y = sole - 0.004 + Math.cos(a) * 0.004;
    const e = ((x - open.x) / open.rx) ** 2 + (z / open.rz) ** 2;
    let dark = 0;
    if (Math.cos(a) > 0 && e < 1) {
      y -= 0.026 * (1 - e) ** 0.5;
      dark = 1 - e;
    }
    pos.setXYZ(i, x, y, z);
    const c = 1 - 0.8 * Math.min(1, dark * 2.5);
    colors.push(c, c, c);
  }
  up.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  smoothNormals(up);
  const upper = new THREE.Mesh(up, fabric('#3a6fb5', { repeat: [6, 3], roughness: 1.1, sheenColor: '#a9c3ea', vertexColors: true }));
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Padded collar round the opening (following the ridge from heel to instep) and a tongue
  // in front of it.
  const ridge = (x) => shoeSurface(x / ((L / 2) * 0.95), 0)[1];
  const collar = [];
  for (let k = 0; k <= 32; k++) {
    const t = (k / 32) * Math.PI * 2;
    const x = open.x + Math.cos(t) * open.rx;
    const z = Math.sin(t) * open.rz;
    const px = x / ((L / 2) * 0.95);
    const across = Math.asin(Math.max(-1, Math.min(1, z / Math.max(1e-3, shoeHalf(px)))));
    collar.push([x, shoeSurface(px, across)[1] + 0.002, z]);
  }
  kit.tube(collar, 0.005, canvas, { segments: 48, radial: 8, closed: true });
  kit.add(new RoundedBoxGeometry(0.026, 0.008, 0.028, 2, 0.003), canvas, mat4([open.x + open.rx + 0.006, ridge(open.x + open.rx + 0.006) + 0.002, 0], [0, 0, -0.3]));
  kit.build(g);

  // Two narrow straps over the instep: ribbons that follow the upper's cross-section.
  for (const sx of [0.012, 0.04]) {
    const px = sx / ((L / 2) * 0.95);
    const pts = [];
    for (let k = 0; k <= 16; k++) pts.push(shoeSurface(px, -Math.PI / 2 + (k / 16) * Math.PI, 0.0025));
    const ribbon = new THREE.PlaneGeometry(0.012, 1, 1, 16);
    const rp = ribbon.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const k = Math.round((rp.getY(i) + 0.5) * 16);
      rp.setXYZ(i, sx + rp.getX(i), pts[k][1], pts[k][2]);
    }
    ribbon.computeVertexNormals();
    const strap = new THREE.Mesh(ribbon, strapMat);
    strap.castShadow = true;
    strap.receiveShadow = true;
    g.add(strap);
  }
  return g;
}

// Rests an object on the floor by its lowest point.
function restOnFloor(obj) {
  obj.updateMatrixWorld(true);
  obj.position.y -= new THREE.Box3().setFromObject(obj, true).min.y;
}

function sneakers(scene) {
  const a = sneaker();
  a.position.set(0.72, 0, -0.78);
  a.rotation.y = 2.4;
  scene.add(a);
  // The other one kicked off and lying on its side.
  const b = sneaker();
  b.position.set(0.95, 0, -0.55);
  b.rotation.set(1.42, -0.6, 0, 'YXZ');
  scene.add(b);
  restOnFloor(b);
}

export function buildFloorClutter(scene, books) {
  const footprints = [backpack(scene), wasteBasket(scene), milkCrate(scene), bookStack(books), buildLaundryBasket(scene)];
  sneakers(scene);
  return footprints;
}
