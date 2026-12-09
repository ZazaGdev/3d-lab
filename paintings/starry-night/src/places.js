// The imagined places round the viewer, after the canvases Van Gogh names beside this one
// (letter 783), in this painting's brushwork and palettes (paint.js PALETTES), built from
// description only: north (left) a wheat field with tall cypresses and olive trees; south
// (right) an olive grove below the Alpilles; west (behind) the asylum, its garden wall, the
// walled wheat field and a few pines; east, past the painting's edges, more houses of the
// village. Trees are upright crossed cards, buildings and walls simple painted blocks with the
// painting's dark blue contour lines (outline.js); every surface is strokes.
import * as THREE from 'three';
import { texture, uv } from 'three/tsl';
import { EYE } from './view.js';
import { NIGHT, PALETTES, STROKE_DEG, seeded, makeCanvas, toTexture, strokesPaced, hexToRgb, jitter, jitterRgb, pickWeighted, paletteMean, rgbCss, paintedMaterial } from './paint.js';
import { addOutline } from './outline.js';

const DEG = Math.PI / 180;
// Compass angle (degrees from east toward south) and distance to world x, z.
const at = (az, r) => [Math.sin(az * DEG) * r, -Math.cos(az * DEG) * r];
// Olive foliage at night: the painting's grey-greens (its wheat palette) with some of its
// hills' blues.
const OLIVE = [...PALETTES.wheat, ...PALETTES.hills.map(([hex, w]) => [hex, w * 0.5])];
// The wheat: the painting's wheat palette leaning to its ochre entries (yellow over blue), so a
// field reads apart from the grass round it.
const WHEAT = PALETTES.wheat.map(([hex, w]) => {
  const [r, g, b] = hexToRgb(hex);
  return [hex, w * Math.exp(((r + g) / 2 - b) / 25)];
});
// The wheat's strokes are mapped by view angle (as the far grass in land.js), WHEAT_DEG degrees
// a tile, so they are the painting's size on screen at any distance; the fields' outline masks
// have MASK_PX px a degree.
const WHEAT_DEG = 20;
const MASK_PX = 32;

// A flame of swirling strokes (a cypress) or a round crown (olive, pine) on a transparent
// canvas: `shape(u, v)` says whether a point (0..1 across, 0..1 up) is inside. Colours from a
// weighted palette, `bias` favouring its light (above 0) or dark ones; `pause` awaited
// between runs of strokes.
async function treeTexture(seed, palette, shape, pause, { w = 256, h = 512, trunk = false, bias = 0 } = {}) {
  const [c, g] = makeCanvas(w, h);
  const rand = seeded(seed);
  g.lineCap = 'round';
  if (trunk) {
    // A twisted trunk of short dark strokes from the foot to the crown.
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      const x = w / 2 + Math.sin(t * 7 + seed) * w * 0.06;
      g.strokeStyle = jitter(NIGHT.trunk, 0.06, rand);
      g.lineWidth = w * (0.07 - t * 0.03);
      g.beginPath();
      g.moveTo(x, h - t * h * 0.45);
      g.lineTo(x + Math.sin(t * 11) * 4, h - (t + 0.04) * h * 0.45);
      g.stroke();
    }
  }
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const u = rand();
    const v = rand();
    if (!shape(u, v)) continue;
    const x = u * w;
    const y = (1 - v) * h;
    // Strokes curling up the flame, round the crown.
    const a = -Math.PI / 2 + Math.sin(v * 14 + u * 5) * 0.9 + (rand() - 0.5) * 0.6;
    const L = 10 + rand() * 16;
    g.globalAlpha = 0.85 + rand() * 0.15;
    g.strokeStyle = jitterRgb(pickWeighted(palette, rand, bias), 0.05, rand);
    g.lineWidth = 4 + rand() * 4;
    g.beginPath();
    g.moveTo(x - (Math.cos(a) * L) / 2, y - (Math.sin(a) * L) / 2);
    g.lineTo(x + (Math.cos(a) * L) / 2, y + (Math.sin(a) * L) / 2);
    g.stroke();
    if (i % 500 === 499) await pause();
  }
  g.globalAlpha = 1;
  return toTexture(c);
}

