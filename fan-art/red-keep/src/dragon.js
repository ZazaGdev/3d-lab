// One dragon of our own design, frozen mid-flight a little above the tall towers and out over
// the bay: a bronze-green body with a paler belly, a long S-curved neck, a horned head, a ridge
// of spines, two hind legs tucked under, a long tail curving behind and two big bat-like wings
// spread wide (arm and finger bones with amber membrane between, the trailing edge scalloped
// between the fingers). Banking and gliding, completely still.
// Built from code geometry (a swept tube for the body, custom triangles for the membranes,
// cones, rods and ellipsoids), merged by material, drawn through the pixel pass like the island.
// Modelled in its own frame (forward +x, up +y, right wing +z) and posed by one matrix.
import * as THREE from 'three';
import { PAL, mat, mapMat, mapMatTwoSided } from './palette.js';
import { scaleTexture, bellyTexture, membraneTexture, membraneDarkTexture, membraneLightTexture } from './pixels-dragon.js';
import { Batch } from './batch.js';

// Where it hangs (island units, the tall group's tops are at about y 12.8) and how it is
// turned: heading in degrees (forward = cos, 0, -sin), roll (negative lifts the right wing),
// pitch (negative dips the nose).
export const DRAGON = { at: [-14.6, 11.0, 0.8], yaw: 200, roll: -14, pitch: -6, scale: 0.95 };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const ONE = V(1, 1, 1);
const SPHERE = new THREE.SphereGeometry(1, 10, 7);

// The centre line from the tail tip to the head's neck end: x, y, z and the body's radius.
const SPINE = [
  [-4.3, 0.5, -1.3, 0.04],
  [-3.5, 0.15, -1.0, 0.09],
  [-2.8, -0.1, -0.65, 0.17],
  [-2.0, -0.15, -0.25, 0.26],
  [-1.0, -0.05, 0.0, 0.36],
  [0.0, 0.08, 0.0, 0.45],
  [0.8, 0.25, 0.0, 0.4],
  [1.35, 0.75, 0.08, 0.29],
  [1.6, 1.3, 0.1, 0.23],
  [2.0, 1.65, 0.0, 0.2],
  [2.55, 1.62, -0.08, 0.2],
];

// Adds shapes to a batch through the pose matrix.
function makeKit(batch, pose) {
  // `uv` is Batch's mode: 'world' makes the UVs from the final position, 'keep' leaves the
  // geometry's own (the body tube and the membranes bring theirs).
  const put = (geometry, material, local, uv = 'world') => {
    batch.add(geometry, material, new THREE.Matrix4().multiplyMatrices(pose, local), uv);
    geometry.dispose();
  };
  const between = (a, b) => b.clone().sub(a);
  return {
    put,
    // A tapering rod from a to b (radius r0 at a, r1 at b).
    rod(a, b, r0, r1, material, seg = 6) {
      const dir = between(a, b);
      const len = dir.length();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
      put(new THREE.CylinderGeometry(r1, r0, len, seg, 1), material, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, ONE));
    },
    // A cone standing on `base` and pointing along `dir`.
    cone(base, dir, len, r, material, seg = 5) {
      const d = dir.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
      put(new THREE.ConeGeometry(r, len, seg, 1), material, new THREE.Matrix4().compose(base.clone().addScaledVector(d, len / 2), q, ONE));
    },
    // An ellipsoid with half-sizes `s`, tilted about z by rz.
    blob(c, s, material, rz = 0) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz));
      put(SPHERE.clone(), material, new THREE.Matrix4().compose(c, q, s));
    },
  };
}

