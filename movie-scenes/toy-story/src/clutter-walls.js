// Things on the walls: a cork pin board with a calendar, drawings and notes, pinned and framed
// posters (our own planet chart, dinosaur, racing car and lighthouse), a felt pennant and a
// small shelf above the bed with a trophy, a trailing plant, a framed photo and a few books.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, instanced, mat4, makePlant } from './clutter-kit.js';
import { wood, paint, paper, plastic, metal, fabric, WOOD_LIGHT, WOOD_DARK } from './materials.js';
import { makeCalendarTexture, makeDrawingTexture, makeNoteTexture, makeCorkTexture, makePennantTexture, makePhotoTexture } from './art-paper.js';
import { makePlanetChartTexture, makeDinoTexture, makeRaceCarTexture, makeLighthouseTexture } from './art-posters.js';

// A group on a wall, in the wall's frame: x along the wall (to the right as seen from inside
// the room), y up, z out of the wall into the room. `along` is the world z for the left and
// right walls and the world x for the front and back walls.
function onWall(scene, wall, along, y) {
  const g = new THREE.Group();
  if (wall === 'left') g.position.set(-2.2, y, along);
  if (wall === 'right') g.position.set(2.2, y, along);
  if (wall === 'front') g.position.set(along, y, 2.5);
  if (wall === 'back') g.position.set(along, y, -2.5);
  g.rotation.y = { left: Math.PI / 2, right: -Math.PI / 2, front: Math.PI, back: 0 }[wall];
  scene.add(g);
  g.updateMatrixWorld(true);
  return g;
}

// A sheet of paper w x h facing +z: it bulges a little between its pins and its loose lower
// corners curl away from the wall.
function sheetGeometry(w, h, { bulge = 0.003, curl = 0.006, seed = 0 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, 12, 10);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / (w / 2);
    const v = pos.getY(i) / (h / 2);
    const lower = Math.max(0, -v - 0.45) / 0.55;
    const side = Math.max(0, Math.abs(u) - 0.5) / 0.5;
    const wave = 0.3 * Math.sin(u * 3 + seed) * bulge;
    pos.setZ(i, bulge * (1 - u * u) * (1 - v * v) + wave * (1 - v * v) + curl * lower * lower * (0.4 + side));
  }
  g.computeVertexNormals();
  return g;
}

function addSheet(parent, w, h, mat, x, y, z, rot = 0, opts) {
  const m = new THREE.Mesh(sheetGeometry(w, h, opts), mat);
  m.position.set(x, y, z);
  m.rotation.z = rot;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Push pins collected from every wall and drawn as one instanced mesh: a round head, a grip
// and a short shaft, pointing out of the wall (+z).
class Pins {
  constructor() {
    this.items = [];
  }

  add(parent, x, y, z, color) {
    parent.updateMatrixWorld(true);
    this.items.push({ matrix: parent.matrixWorld.clone().multiply(mat4([x, y, z])), color });
  }

  build(scene) {
    const parts = [
      new THREE.CylinderGeometry(0.0012, 0.0012, 0.004, 6).rotateX(Math.PI / 2).translate(0, 0, 0.002),
      new THREE.CylinderGeometry(0.0026, 0.0032, 0.006, 12).rotateX(Math.PI / 2).translate(0, 0, 0.007),
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.0035, 16).rotateX(Math.PI / 2).translate(0, 0, 0.0115),
    ];
    scene.add(instanced(mergeGeometries(parts), plastic('#ffffff', { roughness: 0.3 }), this.items));
  }
}

const PIN_COLORS = ['#d94b3d', '#3a78c2', '#f0c23b', '#4f9a4a', '#f4f1ea', '#ef8a3c'];

// A picture in a wooden frame w x h (the picture's size), hung flat on the wall.
function framed(parent, w, h, map, { border = 0.024, depth = 0.022, color = WOOD_DARK } = {}) {
  const kit = new Kit();
  const frame = wood(color);
  const W = w + 2 * border;
  kit.box(W, border, depth, frame, [0, h / 2 + border / 2, depth / 2], [0, 0, 0], 0.003);
  kit.box(W, border, depth, frame, [0, -h / 2 - border / 2, depth / 2], [0, 0, 0], 0.003);
  kit.box(border, h, depth, frame, [-w / 2 - border / 2, 0, depth / 2], [0, 0, 0], 0.003);
  kit.box(border, h, depth, frame, [w / 2 + border / 2, 0, depth / 2], [0, 0, 0], 0.003);
  kit.build(parent);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paper('#ffffff', { map, roughness: 0.55 }));
  pic.position.z = depth * 0.45;
  pic.receiveShadow = true;
  parent.add(pic);
}