const flame = (u, v) => Math.abs(u - 0.5) < 0.42 * Math.pow(Math.max(0, 1 - v), 0.8) * (0.75 + 0.25 * Math.sin(v * 30)) && v > 0.02;
const crown = (u, v) => (u - 0.5) ** 2 / 0.2 + (v - 0.66) ** 2 / 0.09 < 1 + Math.sin(u * 23 + v * 17) * 0.12;
const pineCrown = (u, v) => (u - 0.5) ** 2 / 0.22 + (v - 0.8) ** 2 / 0.03 < 1 + Math.sin(u * 19) * 0.15;

// Two crossed upright cards with the tree's texture, foot at y.
function treeCards(material, w, h, x, y, z, turn) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const group = new THREE.Group();
  for (const r of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(geo, material);
    m.rotation.y = r + turn;
    group.add(m);
  }
  group.position.set(x, y - 0.3, z);
  return group;
}

// A painted surface tile (stone, roof, wheat) of `w` x `h` px: a base of the weighted
// palette's mean under strokes of its colours (wrapping round), `scale` multiplying them.
// `pause` is awaited between runs of strokes (land.js buildWorld's pacer).
async function tile(seed, palette, pause, { w = 512, h = 512, angle = 0, spread = 0.4, len = [16, 40], width = [5, 10], count = 2600, scale = 1, bias = 0 } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = rgbCss(paletteMean(palette, scale));
  g.fillRect(0, 0, w, h);
  await strokesPaced(g, seeded(seed), { rect: [0, 0, w, h], count, palette, len, width, angle, spread, curve: 0.3, wrap: true, scale, bias }, pause);
  return [c, g];
}

// The asylum's long wall: stone with rows of small windows, one or two lit. 2048 px over its
// 64 m, so at 75 m its strokes are near the painting's size.
async function asylumFront(pause) {
  const [c, g] = await tile(41, PALETTES.stone, pause, { w: 2048, h: 256, count: 1800, len: [50, 100], width: [7, 12], spread: 0.3, bias: 0.3 });
  const rand = seeded(42);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 18; i++) {
      const x = 60 + i * 110;
      const y = 50 + row * 110;
      const lit = (row === 0 && i === 6) || (row === 1 && i === 13);
      g.fillStyle = lit ? jitter(NIGHT.window, 0.04, rand) : jitter(NIGHT.dark, 0.05, rand);
      g.fillRect(x, y, 34, 52);
      g.strokeStyle = '#1d2c58';
      g.lineWidth = 5;
      g.strokeRect(x, y, 34, 52);
    }
  }
  return toTexture(c);
}

// A block with its contour lines.
function block(w, h, d, sideMats) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sideMats);
  addOutline(mesh);
  return mesh;
}

// A pitched roof: a three-sided prism along x, `w` long, with its contour lines.
function prismRoof(radius, w, mat) {
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, w, 3, 1), mat);
  addOutline(roof);
  return roof;
}

