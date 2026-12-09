// The small things, read off the painting: the jug, basin, carafe, bottles and box on the
// dressing table; the black-framed mirror; the towel on the left wall; the peg rail with
// the blue smock, two smaller clothes and the straw hat. Closed shapes get outlines; the
// flat towel gets painted contour lines instead.
import * as THREE from 'three';
import { COLORS, GRAIN_SIZE, surface, strokes, dabs, paintLine, toTexture, flatMaterial, grainTexture, solidTexture } from './paint.js';
import { addOutline } from './outline.js';
import { wallGroup } from './room.js';
import { TABLE } from './furniture.js';
import { beam, rod, merge, lathe, grainUVs } from './shapes.js';

// Gap between a wall and what hangs on it (as the doors and window keep).
const GAP = 0.006;

function outlined(mesh, name) {
  mesh.name = name;
  addOutline(mesh);
  return mesh;
}

// ---- On the dressing table ------------------------------------------------------------

// Profiles [radius, height] from the axis at the bottom round to the axis at the top.
const BASIN = [[0, 0], [0.07, 0], [0.1, 0.014], [0.152, 0.082], [0.16, 0.09], [0.148, 0.092], [0.09, 0.024], [0, 0.024]];
const JUG = [[0, 0], [0.052, 0], [0.064, 0.035], [0.062, 0.1], [0.042, 0.15], [0.04, 0.18], [0.05, 0.205], [0.044, 0.21], [0, 0.2]];
const CARAFE = [[0, 0], [0.058, 0], [0.064, 0.025], [0.058, 0.1], [0.026, 0.155], [0.017, 0.215], [0.023, 0.225], [0, 0.228]];
const BOTTLE = (h) => [[0, 0], [0.02, 0], [0.021, h * 0.62], [0.009, h * 0.82], [0.008, h], [0, h]];

function grained(profile, at, segments = 20) {
  const g = grainUVs(lathe(profile, segments), 'y');
  return g.translate(...at);
}

function buildTableThings(scene) {
  // In the table's frame: x along the front from its middle, z toward the front.
  const g = new THREE.Group();
  g.name = 'table-things';
  g.position.set(TABLE.at[0], TABLE.h, TABLE.at[1]);
  g.rotation.y = TABLE.yaw;
  const basin = grained(BASIN, [-0.12, 0, 0.0], 28);
  g.add(outlined(new THREE.Mesh(basin, flatMaterial(grainTexture(COLORS.basin, { seed: 81, spread: 0.5, curve: 0.3 }), { tone: 0.15 })), 'basin'));
  // The jug stands in the basin, its handle to the right.
  const handle = new THREE.TorusGeometry(0.042, 0.009, 6, 12, Math.PI * 1.1);
  handle.rotateZ(-Math.PI * 0.55);
  handle.translate(0.06, 0.13, 0);
  const jug = merge([grainUVs(lathe(JUG, 20), 'y'), grainUVs(handle, 'y')]).translate(-0.1, 0.024, -0.01);
  g.add(outlined(new THREE.Mesh(jug, flatMaterial(grainTexture(COLORS.jug, { seed: 82, spread: 0.3 }), { tone: 0.15 })), 'jug'));
  // Glass: the carafe at the left end, three small bottles at the back.
  const glass = merge([
    grained(CARAFE, [-0.34, 0, -0.04]),
    grained(BOTTLE(0.12), [0.08, 0, -0.17], 10),
    grained(BOTTLE(0.14), [0.15, 0, -0.19], 10),
    grained(BOTTLE(0.11), [0.22, 0, -0.16], 10),
  ]);
  g.add(outlined(new THREE.Mesh(glass, flatMaterial(grainTexture(COLORS.glass, { seed: 83, highlight: '#e4eef2' }), { tone: 0.1 })), 'glass'));
  // The little brown box at the front right.
  const box = beam(0.2, 0.05, 0.1, [0.2, 0.025, 0.08], 'x');
  g.add(outlined(new THREE.Mesh(box, flatMaterial(grainTexture(COLORS.box, { seed: 84 }), { tone: 0.15 })), 'box'));
  scene.add(g);
}

// ---- Mirror ---------------------------------------------------------------------------

// On the back wall left of the window (wall metres: s along from the left corner, y up).
export const MIRROR = { s: 0.18, y: 1.8, w: 0.29, h: 0.52, frame: 0.035, nail: 2.37 };

