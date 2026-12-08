// Toys and wall decor, all original designs built from simple three.js shapes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addMesh, addBox, addRod, quiltTopAt } from './furniture.js';
import { makeBlockFaceTexture, makePosterTexture, makeStripeTexture } from './textures.js';
import { plastic, metal, wood, paint, fabric, paper, WOOD_LIGHT, WOOD_MID, WOOD_DARK } from './materials.js';

const FLOOR = 0.005; // just above the rug

// Painted or moulded toy surfaces.
function std(color, extra = {}) {
  return plastic(color, { roughness: 0.5, ...extra });
}

const silver = metal('#b9c0c6', { roughness: 0.6 });
const black = std('#1d1d1f', { roughness: 0.3 });
const toyWood = wood(WOOD_LIGHT);

// Wooden alphabet blocks: a small stack and a few scattered ones.
function buildBlocks(scene) {
  const S = 0.05;
  const geo = new RoundedBoxGeometry(S, S, S, 2, 0.004);
  const faces = [
    ['#d94b3d', '#fff4dc'],
    ['#3a6fb5', '#fff4dc'],
    ['#f0c23b', '#7a3b1d'],
    ['#4f9a4a', '#fff4dc'],
    ['#f6ead0', '#d94b3d'],
    ['#ef8a3c', '#fff4dc'],
  ];
  const letters = ['ABCDEF', 'GHJKLM', 'NPQRST', 'UVWXYZ', 'OBSTKA', 'MERILY'];
  const mats = letters.map((set, b) =>
    [...set].map((ch, i) => {
      const [bg, fg] = faces[(i + b) % faces.length];
      return paint('#ffffff', { map: makeBlockFaceTexture(ch, bg, fg), repeat: 0.1, roughness: 1.4 });
    }),
  );
  const place = [
    [-0.55, 0, 1.12, 0.2],
    [-0.55, 1, 1.12, -0.15],
    [-0.55, 2, 1.12, 0.35],
    [-0.42, 0, 1.24, 0.6],
    [-0.7, 0, 1.28, -0.4],
    [-0.38, 0, 1.06, 1.1],
  ];
  place.forEach(([x, level, z, rot], i) => {
    const b = addMesh(scene, geo, mats[i], x + level * 0.004, FLOOR + S / 2 + level * S, z, {});
    b.rotation.y = rot;
  });
}