// Cork board on the left wall between the window and the front corner.
function corkBoard(scene, pins) {
  const W = 0.6;
  const H = 0.45;
  const g = onWall(scene, 'left', 0.72, 1.425);
  const kit = new Kit();
  const frame = wood(WOOD_LIGHT);
  const b = 0.022;
  const d = 0.02;
  kit.box(W, b, d, frame, [0, H / 2 - b / 2, d / 2], [0, 0, 0], 0.003);
  kit.box(W, b, d, frame, [0, -H / 2 + b / 2, d / 2], [0, 0, 0], 0.003);
  kit.box(b, H - 2 * b, d, frame, [-W / 2 + b / 2, 0, d / 2], [0, 0, 0], 0.003);
  kit.box(b, H - 2 * b, d, frame, [W / 2 - b / 2, 0, d / 2], [0, 0, 0], 0.003);
  kit.box(W - 2 * b, H - 2 * b, 0.012, paper('#ffffff', { map: makeCorkTexture(), repeat: 2, roughness: 0.95 }), [0, 0, 0.006], [0, 0, 0], 0.001);
  kit.build(g);

  const face = 0.0125;
  const sheet = (w, h, map, x, y, rot, opts) => addSheet(g, w, h, paper('#ffffff', { map, roughness: 0.85 }), x, y, face, rot, opts);
  sheet(0.14, 0.198, makeCalendarTexture(), -0.17, 0.0, 0.025, { bulge: 0.002, curl: 0.005, seed: 1 });
  pins.add(g, -0.17 - 0.002, 0.088, face, PIN_COLORS[0]);
  sheet(0.18, 0.127, makeDrawingTexture('rainbow'), 0.02, 0.085, -0.04, { curl: 0.005, seed: 2 });
  pins.add(g, -0.055, 0.137, face, PIN_COLORS[1]);
  pins.add(g, 0.095, 0.13, face, PIN_COLORS[2]);
  sheet(0.17, 0.12, makeDrawingTexture('boat'), 0.035, -0.1, 0.05, { curl: 0.007, seed: 3 });
  pins.add(g, 0.035, -0.047, face + 0.001, PIN_COLORS[3]);
  const notes = [
    ['#f7e27a', 0.2, 0.125, 0.06, 31],
    ['#f4a7b9', 0.205, 0.015, -0.09, 32],
    ['#a8e0a0', 0.19, -0.115, 0.12, 33],
    ['#9fd3f2', -0.205, -0.155, -0.05, 34],
  ];
  notes.forEach(([color, x, y, rot, seed], i) => {
    const m = sheet(0.072, 0.072, makeNoteTexture(color, seed), x, y, rot, { bulge: 0.001, curl: 0.004, seed });
    m.position.z += 0.0008 * (i + 1);
    pins.add(g, x, y + 0.026, face + 0.001, PIN_COLORS[(i + 4) % PIN_COLORS.length]);
  });
}

// A poster held to the wall by a pin in each corner.
function pinnedPoster(scene, pins, wall, along, y, w, h, map, seed) {
  const g = onWall(scene, wall, along, y);
  addSheet(g, w, h, paper('#ffffff', { map, roughness: 0.6 }), 0, 0, 0.0015, 0, { bulge: 0.004, curl: 0.004, seed });
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    pins.add(g, sx * (w / 2 - 0.015), sy * (h / 2 - 0.015), 0.002, PIN_COLORS[(seed + sx + 2 * sy + 6) % PIN_COLORS.length]);
  }
}

// Felt pennant for an invented school team, pinned at the hoist and drooping a little
// towards the tip. The texture is cropped to the triangle, not squeezed into it.
function pennant(scene, pins) {
  const L = 0.56;
  const H = 0.2;
  const g = onWall(scene, 'back', -1.28, 1.86);
  const geo = new THREE.PlaneGeometry(L, H, 24, 8);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / L + 0.5;
    const v = pos.getY(i) / H;
    const y = v * H * (1 - u) * 0.98 - 0.05 * u * u;
    const z = 0.002 + 0.012 * Math.sin(u * Math.PI * 1.4) * u + 0.002 * (1 - u);
    pos.setXYZ(i, u * L, y, z);
    uv.setXY(i, u, (y + 0.05 * u * u) / H + 0.5);
  }
  geo.computeVertexNormals();
  const felt = fabric('#ffffff', { map: makePennantTexture(), repeat: [10, 4], roughness: 1.5, sheen: 0.6, sheenColor: '#d8e8dc', side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, felt);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  pins.add(g, 0.018, 0.07, 0.003, PIN_COLORS[4]);
  pins.add(g, 0.018, -0.07, 0.003, PIN_COLORS[4]);
}