// The glass: pale green-white strokes, the reflection's darker green low down and the one
// white of the painting, the little note the mirror gives.
function paintMirror() {
  const { w, h, frame } = MIRROR;
  const s = surface(w, h, 500, COLORS.mirrorGlass.mid, 91);
  const { ctx, rand, m, cw, ch } = s;
  dabs(s, COLORS.mirrorGlass, { cover: 1.6, len: [0.03, 0.09], width: [0.01, 0.022], spread: 0.25 });
  strokes(ctx, rand, { rect: [0, ch * 0.55, cw, ch * 0.4], count: 26, palette: COLORS.mirrorGlass.dark, len: [m(0.03), m(0.08)], width: [m(0.01), m(0.02)], angle: Math.PI / 2, spread: 0.3 });
  strokes(ctx, rand, { rect: [cw * 0.3, ch * 0.2, cw * 0.3, ch * 0.35], count: 14, palette: '#f4f4ec', len: [m(0.03), m(0.07)], width: [m(0.012), m(0.024)], angle: Math.PI / 2, spread: 0.3, amount: 0.01 });
  // The black frame, painted thick.
  ctx.lineCap = 'butt';
  ctx.strokeStyle = COLORS.mirrorFrame;
  ctx.lineWidth = m(frame) * 2;
  ctx.strokeRect(0, 0, cw, ch);
  return toTexture(s.canvas);
}

function buildMirror(scene) {
  const { s, y, w, h } = MIRROR;
  const g = wallGroup('back');
  const black = flatMaterial(solidTexture(COLORS.mirrorFrame));
  const d = 0.025;
  // BoxGeometry faces: +x, -x, +y, -y, +z (the glass, into the room), -z. Its frame is
  // black already, so it needs no outline.
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [black, black, black, black, flatMaterial(paintMirror()), black]);
  m.position.set(s, y, GAP + d / 2);
  m.name = 'mirror';
  g.add(m);
  scene.add(g);
}

// ---- Towel ----------------------------------------------------------------------------

// On the left wall by the back corner, hanging from a nail: narrow at the nail, widening
// down and to the right to the fold, then the folded end hanging to a point. Outline in
// metres from the nail (x along the wall toward the back corner), cast from the painting's
// towel onto the wall and shortened a little (its bottom about 0.4 m above the floor).
export const TOWEL = { wall: 'left', s: 3.39, y: 2.05 };
const TOWEL_SHAPE = [
  [-0.02, 0], [0.03, 0], [0.07, -0.1], [0.2, -0.55], [0.33, -1.0], [0.42, -1.32], [0.31, -1.42],
  [0.21, -1.6], [0.07, -1.66], [-0.01, -1.38], [-0.08, -1.1], [-0.05, -0.72], [-0.025, -0.1],
];
// The painted lines on it, in the same metres: the folds down the cloth and the folded end,
// and the red-brown stripes.
const TOWEL_FOLDS = [
  [[0.0, -0.1], [-0.02, -0.6], [-0.05, -1.05]],
  [[0.04, -0.12], [0.15, -0.6], [0.3, -1.15]],
  [[-0.06, -1.12], [0.05, -1.6]],
  [[0.38, -1.33], [0.12, -1.62]],
];
const TOWEL_FOLD_EDGE = [[-0.08, -1.1], [0.15, -1.2], [0.42, -1.32]];
const TOWEL_STRIPES = [
  [[-0.03, -0.25], [0.04, -0.33]],
  [[0.03, -0.97], [0.17, -1.0]],
  [[0.11, -1.33], [0.13, -1.45]],
  [[0.21, -1.5], [0.22, -1.56]],
];

function buildTowel(scene) {
  const xs = TOWEL_SHAPE.map((p) => p[0]);
  const ys = TOWEL_SHAPE.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const W = Math.max(...xs) - x0;
  const H = -y0;
  const s = surface(W, H, 360, COLORS.towel.mid, 95);
  const { ctx, rand, m, cw, ch } = s;
  dabs(s, COLORS.towel, { cover: 1.5, len: [0.08, 0.2], width: [0.012, 0.026], spread: 0.18, amount: 0.04 });
  const px = ([x, y]) => [(x - x0) * s.sx, -y * s.sy];
  // The folds' grey-green lines, the red-brown stripes, the folded end's edge.
  for (const f of TOWEL_FOLDS) paintLine(ctx, rand, f.map(px), { width: m(0.008), color: COLORS.towel.dark, wobble: 0.5, alpha: 0.8 });
  for (const st of TOWEL_STRIPES) paintLine(ctx, rand, st.map(px), { width: m(0.014), color: COLORS.towelStripe, wobble: 0.5 });
  paintLine(ctx, rand, TOWEL_FOLD_EDGE.map(px), { width: m(0.012), color: '#4f5a4a', wobble: 0.3 });
  // Its contour, painted, as the towel is flat.
  paintLine(ctx, rand, [...TOWEL_SHAPE, TOWEL_SHAPE[0]].map(px), { width: m(0.016), color: '#4f5a4a', wobble: 0.3 });
  const shape = new THREE.Shape(TOWEL_SHAPE.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ShapeGeometry(shape);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - x0) / W, (uv.getY(i) - y0) / H);
  const mesh = new THREE.Mesh(geo, flatMaterial(toTexture(s.canvas)));
  const g = wallGroup(TOWEL.wall);
  mesh.position.set(TOWEL.s, TOWEL.y, GAP + 0.01);
  mesh.name = 'towel';
  g.add(mesh);
  scene.add(g);
}

// ---- Peg rail, clothes and hat --------------------------------------------------------

