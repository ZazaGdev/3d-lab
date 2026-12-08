// Furniture at real sizes (metres). Each maker returns its group and a footprint box
// that the walk camera collides with.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeQuiltTexture, makeRugTexture, makeSpineTexture, makeClockFaceTexture, seeded } from './textures.js';
import { wood, paint, metal, fabric, paper, plastic, WOOD_LIGHT, WOOD_MID, WOOD_DARK } from './materials.js';
import { boxFor, metresUV, quiltGeometry, drapeGeometry, pillowGeometry } from './shapes.js';

// Small shared mesh helpers (also used by toys.js).
export function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// A bevelled box (UVs in metres for wood and plain paint).
export function addBox(parent, w, h, d, mat, x, y, z, opts) {
  return addMesh(parent, boxFor(w, h, d, mat), mat, x, y, z, opts);
}

// A cylinder from point a to point b.
export function addRod(parent, a, b, r, mat, opts) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const m = addMesh(parent, new THREE.CylinderGeometry(r, r, dir.length(), 12), mat, 0, 0, 0, opts);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function finish(group, scene) {
  scene.add(group);
  group.updateMatrixWorld(true);
  return { group, box: new THREE.Box3().setFromObject(group) };
}

const woodLight = wood(WOOD_LIGHT);
const woodMid = wood(WOOD_MID);
const woodDark = wood(WOOD_DARK);
// Dark iron with a dull, partly rusted finish.
const ironMat = metal('#5a4f45', { metalness: 0.55, roughness: 1.3 });
const brassMat = metal('#d1a54a');
const redPaint = paint('#c8463c');

// The quilt's top surface in world space, set when the bed is built, so things left on the
// bed can rest on its lumps.
let quiltSurface = null;
export function quiltTopAt(x, z) {
  const { heightAt, origin } = quiltSurface;
  return origin.y + heightAt(x - origin.x, z - origin.z);
}

// Board with an arched top, used for the headboard and footboard.
function archBoard(w, hSide, hMid, t, mat) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, hSide);
  s.quadraticCurveTo(0, hMid + (hMid - hSide), -w / 2, hSide);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 16 });
  geo.translate(0, 0, -t / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Single bed, headboard against the back wall, long side against the right wall.
function makeBed(scene) {
  const g = new THREE.Group();
  g.position.set(1.64, 0, -1.46);
  const L = 2.05;
  const W = 1.02;
  // Corner posts with ball finials: tall at the head, lower at the foot.
  for (const [z, h] of [[-L / 2 + 0.03, 1.0], [L / 2 - 0.03, 0.72]]) {
    for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) {
      addBox(g, 0.06, h, 0.06, woodLight, x, h / 2, z);
      addMesh(g, new THREE.SphereGeometry(0.04, 20, 14), woodLight, x, h + 0.03, z);
    }
  }
  const head = archBoard(W - 0.1, 0.62, 0.72, 0.022, woodLight);
  head.position.set(0, 0.28, -L / 2 + 0.03);
  const foot = archBoard(W - 0.1, 0.3, 0.36, 0.022, woodLight);
  foot.position.set(0, 0.28, L / 2 - 0.03);
  g.add(head, foot);
  // Side rails.
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) addBox(g, 0.03, 0.16, L - 0.12, woodLight, x, 0.3, 0);

  // Mattress, rumpled quilt with hanging sides, folded-back sheet and a plump pillow.
  const sheet = fabric('#f8f3e6', { repeat: [8, 16] });
  addMesh(g, new RoundedBoxGeometry(0.92, 0.18, 1.9, 3, 0.04), sheet, 0, 0.39, 0);
  const quiltTex = makeQuiltTexture();
  quiltTex.repeat.set(1, 1.5);
  const quiltMat = fabric('#ffffff', { map: quiltTex, repeat: [10, 15], sheenColor: '#d9cbb8' });
  const quilt = quiltGeometry(1.0, 0.04, 1.5);
  addMesh(g, quilt.geometry, quiltMat, 0, 0.49, 0.2);
  quiltSurface = { heightAt: quilt.heightAt, origin: new THREE.Vector3(g.position.x, 0.49, g.position.z + 0.2) };
  const dropTex = quiltTex.clone();
  dropTex.repeat.set(1.5, 0.22);
  dropTex.needsUpdate = true;
  const dropMat = fabric('#ffffff', { map: dropTex, repeat: [15, 2.2], sheenColor: '#d9cbb8' });
  for (const side of [-1, 1]) {
    const drop = addMesh(g, drapeGeometry(1.5, 0.22, { seed: side + 5 }), dropMat, side * 0.5, 0.39, 0.2);
    drop.rotation.y = side * Math.PI / 2;
  }
  addMesh(g, new RoundedBoxGeometry(1.0, 0.05, 0.14, 2, 0.02), sheet, 0, 0.5, -0.56);
  // The pillow's flattened underside rests on the mattress (top at 0.48), between the
  // folded sheet and the headboard.
  const pillowGeo = pillowGeometry(0.6, 0.13, 0.36);
  addMesh(g, pillowGeo, fabric('#fff6dc', { repeat: 6 }), 0, 0.48 + pillowGeo.userData.bottom, -0.805);
  return finish(g, scene);
}