// Oval track with rails and sleepers, and a small engine pulling a tender and a wagon.
function buildTrain(scene) {
  const c = new THREE.Vector3(0.3, FLOOR, 0.62);
  const A = 0.42;
  const B = 0.26;
  const ellipse = (a, b) => {
    const pts = [];
    for (let i = 0; i < 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(c.x + Math.cos(t) * a, c.y + 0.008, c.z + Math.sin(t) * b));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  };
  const gauge = 0.0175;
  for (const off of [-gauge, gauge]) {
    addMesh(scene, new THREE.TubeGeometry(ellipse(A + off, B + off), 240, 0.0025, 6, true), silver, 0, 0, 0, { cast: false });
  }
  const centre = ellipse(A, B);
  const N = 54;
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.005, 0.06), wood(WOOD_DARK), N);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const p = centre.getPointAt(u);
    const t = centre.getTangentAt(u);
    q.setFromAxisAngle(up, Math.atan2(-t.z, t.x));
    p.y = FLOOR + 0.0025;
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    sleepers.setMatrixAt(i, m);
  }
  sleepers.receiveShadow = true;
  scene.add(sleepers);

  const green = std('#2f7d4f', { roughness: 0.35 });
  const red = std('#c8463c', { roughness: 0.4 });
  const gold = metal('#d9b24a', { roughness: 0.6 });
  const blue = std('#2f5d9c', { roughness: 0.4 });
  const yellow = std('#f0c23b', { roughness: 0.45 });
  const wheelGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16);
  const wheels = (g, xs) => {
    for (const x of xs) {
      for (const side of [-1, 1]) {
        const w = addMesh(g, wheelGeo, red, x, 0.012, side * 0.024, {});
        w.rotation.x = Math.PI / 2;
      }
    }
  };
  const onTrack = (g, u) => {
    const p = centre.getPointAt(u);
    const t = centre.getTangentAt(u);
    g.position.set(p.x, FLOOR + 0.008, p.z);
    g.rotation.y = Math.atan2(-t.z, t.x);
    scene.add(g);
  };

  // Engine: chassis, boiler, cab, chimney, dome and cowcatcher.
  const engine = new THREE.Group();
  addBox(engine, 0.13, 0.014, 0.048, black, 0, 0.022, 0);
  wheels(engine, [-0.04, 0.0, 0.04]);
  const boiler = addMesh(engine, new THREE.CylinderGeometry(0.022, 0.022, 0.08, 20), green, 0.025, 0.05, 0);
  boiler.rotation.z = Math.PI / 2;
  for (const x of [0.0, 0.05]) {
    const band = addMesh(engine, new THREE.CylinderGeometry(0.0232, 0.0232, 0.005, 20), gold, x, 0.05, 0);
    band.rotation.z = Math.PI / 2;
  }
  addBox(engine, 0.045, 0.06, 0.05, green, -0.04, 0.06, 0);
  addBox(engine, 0.055, 0.008, 0.06, red, -0.04, 0.094, 0);
  addBox(engine, 0.002, 0.022, 0.03, std('#cfe6f5', { roughness: 0.1 }), -0.017, 0.072, 0, { cast: false });
  addMesh(engine, new THREE.CylinderGeometry(0.011, 0.007, 0.03, 14), black, 0.052, 0.085, 0);
  addMesh(engine, new THREE.SphereGeometry(0.01, 12, 8), gold, 0.02, 0.072, 0);
  const catcher = addMesh(engine, new THREE.ConeGeometry(0.024, 0.025, 4), red, 0.074, 0.022, 0);
  catcher.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  onTrack(engine, 0.3);

  const tender = new THREE.Group();
  addBox(tender, 0.07, 0.012, 0.046, black, 0, 0.022, 0);
  wheels(tender, [-0.02, 0.02]);
  addBox(tender, 0.065, 0.035, 0.05, blue, 0, 0.045, 0);
  addBox(tender, 0.055, 0.008, 0.04, std('#2a2522', { roughness: 0.9 }), 0, 0.064, 0);
  onTrack(tender, 0.3 - 0.052);

  const wagon = new THREE.Group();
  addBox(wagon, 0.08, 0.012, 0.046, black, 0, 0.022, 0);
  wheels(wagon, [-0.025, 0.025]);
  addBox(wagon, 0.08, 0.006, 0.05, yellow, 0, 0.031, 0);
  for (const s of [-1, 1]) {
    addBox(wagon, 0.08, 0.025, 0.004, yellow, 0, 0.045, s * 0.023);
    addBox(wagon, 0.004, 0.025, 0.05, yellow, s * 0.038, 0.045, 0);
  }
  addMesh(wagon, new THREE.SphereGeometry(0.012, 12, 8), red, -0.015, 0.045, 0);
  addMesh(wagon, new THREE.SphereGeometry(0.012, 12, 8), blue, 0.012, 0.045, 0.006);
  onTrack(wagon, 0.3 - 0.11);
}