async function asylum(scene, ground, pause) {
  const stone = paintedMaterial(toTexture((await tile(43, PALETTES.stone, pause, { bias: 0.3 }))[0]));
  const front = paintedMaterial(await asylumFront(pause));
  const roofMat = paintedMaterial(toTexture((await tile(44, PALETTES.roof, pause, { angle: Math.PI / 2, spread: 0.15 }))[0]));
  const [x, z] = at(180, 75);
  const y = ground(x, z);
  const body = block(64, 10, 9, [stone, stone, stone, stone, front, front]);
  body.position.set(x, y + 4.5, z);
  scene.add(body);
  const roof = prismRoof(6.6, 66, roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.x = Math.PI / 2;
  roof.scale.set(1, 1, 0.5);
  roof.position.set(x, y + 9.4, z);
  scene.add(roof);
  // The garden wall round the walled wheat field below the window.
  const wallMat = paintedMaterial(toTexture((await tile(45, PALETTES.stone, pause, { w: 512, h: 128, count: 900, bias: 0.3 }))[0]));
  const field = { az0: 150, az1: 210, r0: 18, r1: 60 };
  for (const [a0, a1, r0, r1] of [
    [field.az0, field.az1, field.r0, field.r0],
    [field.az0, field.az0, field.r0, field.r1],
    [field.az1, field.az1, field.r0, field.r1],
  ]) {
    const [x0, z0] = at(a0, r0);
    const [x1, z1] = at(a1, r1);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const wall = block(len, 1.8, 0.5, wallMat);
    wall.position.set((x0 + x1) / 2, (ground(x0, z0) + ground(x1, z1)) / 2 + 0.6, (z0 + z1) / 2);
    wall.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    scene.add(wall);
  }
  return field;
}

// The wheat's strokes: the painting's muted ochres and olive greens, darkened for night, at the
// painting's stroke size by view angle, lying along the field.
async function wheatTexture(seed, pause) {
  const size = 1024;
  const px = size / WHEAT_DEG;
  const len = STROKE_DEG.land.len.map((v) => v * px);
  const width = STROKE_DEG.land.width.map((v) => v * px);
  const wave = (x, y) => Math.sin(x / 140 + y / 60) * 0.25;
  const [c] = await tile(seed, WHEAT, pause, { w: size, h: size, count: 2000, len, width, angle: wave, spread: 0.25, scale: 0.85 });
  return toTexture(c, true);
}

/**
 * A field's outline as an alpha mask (white inside), `w` x `h` px at MASK_PX a degree across
 * (compass angle) and down (dip below the eye): its border is a row of the painting's strokes
 * lying along the wheat, some reaching out past it and some biting in, so the field ends in
 * broken stroke tips, never a straight edge.
 */
function raggedMask(w, h, seed) {
  const [c, g] = makeCanvas(w, h);
  const rand = seeded(seed);
  const inset = 0.8 * MASK_PX;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  g.fillRect(inset, inset, w - 2 * inset, h - 2 * inset);
  g.lineCap = 'round';
  const { len, width } = STROKE_DEG.land;
  const sides = [
    [inset, inset, w - inset, inset],
    [inset, h - inset, w - inset, h - inset],
    [inset, inset, inset, h - inset],
    [w - inset, inset, w - inset, h - inset],
  ];
  for (const [x0, y0, x1, y1] of sides) {
    const along = y0 === y1;
    const n = Math.max(4, Math.round((Math.hypot(x1 - x0, y1 - y0) / (width[1] * MASK_PX)) * 2));
    for (let i = 0; i < n; i++) {
      const t = rand();
      const across = (rand() - 0.5) * 2 * inset * 0.8;
      const x = x0 + (x1 - x0) * t + (along ? 0 : across);
      const y = y0 + (y1 - y0) * t + (along ? across : 0);
      const W = (width[0] + rand() * (width[1] - width[0])) * MASK_PX;
      const L = (len[0] + rand() * (len[1] - len[0])) * MASK_PX * (along ? 1 : 0.5);
      const a = (rand() - 0.5) * 0.4;
      // Ends kept inside the canvas with their round caps, so no stroke is cut straight.
      const fit = (v, size) => Math.min(size - W / 2 - 1, Math.max(W / 2 + 1, v));
      g.strokeStyle = rand() < 0.5 ? '#fff' : '#000';
      g.lineWidth = W;
      g.beginPath();
      g.moveTo(fit(x - (Math.cos(a) * L) / 2, w), fit(y - (Math.sin(a) * L) / 2, h));
      g.lineTo(fit(x + (Math.cos(a) * L) / 2, w), fit(y + (Math.sin(a) * L) / 2, h));
      g.stroke();
    }
  }
  const t = toTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// A patch of wheat draped on the ground between two compass angles and two distances: its
// strokes by view angle (uv), its outline by a ragged mask over the patch (uv1).
async function wheatField(scene, ground, { az0, az1, r0, r1 }, seed, pause) {
  const na = 48;
  const nr = 32;
  // The dip below the eye's level (degrees) at distance r along the field's middle.
  const dipAt = (r) => {
    const [x, z] = at((az0 + az1) / 2, r);
    return Math.atan2(EYE.y - ground(x, z), r) / DEG;
  };
  const near = dipAt(r0);
  const far = dipAt(r1);
  const pos = [];
  const uv0 = [];
  const uv1 = [];
  for (let i = 0; i <= na; i++) {
    for (let j = 0; j <= nr; j++) {
      const az = az0 + ((az1 - az0) * i) / na;
      const r = r0 + ((r1 - r0) * j) / nr;
      const [x, z] = at(az, r);
      const y = ground(x, z);
      pos.push(x, y + 0.05, z);
      uv0.push(az / WHEAT_DEG, -Math.atan2(EYE.y - y, r) / DEG / WHEAT_DEG);
      uv1.push(i / na, (dipAt(r) - far) / (near - far));
    }
  }
  const index = [];
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nr; j++) {
      const a = i * (nr + 1) + j;
      const b = a + nr + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv0, 2));
  geo.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  geo.setIndex(index);
  const mask = raggedMask(Math.round(Math.abs(az1 - az0) * MASK_PX), Math.round((near - far) * MASK_PX), seed + 1);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 });
  mat.colorNode = texture(await wheatTexture(seed, pause), uv());
  mat.opacityNode = texture(mask, uv(1)).r;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wheat';
  scene.add(mesh);
}