// On the back wall above the bed's head (wall metres): the rail, its pegs, and what hangs
// from them as outlines in metres from the peg [x, y].
export const PEG_RAIL = { s0: 1.55, s1: 2.88, y: 1.4, pegs: [1.8, 2.13, 2.44, 2.74] };
// Each cloth hangs pinched at its peg: `len` long, `w` wide, its hem drifting `drift`
// sideways (the painted contours: the long smock drifts left), with `folds` soft folds.
const CLOTHES = [
  // The long blue smock on the first peg, with the painting's pale strokes.
  { peg: 0, color: 'smock', highlight: '#a5bcc6', seed: 101, len: 0.92, w: 0.2, drift: -0.12, folds: 4 },
  // A teal cloth and a navy one, short, on the next two pegs.
  { peg: 1, color: 'tealCloth', seed: 102, len: 0.33, w: 0.13, drift: 0.01, folds: 3 },
  { peg: 2, color: 'navyCloth', seed: 103, len: 0.22, w: 0.12, drift: 0, folds: 3 },
];
// The straw hat: a crown about 0.11 m across and 0.08 m tall on a 0.30 m brim.
const HAT = [[0, -0.012], [0.145, -0.012], [0.15, 0], [0.14, 0.006], [0.058, 0.012], [0.055, 0.06], [0.04, 0.08], [0, 0.082]];

// A hanging cloth in the wall's frame, its top at the origin: a subdivided box bent into a
// narrow shape pinched at the top, soft vertical folds on its front, a wavy hem. Closed,
// so it takes an outline.
function clothGeometry({ len, w, drift, folds, seed }) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 10, 18, 1);
  const pos = geo.getAttribute('position');
  const phase = seed * 1.7;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const t = 0.5 - pos.getY(i);
    const front = pos.getZ(i) > 0;
    const open = THREE.MathUtils.smoothstep(t, 0, 0.3);
    const hw = THREE.MathUtils.lerp(0.012, w / 2, open) * (1 + 0.1 * t);
    const x = u * hw + drift * t ** 1.5;
    let y = -t * len;
    // The hem waves (bottom row only).
    if (t > 0.99) y += 0.018 * Math.sin(u * Math.PI * 1.5 + phase);
    let z = 0;
    if (front) {
      const fold = 0.5 + 0.5 * Math.cos(u * Math.PI * (folds - 0.5) + phase);
      z = (0.012 + 0.02 * open + 0.014 * open * fold) * Math.sqrt(Math.max(0, 1 - 0.85 * u * u));
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / GRAIN_SIZE, pos.getY(i) / GRAIN_SIZE);
  return geo;
}

function buildPegRail(scene) {
  const { s0, s1, y, pegs } = PEG_RAIL;
  const g = wallGroup('back');
  const parts = [beam(s1 - s0, 0.05, 0.026, [(s0 + s1) / 2, y, GAP + 0.013], 'x')];
  for (const s of pegs) parts.push(rod(0.012, 0.011, 0.07, [s, y + 0.008, GAP + 0.06], [Math.PI / 2 - 0.25, 0, 0], 8));
  g.add(outlined(new THREE.Mesh(merge(parts), flatMaterial(grainTexture(COLORS.pegRail, { seed: 104 }), { tone: 0.15 })), 'peg-rail'));
  // Clothes: hanging from their pegs, closed, so outlined.
  for (const c of CLOTHES) {
    const geo = clothGeometry(c);
    geo.translate(pegs[c.peg], y + 0.02, GAP + 0.035);
    const mat = flatMaterial(grainTexture(COLORS[c.color], { seed: c.seed, len: [0.05, 0.16], width: [0.01, 0.024], spread: 0.25, curve: 0.2, highlight: c.highlight }), { tone: 0.15 });
    g.add(outlined(new THREE.Mesh(geo, mat), `clothes-${c.color}`));
  }
  // The straw hat hung by its brim from the last peg, the brim turned about 45 degrees off
  // the wall so from the painter's eye it reads as a tall yellow ellipse above the rail.
  const hat = grainUVs(lathe(HAT, 24), 'x');
  hat.rotateX(Math.PI / 2);
  hat.rotateY(0.8);
  hat.translate(pegs[3] + 0.02, y + 0.09, GAP + 0.12);
  g.add(outlined(new THREE.Mesh(hat, flatMaterial(grainTexture(COLORS.hat, { seed: 105, spread: 0.6, curve: 0.3 }), { tone: 0.15 })), 'hat'));
  scene.add(g);
}

// Painted on the walls: the towel's nail.
export const OBJECT_DECOR = {
  left(line) {
    line([[TOWEL.s - 0.01, TOWEL.y + 0.04], [TOWEL.s + 0.01, TOWEL.y - 0.01]], 0.012, COLORS.cord);
  },
  back(line) {
    // The mirror's cord from its nail to the frame's top corners.
    const { s, y, w, h, nail } = MIRROR;
    line([[s - w * 0.42, y + h / 2], [s, nail], [s + w * 0.42, y + h / 2]], 0.008, COLORS.cord);
  },
};

export function buildObjects(scene) {
  buildTableThings(scene);
  buildMirror(scene);
  buildTowel(scene);
  buildPegRail(scene);
}