// Striped spinning top lying on its side on the floor, resting on tip and rim.
function buildTop(scene) {
  const profile = [
    [0, 0], [0.006, 0.004], [0.02, 0.016], [0.034, 0.03], [0.041, 0.04],
    [0.038, 0.05], [0.02, 0.056], [0.007, 0.058], [0.006, 0.082], [0.0, 0.084],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tex = makeStripeTexture(['#f0c23b', '#d94b3d', '#3a6fb5', '#f6ead0', '#4f9a4a', '#d94b3d', '#7a3b1d']);
  const top = addMesh(scene, new THREE.LatheGeometry(profile, 32), paint('#ffffff', { map: tex, repeat: 0.2, roughness: 0.8, clearcoat: 0.5, clearcoatRoughness: 0.15 }), 1.0, FLOOR, 1.58, {});
  top.rotation.set(0, 0.6, Math.PI / 4, 'YXZ');
}

// Boxy tin robot in mint and orange with silver limbs, standing on the toy chest.
function buildRobot(scene) {
  const g = new THREE.Group();
  g.position.set(1.48, 0.48, -0.14);
  g.rotation.y = -0.75;
  // Lacquered tin.
  const mint = std('#7fc8b2', { metalness: 0.45, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const orange = std('#ef8a3c', { metalness: 0.3, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  for (const x of [-0.03, 0.03]) {
    addMesh(g, new RoundedBoxGeometry(0.05, 0.025, 0.07, 2, 0.006), orange, x, 0.0125, 0.008);
    addBox(g, 0.03, 0.06, 0.03, silver, x, 0.055, 0);
  }
  addMesh(g, new RoundedBoxGeometry(0.115, 0.11, 0.072, 3, 0.012), mint, 0, 0.14, 0);
  addBox(g, 0.064, 0.048, 0.006, std('#29323a', { roughness: 0.3 }), 0, 0.15, 0.036);
  [['#e94b3c', -0.018], ['#f0c23b', 0], ['#5ad16d', 0.018]].forEach(([col, x]) => {
    addMesh(g, new THREE.SphereGeometry(0.006, 10, 8), std(col, { emissive: col, emissiveIntensity: 0.4 }), x, 0.162, 0.04, { cast: false });
  });
  const dial = addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.004, 16), silver, 0, 0.138, 0.04, { cast: false });
  dial.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.SphereGeometry(0.014, 12, 10), orange, s * 0.062, 0.178, 0);
    addRod(g, [s * 0.066, 0.175, 0], [s * 0.085, 0.105, 0.012], 0.01, silver);
    const claw = addMesh(g, new THREE.TorusGeometry(0.012, 0.004, 8, 16, Math.PI * 1.4), orange, s * 0.087, 0.09, 0.014);
    claw.rotation.set(0, Math.PI / 2, Math.PI * 0.8);
  }
  addMesh(g, new THREE.CylinderGeometry(0.016, 0.016, 0.016, 16), silver, 0, 0.202, 0);
  addMesh(g, new RoundedBoxGeometry(0.092, 0.07, 0.07, 3, 0.012), mint, 0, 0.245, 0);
  for (const x of [-0.021, 0.021]) {
    const eye = addMesh(g, new THREE.CylinderGeometry(0.013, 0.013, 0.006, 20), std('#f6e27a', { emissive: '#f6d25a', emissiveIntensity: 0.25 }), x, 0.255, 0.035, { cast: false });
    eye.rotation.x = Math.PI / 2;
    addMesh(g, new THREE.SphereGeometry(0.005, 10, 8), black, x, 0.255, 0.039, { cast: false });
  }
  addBox(g, 0.042, 0.012, 0.005, silver, 0, 0.226, 0.035, { cast: false });
  for (const s of [-1, 1]) {
    const ear = addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16), orange, s * 0.051, 0.25, 0);
    ear.rotation.z = Math.PI / 2;
  }
  addRod(g, [0, 0.28, 0], [0, 0.315, 0], 0.003, silver);
  addMesh(g, new THREE.SphereGeometry(0.009, 12, 8), std('#e94b3c', { emissive: '#e94b3c', emissiveIntensity: 0.3 }), 0, 0.32, 0);
  scene.add(g);
}

// Plush whale with a pale belly, flippers and a forked tail, sitting on the bed.
function buildWhale(scene) {
  const g = new THREE.Group();
  // Sitting on the quilt, sunk a few millimetres into it.
  g.position.set(1.42, quiltTopAt(1.42, -1.72) - 0.004, -1.72);
  g.rotation.y = 0.5;
  const plush = fabric('#5b86b8', { repeat: 5, roughness: 1.4, sheenColor: '#b9cfe8' });
  const belly = fabric('#eef1f2', { repeat: 5, roughness: 1.4 });
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const body = addMesh(g, ball, plush, 0, 0.07, 0);
  body.scale.set(0.105, 0.075, 0.16);
  const under = addMesh(g, ball, belly, 0, 0.058, 0.02);
  under.scale.set(0.09, 0.058, 0.14);
  const stem = addMesh(g, ball, plush, 0, 0.08, -0.16);
  stem.scale.set(0.04, 0.035, 0.07);
  for (const s of [-1, 1]) {
    const fluke = addMesh(g, ball, plush, s * 0.045, 0.1, -0.215);
    fluke.scale.set(0.055, 0.012, 0.03);
    fluke.rotation.y = s * 0.5;
    const fin = addMesh(g, ball, plush, s * 0.095, 0.035, 0.04);
    fin.scale.set(0.05, 0.01, 0.028);
    fin.rotation.set(0, -s * 0.6, s * 0.4);
    addMesh(g, new THREE.SphereGeometry(0.008, 10, 8), black, s * 0.065, 0.085, 0.11, { cast: false });
  }
  scene.add(g);
}

// Toy xylophone: tapered wooden frame, eight rainbow bars and two mallets.
function buildXylophone(scene) {
  const g = new THREE.Group();
  g.position.set(0.5, FLOOR, 1.22);
  g.rotation.y = -0.25;
  const n = 8;
  const pitch = 0.038;
  const len = (i) => 0.17 - i * 0.011;
  const x0 = -((n - 1) * pitch) / 2;
  for (const s of [-1, 1]) {
    addRod(g, [x0 - 0.03, 0.012, s * (len(0) / 2 - 0.02)], [-x0 + 0.03, 0.012, s * (len(n - 1) / 2 - 0.02)], 0.012, toyWood);
  }
  const colors = ['#d94b3d', '#ef8a3c', '#f0c23b', '#7cbf4a', '#3f8f8b', '#3a6fb5', '#6b4a8c', '#d9786a'];
  colors.forEach((col, i) => {
    const x = x0 + i * pitch;
    addBox(g, 0.03, 0.008, len(i), metal(col, { roughness: 0.55 }), x, 0.028, 0);
    for (const s of [-1, 1]) addMesh(g, new THREE.SphereGeometry(0.003, 8, 6), silver, x, 0.033, s * (len(i) / 2 - 0.02), { cast: false });
  });
  for (const [x, z, r] of [[0.05, 0.14, 0.3], [0.13, 0.12, -0.2]]) {
    const m = new THREE.Group();
    m.position.set(x, 0.006, z);
    m.rotation.y = r;
    addRod(m, [-0.08, 0, 0], [0.06, 0, 0], 0.004, toyWood);
    addMesh(m, new THREE.SphereGeometry(0.012, 12, 10), std('#d94b3d'), 0.07, 0.006, 0);
    g.add(m);
  }
  scene.add(g);
}