// The body: a swept tube along the spine with a radius per control point, its underside in
// the belly's pale colour, and a ridge of backward-leaning spines along the back.
function body(kit, mats) {
  const curve = new THREE.CatmullRomCurve3(SPINE.map((p) => V(p[0], p[1], p[2])), false, 'centripetal');
  const N = 90;
  const SEG = 10;
  const frames = curve.computeFrenetFrames(N, false);
  const cum = [0];
  for (let k = 1; k < SPINE.length; k++) cum.push(cum[k - 1] + V(...SPINE[k]).distanceTo(V(...SPINE[k - 1])));
  const radiusAt = (u) => {
    const f = u * cum[cum.length - 1];
    let k = 0;
    while (k < cum.length - 2 && f > cum[k + 1]) k++;
    const t = THREE.MathUtils.clamp((f - cum[k]) / (cum[k + 1] - cum[k]), 0, 1);
    return THREE.MathUtils.lerp(SPINE[k][3], SPINE[k + 1][3], t * t * (3 - 2 * t));
  };
  // Each ring starts at its lowest point (the belly's middle), so the texture's one seam, where
  // the last column meets the first, sits under the belly. UVs are in world units: u along the
  // spine, v round the ring (angle times radius), so the scales keep one size down the body.
  const pos = [];
  const nor = [];
  const uvs = [];
  const centres = [];
  const COLS = SEG + 1;
  let run = 0;
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    const r = radiusAt(i / N);
    if (i > 0) run += p.distanceTo(centres[i - 1].p);
    const nn = frames.normals[i];
    const bb = frames.binormals[i];
    const a0 = Math.atan2(-bb.y, -nn.y);
    centres.push({ p, r, t: frames.tangents[i], nn, bb, a0 });
    for (let j = 0; j <= SEG; j++) {
      const a = a0 + (j / SEG) * Math.PI * 2;
      const d = nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(bb, Math.sin(a));
      pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r);
      nor.push(d.x, d.y, d.z);
      uvs.push(run * DRAGON.scale, (j / SEG) * Math.PI * 2 * r * DRAGON.scale);
    }
  }
  const upper = [];
  const lower = [];
  for (let i = 0; i < N; i++) {
    const { nn, bb, a0 } = centres[i];
    for (let j = 0; j < SEG; j++) {
      const a = i * COLS + j;
      const b = a + 1;
      const c = (i + 1) * COLS + j;
      const d = c + 1;
      const mid = a0 + ((j + 0.5) / SEG) * Math.PI * 2;
      const dy = nn.y * Math.cos(mid) + bb.y * Math.sin(mid);
      (dy < -0.35 ? lower : upper).push(a, b, c, b, d, c);
    }
  }
  const part = (index) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    return g;
  };
  kit.put(part(upper), mats.body, new THREE.Matrix4(), 'keep');
  kit.put(part(lower), mats.belly, new THREE.Matrix4(), 'keep');
  // The ridge: cones leaning back along the dorsal line, biggest over the shoulders and neck.
  for (let i = 4; i < N - 12; i += 3) {
    const { p, r, t } = centres[i];
    const up = UP.clone().addScaledVector(t, -UP.dot(t)).normalize();
    const dir = up.clone().multiplyScalar(0.9).addScaledVector(t, -0.5);
    kit.cone(p.clone().addScaledVector(up, r * 0.88), dir, 0.14 + r * 0.6, 0.035 + r * 0.2, mats.ridge);
  }
}

// The head: skull, snout, lower jaw, two swept horns, a cheek spike and two eyes.
function head(kit, mats) {
  kit.blob(V(2.95, 1.62, -0.08), V(0.44, 0.28, 0.28), mats.body);
  kit.blob(V(3.45, 1.5, -0.08), V(0.46, 0.16, 0.19), mats.body, -0.12);
  kit.blob(V(3.38, 1.34, -0.08), V(0.4, 0.09, 0.15), mats.belly, -0.1);
  for (const s of [1, -1]) {
    kit.cone(V(2.85, 1.84, -0.08 + s * 0.15), V(-0.85, 0.5, s * 0.35), 0.78, 0.1, mats.horn);
    kit.cone(V(3.02, 1.74, -0.08 + s * 0.25), V(-0.4, 0.2, s * 0.9), 0.38, 0.065, mats.horn);
    kit.blob(V(3.17, 1.72, -0.08 + s * 0.2), V(0.06, 0.06, 0.06), mats.eye);
  }
}

// Two hind legs tucked under the body: a haunch, thigh, shin folded forward and clawed toes.
function legs(kit, mats) {
  for (const s of [1, -1]) {
    kit.blob(V(-1.1, -0.12, s * 0.3), V(0.36, 0.3, 0.2), mats.body);
    const knee = V(-1.5, -0.55, s * 0.4);
    const ankle = V(-0.7, -0.75, s * 0.36);
    kit.rod(V(-0.95, -0.05, s * 0.28), knee, 0.17, 0.12, mats.body, 7);
    kit.rod(knee, ankle, 0.12, 0.07, mats.body, 7);
    const toe = V(-0.4, -0.85, s * 0.36);
    kit.rod(ankle, toe, 0.07, 0.06, mats.body, 6);
    for (const dz of [-0.09, 0, 0.09]) kit.cone(toe.clone().add(V(0, 0, dz)), V(1, -0.4, dz * 2), 0.2, 0.035, mats.horn);
  }
}