// Bedside table with a drawer and a twin-bell alarm clock.
function makeBedsideTable(scene) {
  const g = new THREE.Group();
  g.position.set(0.84, 0, -2.27);
  addBox(g, 0.42, 0.44, 0.36, woodLight, 0, 0.28, 0);
  addBox(g, 0.46, 0.025, 0.4, woodLight, 0, 0.5125, 0);
  for (const x of [-0.18, 0.18]) for (const z of [-0.15, 0.15]) addBox(g, 0.035, 0.06, 0.035, woodLight, x, 0.03, z);
  addBox(g, 0.37, 0.13, 0.012, woodMid, 0, 0.41, 0.186);
  addMesh(g, new THREE.SphereGeometry(0.016, 14, 10), brassMat, 0, 0.41, 0.2);
  addBox(g, 0.36, 0.2, 0.01, woodDark, 0, 0.19, 0.181, { cast: false });

  // Alarm clock, turned a little towards the room.
  const clock = new THREE.Group();
  clock.position.set(-0.04, 0.525, 0.02);
  clock.rotation.y = 0.35;
  g.add(clock);
  // Red enamelled tin with a glossy coat.
  const shell = plastic('#d2493d', { metalness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const body = addMesh(clock, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 32), shell, 0, 0.068, 0);
  body.rotation.x = Math.PI / 2;
  const face = addMesh(clock, new THREE.CircleGeometry(0.046, 32), paper('#ffffff', { map: makeClockFaceTexture(), roughness: 0.5 }), 0, 0.068, 0.0205, { cast: false });
  face.rotation.z = 0;
  addMesh(clock, new THREE.TorusGeometry(0.048, 0.005, 8, 32), brassMat, 0, 0.068, 0.021);
  for (const side of [-1, 1]) {
    const bell = addMesh(clock, new THREE.SphereGeometry(0.026, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), brassMat, side * 0.034, 0.122, 0);
    bell.rotation.z = -side * 0.45;
    addMesh(clock, new THREE.SphereGeometry(0.008, 10, 8), shell, side * 0.03, 0.008, 0);
  }
  addRod(clock, [0, 0.122, 0], [0, 0.14, 0], 0.004, brassMat);
  return finish(g, scene);
}

// Small desk under the window, with a chair and an angled desk lamp.
function makeDesk(scene) {
  const g = new THREE.Group();
  g.position.set(-1.9, 0, -0.6);
  const D = 0.55;
  const W = 1.1;
  const H = 0.68;
  addBox(g, D, 0.03, W, woodLight, 0, H - 0.015, 0);
  for (const x of [-D / 2 + 0.04, D / 2 - 0.04]) {
    for (const z of [-W / 2 + 0.04, W / 2 - 0.04]) addBox(g, 0.045, H - 0.03, 0.045, woodLight, x, (H - 0.03) / 2, z);
  }
  addBox(g, 0.02, 0.09, W - 0.1, woodLight, D / 2 - 0.04, H - 0.075, 0);
  addBox(g, 0.02, 0.09, W - 0.1, woodLight, -D / 2 + 0.04, H - 0.075, 0);
  addBox(g, D - 0.1, 0.09, 0.02, woodLight, 0, H - 0.075, -W / 2 + 0.04);
  addBox(g, D - 0.1, 0.09, 0.02, woodLight, 0, H - 0.075, W / 2 - 0.04);
  // Drawer front facing the room.
  addBox(g, 0.012, 0.07, 0.42, woodMid, D / 2 - 0.024, H - 0.075, 0.2);
  addMesh(g, new THREE.SphereGeometry(0.014, 12, 8), brassMat, D / 2 - 0.012, H - 0.075, 0.2);

  // Desk lamp near the back corner, arm reaching towards the front.
  const teal = paint('#2e8b87', { metalness: 0.2 });
  const lamp = new THREE.Group();
  lamp.position.set(-0.13, H, -0.36);
  g.add(lamp);
  addMesh(lamp, new THREE.CylinderGeometry(0.07, 0.08, 0.025, 28), teal, 0, 0.0125, 0);
  const j1 = [0.03, 0.33, 0.02];
  const j2 = [0.23, 0.4, 0.05];
  addRod(lamp, [0, 0.02, 0], j1, 0.009, teal);
  addMesh(lamp, new THREE.SphereGeometry(0.016, 12, 8), teal, ...j1);
  addRod(lamp, j1, j2, 0.009, teal);
  const shade = new THREE.Group();
  shade.position.set(...j2);
  shade.rotation.z = 0.7;
  lamp.add(shade);
  const cone = addMesh(shade, new THREE.CylinderGeometry(0.025, 0.08, 0.13, 28, 1, true), paint('#2e8b87', { metalness: 0.2, side: THREE.DoubleSide }), 0, -0.06, 0);
  cone.castShadow = true;
  // Bulb, switched off.
  addMesh(shade, new THREE.SphereGeometry(0.028, 16, 12), plastic('#fff3d0', { roughness: 0.3 }), 0, -0.1, 0, { cast: false });
  const res = finish(g, scene);

  // Chair, pulled out a little, facing the desk.
  const chair = new THREE.Group();
  chair.position.set(-1.43, 0, -0.52);
  chair.rotation.y = 0.12;
  const S = 0.36;
  addBox(chair, S, 0.03, S, redPaint, 0, 0.415, 0);
  for (const x of [-S / 2 + 0.02, S / 2 - 0.02]) {
    for (const z of [-S / 2 + 0.02, S / 2 - 0.02]) addBox(chair, 0.03, 0.4, 0.03, redPaint, x, 0.2, z);
  }
  for (const z of [-S / 2 + 0.02, S / 2 - 0.02]) addBox(chair, 0.03, 0.42, 0.03, redPaint, S / 2 - 0.02, 0.64, z);
  addBox(chair, 0.03, 0.08, S - 0.02, redPaint, S / 2 - 0.02, 0.8, 0);
  addBox(chair, 0.025, 0.05, S - 0.04, redPaint, S / 2 - 0.02, 0.62, 0);
  addBox(chair, 0.02, 0.03, S - 0.04, redPaint, 0, 0.12, 0);
  scene.add(chair);
  return res;
}

// Low wooden toy chest at the foot of the bed.
function makeToyChest(scene) {
  const g = new THREE.Group();
  g.position.set(1.64, 0, -0.18);
  const W = 0.85;
  const D = 0.42;
  addBox(g, W, 0.4, D, woodDark, 0, 0.23, 0);
  addBox(g, W + 0.02, 0.03, D + 0.02, woodDark, 0, 0.015, 0);
  addMesh(g, metresUV(new RoundedBoxGeometry(W + 0.03, 0.05, D + 0.03, 2, 0.012)), woodMid, 0, 0.455, 0);
  // Iron straps and side handles.
  for (const x of [-W / 2 + 0.12, W / 2 - 0.12]) {
    addBox(g, 0.04, 0.4, 0.006, ironMat, x, 0.23, D / 2 + 0.003);
    addBox(g, 0.04, 0.006, D + 0.034, ironMat, x, 0.483, 0);
  }
  addBox(g, 0.07, 0.06, 0.01, ironMat, 0, 0.4, D / 2 + 0.005);
  for (const side of [-1, 1]) {
    const h = addMesh(g, new THREE.TorusGeometry(0.045, 0.007, 8, 20, Math.PI), ironMat, side * (W / 2 + 0.01), 0.33, 0);
    h.rotation.set(Math.PI, side * Math.PI / 2, 0);
  }
  return finish(g, scene);
}

// Bookshelf against the back wall with rows of coloured books.
function makeBookshelf(scene) {
  const g = new THREE.Group();
  g.position.set(-1.0, 0, -2.35);
  const W = 0.8;
  const H = 1.4;
  const D = 0.3;
  for (const x of [-W / 2 + 0.01, W / 2 - 0.01]) addBox(g, 0.02, H, D, woodMid, x, H / 2, 0);
  addBox(g, W + 0.04, 0.025, D + 0.015, woodMid, 0, H + 0.0125, 0.0075);
  addBox(g, W - 0.04, 0.06, 0.02, woodMid, 0, 0.03, D / 2 - 0.02);
  addBox(g, W - 0.04, H, 0.008, woodMid, 0, H / 2, -D / 2 + 0.004, { cast: false });
  const shelves = [0.07, 0.4, 0.73, 1.06];
  for (const y of shelves) addBox(g, W - 0.04, 0.02, D - 0.01, woodMid, 0, y, 0);

  const colors = ['#c8463c', '#2f4b7c', '#e2a33b', '#3f8f8b', '#6b4a8c', '#5f8a3a', '#d9786a', '#24506e', '#b8862b'];
  const pages = paper('#f1e6cc', { roughness: 0.9 });
  const matCache = new Map();
  const bookMats = (col, style) => {
    const key = `${col}${style}`;
    if (!matCache.has(key)) {
      const cover = paper(col, { roughness: 0.7 });
      const spine = paper('#ffffff', { map: makeSpineTexture(col, style), roughness: 0.65 });
      matCache.set(key, [cover, cover, pages, pages, spine, cover]);
    }
    return matCache.get(key);
  };
  const rand = seeded(77);
  const left = -W / 2 + 0.03;
  const right = W / 2 - 0.03;
  shelves.forEach((y, row) => {
    const base = y + 0.01;
    const stop = row === 3 ? left + (right - left) * 0.55 : right - 0.1;
    let x = left;
    while (x < stop) {
      const bw = 0.018 + rand() * 0.028;
      if (x + bw > stop) break;
      const bh = 0.17 + rand() * 0.1;
      const bd = 0.15 + rand() * 0.06;
      const book = addMesh(g, new THREE.BoxGeometry(bw, bh, bd), bookMats(colors[Math.floor(rand() * colors.length)], Math.floor(rand() * 4)), x + bw / 2, base + bh / 2, D / 2 - 0.025 - bd / 2);
      book.castShadow = false;
      x += bw + 0.002;
    }
    // A book leaning against the end of the row.
    if (row !== 3) {
      const bh = 0.22;
      const book = addMesh(g, new THREE.BoxGeometry(0.03, bh, 0.18), bookMats(colors[row + 2], row % 4), 0, 0, D / 2 - 0.12);
      const tilt = 0.35;
      book.rotation.z = tilt;
      book.position.set(
        x + Math.sin(tilt) * bh / 2 + Math.cos(tilt) * 0.015,
        base + Math.sin(tilt) * 0.015 + Math.cos(tilt) * bh / 2,
        D / 2 - 0.12,
      );
      book.castShadow = false;
    }
  });
  return finish(g, scene);
}

// Oval braided rug in warm bands, in the open middle of the room.
function makeRug(scene) {
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1, 96),
    // The disc is squashed to 2 x 1.36 m, so the weave repeats less across its short side.
    fabric('#ffffff', {
      map: makeRugTexture(),
      repeat: [8, 5.4],
      roughness: 1.35,
      sheenColor: '#cdb79a',
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(1.0, 0.68, 1);
  rug.position.set(0.15, 0.004, 0.75);
  rug.receiveShadow = true;
  scene.add(rug);
}

// Builds all furniture and returns the footprint boxes for walk-mode collision.
export function buildFurniture(scene) {
  const colliders = [makeBed(scene), makeBedsideTable(scene), makeDesk(scene), makeToyChest(scene), makeBookshelf(scene)].map((f) => f.box);
  makeRug(scene);
  return colliders;
}