// Small gold cup on a wooden plinth.
function trophy(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = 0.25;
  parent.add(g);
  const kit = new Kit();
  const gold = metal('#d9b24a', { roughness: 0.32 });
  kit.box(0.07, 0.03, 0.07, wood(WOOD_DARK), [0, 0.015, 0], [0, 0, 0], 0.003);
  kit.box(0.04, 0.012, 0.002, metal('#c9ccd1', { roughness: 0.4 }), [0, 0.015, 0.0355]);
  const cup = [
    [0, 0.03], [0.022, 0.03], [0.022, 0.034], [0.012, 0.038], [0.006, 0.05], [0.005, 0.075],
    [0.01, 0.082], [0.024, 0.098], [0.032, 0.125], [0.034, 0.15], [0.031, 0.15], [0.029, 0.128],
    [0.021, 0.104], [0, 0.098],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  kit.add(new THREE.LatheGeometry(cup, 32), gold);
  for (const s of [-1, 1]) {
    kit.add(new THREE.TorusGeometry(0.016, 0.0028, 8, 20, Math.PI * 1.2), gold, [s * 0.032, 0.125, 0], [0, 0, s > 0 ? -Math.PI * 0.6 : Math.PI * 0.4]);
  }
  kit.build(g);
}

// A snapshot in a small wooden frame, standing on the shelf and leaning back on the wall.
function photo(parent, x, wallZ) {
  const W = 0.15;
  const H = 0.12;
  const d = 0.012;
  const lean = 0.15;
  const g = new THREE.Group();
  // The frame's top back edge rests on the wall.
  g.position.set(x, 0, wallZ + H * Math.sin(lean) + d / 2 * Math.cos(lean) + 0.001);
  g.rotation.set(-lean, -0.05, 0, 'YXZ');
  parent.add(g);
  const inner = new THREE.Group();
  inner.position.set(0, H / 2, -d / 2);
  g.add(inner);
  framed(inner, W - 0.03, H - 0.03, makePhotoTexture(), { border: 0.015, depth: d, color: WOOD_LIGHT });
}

// Wall shelf above the headboard with its brackets and things on it.
function wallShelf(scene, books) {
  const x0 = 1.29;
  const x1 = 1.99;
  const top = 1.45;
  const D = 0.16;
  const g = new THREE.Group();
  g.position.set((x0 + x1) / 2, top, -2.5);
  scene.add(g);
  const kit = new Kit();
  const board = wood(WOOD_LIGHT);
  kit.box(x1 - x0, 0.02, D, board, [0, -0.01, D / 2], [0, 0, 0], 0.004);
  const bracket = paint('#f7f4ec');
  for (const bx of [-0.25, 0.25]) {
    kit.box(0.018, 0.13, 0.012, bracket, [bx, -0.085, 0.006], [0, 0, 0], 0.002);
    kit.box(0.018, 0.012, 0.12, bracket, [bx, -0.026, 0.06], [0, 0, 0], 0.002);
    // Diagonal brace from low on the wall up to the front of the shelf.
    kit.add(new THREE.BoxGeometry(0.014, 0.01, 0.15), bracket, [bx, -0.085, 0.061], [-Math.atan2(0.11, 0.1), 0, 0]);
  }
  kit.build(g);

  const items = new THREE.Group();
  g.add(items);
  trophy(items, -0.29, 0.07);
  photo(items, -0.13, 0);
  const plant = makePlant({ potR: 0.042, potH: 0.07, leaves: 16, size: 0.03, spread: 0.075, height: 0.11, trail: 5, seed: 8 });
  plant.position.set(0.04, 0, 0.07);
  items.add(plant);

  // Standing books at the right-hand end, held up by a metal bookend whose thin foot runs
  // under them.
  g.updateMatrixWorld(true);
  const foot = 0.0015;
  const list = [[0.028, 0.2, 0.135, '#2f6db5'], [0.022, 0.18, 0.125, '#e2a33b'], [0.034, 0.21, 0.14, '#c8463c'], [0.02, 0.175, 0.12, '#3f8f8b'], [0.026, 0.19, 0.13, '#6b4a8c']];
  let bx = 0.335;
  for (const [t, h, d, color] of list) {
    bx -= t / 2;
    books.add(g.matrixWorld.clone().multiply(mat4([bx, foot + h / 2, 0.006 + d / 2])), [t, h, d], color);
    bx -= t / 2 + 0.001;
  }
  const end = new Kit();
  const steel = metal('#9aa0a6', { roughness: 0.5 });
  end.box(0.003, 0.13, 0.09, steel, [0.338, 0.065, 0.07], [0, 0, 0], 0.001);
  end.box(0.15, foot, 0.09, steel, [0.265, foot / 2, 0.07], [0, 0, 0], 0.0005);
  end.build(g);
}

export function buildWallClutter(scene, books) {
  const pins = new Pins();
  corkBoard(scene, pins);
  // Left wall: the planet chart beside the cork board and the framed dinosaur past the window.
  pinnedPoster(scene, pins, 'left', 1.5, 1.5, 0.7, 0.5, makePlanetChartTexture(), 1);
  const dino = onWall(scene, 'left', -2.0, 1.54);
  framed(dino, 0.419, 0.58, makeDinoTexture());
  // Right wall: the racing car above the bed. Front wall: the lighthouse.
  pinnedPoster(scene, pins, 'right', -1.15, 1.56, 0.6, 0.42, makeRaceCarTexture(), 2);
  const light = onWall(scene, 'front', 0.4, 1.55);
  framed(light, 0.364, 0.5, makeLighthouseTexture(), { color: [0.25, 0.27, 0.32] });
  pennant(scene, pins);
  wallShelf(scene, books);
  pins.build(scene);
}