// One wing, `side` +1 right, -1 left: the arm (shoulder, elbow, wrist), four finger bones
// fanning back from the wrist, a fifth edge down to the hip, membrane in strips between them
// with the trailing edge scalloped, and a small thumb claw at the wrist.
function wing(kit, side, mats) {
  const P = (x, y, z) => V(x, y, z * side);
  const shoulder = P(0.5, 0.3, 0.2);
  const elbow = P(0.9, 0.62, 1.2);
  const wrist = P(0.55, 0.5, 2.3);
  const ends = [P(0.05, 0.28, 3.5), P(-1.0, 0.1, 3.2), P(-1.95, -0.06, 2.55), P(-2.45, -0.22, 1.6), P(-1.15, -0.02, 0.3)];
  const U = 3;
  // Each edge from the wrist: points along it, bowed up a little so the sheet has some camber.
  const rays = ends.map((end, k) => {
    const bow = k === ends.length - 1 ? 0.05 : 0.16;
    return Array.from({ length: U + 1 }, (_, u) => wrist.clone().lerp(end, u / U).add(V(0, bow * Math.sin((Math.PI * u) / U), 0)));
  });
  // The membrane in three tones: darker by the body, amber and a lighter amber in strips
  // between alternate fingers. UVs are in world units. In a strip between two fingers u is the
  // distance from the wrist and v runs from the first finger (0) to the next (one texture
  // period), so the texture's vein row follows the fingers; the arm and hip sheets are planar.
  const sc = DRAGON.scale;
  const flat2 = (p) => [p.x * sc, p.z * side * sc];
  const sheets = [[], [], []];
  const wristZ = wrist.z * side;
  const angle = (p) => {
    const dx = p.x - wrist.x;
    const dz = p.z * side - wristZ;
    return dx === 0 && dz === 0 ? null : (Math.atan2(dz, dx) + Math.PI * 2) % (Math.PI * 2);
  };
  sheets[0].push([[shoulder, ...flat2(shoulder)], [elbow, ...flat2(elbow)], [wrist, ...flat2(wrist)]]);
  sheets[0].push([[shoulder, ...flat2(shoulder)], [wrist, ...flat2(wrist)], [ends[4], ...flat2(ends[4])]]);
  for (let r = 0; r < rays.length - 1; r++) {
    const A = rays[r];
    const B = rays[r + 1];
    const a0 = angle(ends[r]);
    const a1 = angle(ends[r + 1]);
    const polar = (p) => {
      const a = angle(p);
      return [p, Math.hypot(p.x - wrist.x, p.z - wrist.z) * sc, (a === null ? 0.5 : (a - a0) / (a1 - a0)) * 1.6 * sc];
    };
    const tris = sheets[1 + (r % 2)];
    const add = (a, b, c) => tris.push([polar(a), polar(b), polar(c)]);
    for (let k = 1; k < U - 1; k++) {
      add(A[k], B[k], A[k + 1]);
      add(B[k], B[k + 1], A[k + 1]);
    }
    add(wrist, B[1], A[1]);
    const outer = A[U].clone().add(B[U]).multiplyScalar(0.5).lerp(A[U - 1].clone().add(B[U - 1]).multiplyScalar(0.5), 0.38);
    add(A[U - 1], A[U], outer);
    add(A[U - 1], outer, B[U - 1]);
    add(B[U - 1], outer, B[U]);
  }
  sheets.forEach((tris, i) => {
    const pos = [];
    const uv = [];
    for (const [a, b, c] of tris) {
      const n = b[0].clone().sub(a[0]).cross(c[0].clone().sub(a[0]));
      for (const q of n.y < 0 ? [a, c, b] : [a, b, c]) {
        pos.push(...q[0].toArray());
        uv.push(q[1], q[2]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    kit.put(g, [mats.skinDark, mats.skin, mats.skinLight][i], new THREE.Matrix4(), 'keep');
  });
  // Bones over the membrane's edges.
  kit.rod(shoulder, elbow, 0.12, 0.1, mats.bone, 7);
  kit.rod(elbow, wrist, 0.1, 0.075, mats.bone, 7);
  for (const ray of rays.slice(0, 4)) for (let u = 0; u < U; u++) kit.rod(ray[u], ray[u + 1], 0.07 - u * 0.012, 0.062 - u * 0.012, mats.bone, 5);
  kit.cone(wrist.clone().add(V(0.05, 0.02, 0)), V(1, 0.35, 0.25 * side), 0.34, 0.07, mats.horn);
}

export function buildDragon(parent) {
  const mats = {
    body: mapMat(scaleTexture(), 'dragonScale'),
    belly: mapMat(bellyTexture(), 'dragonBelly'),
    ridge: mat(PAL.hornDark),
    horn: mat(PAL.horn),
    bone: mat(PAL.dragonDark),
    eye: mat(PAL.windowLit),
    skin: mapMatTwoSided(membraneTexture(), 'wingMid'),
    skinDark: mapMatTwoSided(membraneDarkTexture(), 'wingDark'),
    skinLight: mapMatTwoSided(membraneLightTexture(), 'wingLight'),
  };
  const d = THREE.MathUtils.degToRad;
  const pose = new THREE.Matrix4().compose(
    V(...DRAGON.at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(d(DRAGON.roll), d(DRAGON.yaw), d(DRAGON.pitch), 'YZX')),
    V(DRAGON.scale, DRAGON.scale, DRAGON.scale),
  );
  const b = new Batch();
  const kit = makeKit(b, pose);
  body(kit, mats);
  head(kit, mats);
  legs(kit, mats);
  wing(kit, 1, mats);
  wing(kit, -1, mats);
  const group = new THREE.Group();
  group.name = 'dragon';
  // It hangs well clear of the island, so it neither casts nor takes the sun's shadows.
  b.build(group, { cast: false, receive: false });
  parent.add(group);
  return { group };
}