// Paper kite pinned to the right wall, with a curly tail of bows.
function buildKite(scene) {
  const g = new THREE.Group();
  g.position.set(2.2 - 0.012, 1.72, 0.32);
  g.rotation.set(0, -Math.PI / 2, 0);
  const inner = new THREE.Group();
  inner.rotation.z = 0.18;
  g.add(inner);
  const top = [0, 0.3];
  const right = [0.2, 0.07];
  const bottom = [0, -0.3];
  const left = [-0.2, 0.07];
  const mid = [0, 0.07];
  const tri = (a, b, col) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...mid, 0, ...a, 0, ...b, 0], 3));
    // UVs in metres for the paper grain.
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([...mid, ...a, ...b], 2));
    geo.computeVertexNormals();
    return addMesh(inner, geo, paper(col, { repeat: 3, side: THREE.DoubleSide }), 0, 0, 0.004, {});
  };
  tri(top, left, '#e0533f');
  tri(right, top, '#f2c94c');
  tri(bottom, right, '#3a78c2');
  tri(left, bottom, '#f6efe0');
  const spar = wood(WOOD_MID);
  addBox(inner, 0.008, 0.6, 0.006, spar, 0, 0, 0.009);
  addBox(inner, 0.4, 0.008, 0.006, spar, 0, 0.07, 0.009);
  addMesh(inner, new THREE.SphereGeometry(0.01, 10, 8), std('#d94b3d'), 0, 0.29, 0.016);
  // Tail: a soft S-curve down the wall with small bows.
  const tail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.3, 0.006),
    new THREE.Vector3(0.06, -0.42, 0.01),
    new THREE.Vector3(-0.04, -0.58, 0.012),
    new THREE.Vector3(0.05, -0.74, 0.012),
    new THREE.Vector3(0.0, -0.86, 0.01),
  ]);
  addMesh(inner, new THREE.TubeGeometry(tail, 48, 0.0022, 5, false), fabric('#f6efe0', { repeat: [30, 1] }), 0, 0, 0, {});
  const bowCols = ['#e0533f', '#3a78c2', '#f2c94c', '#e0533f'];
  [0.22, 0.45, 0.68, 0.9].forEach((u, i) => {
    const p = tail.getPointAt(u);
    for (const s of [-1, 1]) {
      const wing = addMesh(inner, new THREE.ConeGeometry(0.018, 0.035, 3), fabric(bowCols[i], { repeat: 1 }), p.x + s * 0.016, p.y, p.z + 0.004, {});
      wing.rotation.z = s * Math.PI / 2;
      wing.scale.z = 0.3;
    }
  });
  scene.add(g);
}

// Framed poster on the back wall between the bookshelf and the bed.
function buildPoster(scene) {
  const g = new THREE.Group();
  g.position.set(0.05, 1.45, -2.5);
  const W = 0.48;
  const H = 0.672;
  const f = 0.025;
  const frame = wood([0.32, 0.22, 0.16]);
  addBox(g, W + 2 * f, f, 0.02, frame, 0, H / 2 + f / 2, 0.01);
  addBox(g, W + 2 * f, f, 0.02, frame, 0, -H / 2 - f / 2, 0.01);
  addBox(g, f, H, 0.02, frame, -W / 2 - f / 2, 0, 0.01);
  addBox(g, f, H, 0.02, frame, W / 2 + f / 2, 0, 0.01);
  addMesh(g, new THREE.PlaneGeometry(W, H), paper('#ffffff', { map: makePosterTexture(), roughness: 0.6 }), 0, 0, 0.008, { cast: false });
  scene.add(g);
}

export function buildToys(scene) {
  buildBlocks(scene);
  buildTrain(scene);
  buildTop(scene);
  buildRobot(scene);
  buildWhale(scene);
  buildXylophone(scene);
  buildKite(scene);
  buildPoster(scene);
}