// A small house of the village: a painted block and a roof, outlined. Seen 120-240 m off, so
// its tiles have a few broad strokes a face, as the painting's houses do.
function house(scene, ground, az, r, rand, mats) {
  const [x, z] = at(az, r);
  const w = 5 + rand() * 4;
  const h = 4 + rand() * 3;
  const b = block(w, h, 5, mats.wall);
  const y = ground(x, z);
  b.position.set(x, y + h / 2, z);
  b.rotation.y = rand() * Math.PI;
  scene.add(b);
  const roof = prismRoof(3, w + 0.6, mats.roof);
  roof.rotation.z = Math.PI / 2;
  roof.scale.set(1, 0.6, 1);
  roof.position.set(x, y + h + 0.9, z);
  roof.rotation.y = b.rotation.y;
  scene.add(roof);
}

/**
 * Builds the imagined places into `scene`; `ground(x, z)` is the ground's height, `pause` is
 * awaited between the painting steps (land.js buildWorld's pacer).
 */
export async function buildPlaces(scene, ground, pause) {
  const rand = seeded(783);
  const cypressMat = paintedMaterial(await treeTexture(613, PALETTES.cypress, flame, pause, { w: 256, h: 768 }), { side: THREE.DoubleSide, alphaTest: 0.5 });
  const oliveMat = paintedMaterial(await treeTexture(712, OLIVE, crown, pause, { trunk: true, bias: 0.5 }), { side: THREE.DoubleSide, alphaTest: 0.5 });
  const pineMat = paintedMaterial(await treeTexture(609, PALETTES.cypress, pineCrown, pause, { trunk: true, bias: 0.5 }), { side: THREE.DoubleSide, alphaTest: 0.5 });
  const plant = (mat, w, h, az, r) => {
    const [x, z] = at(az, r);
    scene.add(treeCards(mat, w, h, x, ground(x, z), z, rand() * Math.PI));
  };

  // North: a wheat field with tall cypresses and olive trees.
  await wheatField(scene, ground, { az0: -125, az1: -62, r0: 22, r1: 110 }, 717, pause);
  plant(cypressMat, 4, 15, -82, 48);
  plant(cypressMat, 3.4, 12, -96, 64);
  plant(cypressMat, 3, 10, -71, 80);
  for (let i = 0; i < 6; i++) plant(oliveMat, 6, 6, -118 - rand() * 18, 26 + rand() * 30);
  await pause();

  // South: the olive grove on the slopes below the Alpilles, in rows.
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 9; i++) {
      plant(oliveMat, 5.5 + rand() * 2, 5 + rand() * 2, 58 + i * 8 + rand() * 3, 26 + row * 18 + rand() * 4);
    }
  }
  await pause();

  // West: the asylum, its walled wheat field and pines in the garden.
  const field = await asylum(scene, ground, pause);
  await wheatField(scene, ground, { az0: field.az0 + 1, az1: field.az1 - 1, r0: field.r0 + 1, r1: field.r1 }, 617, pause);
  plant(pineMat, 8, 11, 160, 72);
  plant(pineMat, 7, 10, 203, 70);
  plant(pineMat, 6, 9, 214, 82);
  await pause();

  // East, past the painting's edges: more houses and trees of the village down the valley.
  const broad = { w: 256, h: 256, count: 90, len: [80, 160], width: [18, 30] };
  const mats = {
    wall: paintedMaterial(toTexture((await tile(51, PALETTES.stone, pause, broad))[0])),
    roof: paintedMaterial(toTexture((await tile(52, PALETTES.roof, pause, broad))[0])),
  };
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    house(scene, ground, side * (42 + rand() * 30), 120 + rand() * 120, rand, mats);
  }
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    plant(i % 3 ? oliveMat : cypressMat, 6, i % 3 ? 7 : 14, side * (40 + rand() * 40), 90 + rand() * 150);
  }
}
