// The room shell, read off the painting: a trapezoid floor plan,
// flat floor and ceiling, four walls painted in short dabs, the green casement window with
// its closed shutters, and the two blue doors. Room frame: the painter's eye (the start
// view) is at x 0, z 0; x runs right, y up, and the back wall is at about z -3.4.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS, surface, dabs, strokes, paintLine, toTexture, flatMaterial } from './paint.js';
import { addOutline } from './outline.js';

// Floor plan corners (x, z) in metres and the ceiling height, fitted so the start view
// matches the painting's back corners, floor lines and ceiling corner. The room narrows
// toward the back and the left back corner is obtuse, as the real room's was.
export const ROOM = {
  height: 2.81,
  corners: { BL: [-1.608, -3.376], BR: [1.372, -3.416], FR: [2.48, 0.6], FL: [-1.856, 0.6] },
};
const H = ROOM.height;

// Each wall runs from corner a to corner b, seen from inside with a on the left. Local
// frame: x along the wall, y up, z into the room.
function makeWall(name, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  return {
    name,
    a,
    b,
    len,
    along: new THREE.Vector3(dx / len, 0, dz / len),
    normal: new THREE.Vector3(-dz / len, 0, dx / len),
  };
}
const { BL, BR, FR, FL } = ROOM.corners;
export const WALLS = {
  back: makeWall('back', BL, BR),
  right: makeWall('right', BR, FR),
  front: makeWall('front', FR, FL),
  left: makeWall('left', FL, BL),
};
const WALL_LIST = Object.values(WALLS);

// A group in a wall's local frame, for fixing things to that wall.
export function wallGroup(name) {
  const w = WALLS[name];
  const g = new THREE.Group();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(w.along, new THREE.Vector3(0, 1, 0), w.normal));
  g.position.set(w.a[0], 0, w.a[1]);
  g.name = `wall-${name}`;
  return g;
}

// Pushes (x, z) inside the floor plan, at least `margin` from every wall. The plan is
// convex, so pushing out of each wall in turn slides a walker along the walls.
export function keepInside(x, z, margin) {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const w of WALL_LIST) {
      const d = (x - w.a[0]) * w.normal.x + (z - w.a[1]) * w.normal.z;
      if (d < margin) {
        x += w.normal.x * (margin - d);
        z += w.normal.z * (margin - d);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [x, z];
}

// Openings, in wall-local metres (s along the wall from its corner a, y up), read off the
// painting by casting its points onto the fitted walls. The window's top is above the
// painting's top edge, so it runs up to just under the ceiling.
export const WINDOW = { wall: 'back', s0: 0.4, s1: 1.51, y0: 1.186, y1: 2.74, depth: 0.34, setback: 0.08 };
// Both doors are the same: a leaf with a tall upper panel, a small middle one and a tall
// lower one (heights from the right door, which the left door's rail lines agree with).
const DOOR = { w: 0.85, h: 2.2, d: 0.035, stile: 0.14, panels: [[0.2, 1.04], [1.15, 1.36], [1.46, 2.08]], casing: 0.08 };
const DOORS = [
  { wall: 'left', s0: 2.367, leaf: COLORS.leftDoor, panel: COLORS.leftDoorPanel, casing: COLORS.leftCasing, casingLine: COLORS.leftDoorLine, seed: 31 },
  { wall: 'right', s0: 2.015, leaf: COLORS.rightDoor, panel: COLORS.rightDoorPanel, casing: COLORS.rightDoor.mid, casingLine: COLORS.rightCasingLine, seed: 37 },
];

// Texture density for the big surfaces (pixels per metre).
const PX_WALL = 360;
const PX_FLOOR = 440;
const PX_SMALL = 300;
// Gap between a wall and anything fixed to it, so outlines do not fight the wall's depth.
const GAP = 0.006;

// A canvas pixel at (s, y) in surface metres, y up from the bottom edge.
const at = (s, x, y) => [x * s.sx, s.ch - y * s.sy];

function rectLine(s, x0, y0, x1, y1, color, width) {
  paintLine(s.ctx, s.rand, [at(s, x0, y0), at(s, x1, y0), at(s, x1, y1), at(s, x0, y1), at(s, x0, y0)], { width: s.m(width), color });
}

// ---- Walls ----------------------------------------------------------------------------

// Soft blue strokes over the whole wall, mostly upright as the painting's, then its painted
// contours: the corner lines at both ends, the line under the ceiling and the darker blue
// line along the floor.
function paintWall(w, palette, seed, extra) {
  const s = surface(w.len, H, PX_WALL, palette.mid, seed);
  dabs(s, palette, { cover: 1.3, len: [0.1, 0.26], width: [0.03, 0.06], spread: 0.35, amount: 0.02 });
  const { ctx, rand, m, cw, ch } = s;
  paintLine(ctx, rand, [[0, 0], [0, ch]], { width: m(0.03), color: COLORS.cornerLine });
  paintLine(ctx, rand, [[cw, 0], [cw, ch]], { width: m(0.03), color: COLORS.cornerLine });
  paintLine(ctx, rand, [[0, 0], [cw, 0]], { width: m(0.035), color: COLORS.ceilingLine });
  paintLine(ctx, rand, [[0, ch], [cw, ch]], { width: m(0.05), color: COLORS.skirting });
  extra?.(s);
  return toTexture(s.canvas);
}

function wallGeometry(len, hole) {
  const shape = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(len, 0),
    new THREE.Vector2(len, H),
    new THREE.Vector2(0, H),
  ]);
  if (hole) {
    const { s0, s1, y0, y1 } = hole;
    shape.holes.push(
      new THREE.Path([new THREE.Vector2(s0, y0), new THREE.Vector2(s0, y1), new THREE.Vector2(s1, y1), new THREE.Vector2(s1, y0)]),
    );
  }
  const geo = new THREE.ShapeGeometry(shape);
  // ShapeGeometry's UVs are the shape's metres: map the whole wall onto its canvas.
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / len, uv.getY(i) / H);
  return geo;
}

const WALL_PAINT = {
  back: { palette: COLORS.backWall, seed: 101 },
  right: { palette: COLORS.rightWall, seed: 102 },
  left: { palette: COLORS.leftWall, seed: 103 },
  // The wall behind the painter is not in the painting: the left wall's paler blue.
  front: { palette: COLORS.leftWall, seed: 104 },
};

function buildWall(scene, name, decor) {
  const w = WALLS[name];
  const hole = WINDOW.wall === name ? WINDOW : null;
  const { palette, seed } = WALL_PAINT[name];
  const map = paintWall(w, palette, seed, (s) => {
    // The window's opening gets a dark contour on the wall, as in the painting.
    if (hole) rectLine(s, hole.s0, hole.y0, hole.s1, hole.y1, COLORS.windowFrame, 0.025);
    // Cords and nails of what hangs on this wall, in wall metres.
    const line = (pts, width, color) => paintLine(s.ctx, s.rand, pts.map(([x, y]) => at(s, x, y)), { width: s.m(width), color, wobble: 0.3 });
    for (const d of decor) d[name]?.(line);
  });
  const g = wallGroup(name);
  const mesh = new THREE.Mesh(wallGeometry(w.len, hole), flatMaterial(map));
  mesh.name = `wall-${name}`;
  g.add(mesh);
  scene.add(g);
}

// ---- Floor and ceiling ----------------------------------------------------------------

// A flat polygon over the floor plan, UVs spread over its bounding box (u along x, v from
// the front (0) to the back (1)).
function planGeometry(flip) {
  const pts = [BL, BR, FR, FL];
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  // Shape y is -z for the floor (turned up) and z for the ceiling (turned down).
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, flip ? z : -z)));
  const geo = new THREE.ShapeGeometry(shape);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const z = flip ? uv.getY(i) : -uv.getY(i);
    uv.setXY(i, (uv.getX(i) - box.x0) / (box.x1 - box.x0), (box.z1 - z) / (box.z1 - box.z0));
  }
  geo.rotateX(flip ? Math.PI / 2 : -Math.PI / 2);
  return { geo, w: box.x1 - box.x0, d: box.z1 - box.z0, box };
}

// Long strokes along the boards (front to back), pale ridges of impasto along them, and the
// green joint lines: long runs with gaps and short steps across, like the painting's floor.
function paintFloor(w, d) {
  const c = COLORS.floor;
  const s = surface(w, d, PX_FLOOR, c.mid, 7);
  const { ctx, rand, m, cw, ch } = s;
  const along = Math.PI / 2;
  strokes(ctx, rand, {
    rect: [0, 0, cw, ch],
    count: Math.round((w * d * 1.6) / (0.35 * 0.022)),
    palette: c,
    weights: [0.2, 0.6, 0.2],
    len: [m(0.18), m(0.52)],
    width: [m(0.012), m(0.032)],
    angle: along,
    spread: 0.09,
    curve: 0.06,
    alpha: [0.6, 0.9],
    amount: 0.035,
  });
  // Impasto ridges: thin light streaks (the sampled light tint, a little lifted).
  strokes(ctx, rand, {
    rect: [0, 0, cw, ch],
    count: Math.round(w * d * 90),
    palette: c.light,
    amount: 0.08,
    len: [m(0.06), m(0.22)],
    width: [m(0.003), m(0.008)],
    angle: along,
    spread: 0.12,
    curve: 0.08,
    alpha: [0.5, 0.9],
  });
  // Joints: a board every 0.26-0.36 m across the room.
  const xs = [];
  for (let x = 0.1 + rand() * 0.2; x < w; x += 0.26 + rand() * 0.1) xs.push(x);
  const jw = 0.016;
  for (let k = 0; k < xs.length; k++) {
    let z = rand() * 0.6;
    while (z < d) {
      const run = 0.35 + rand() * 1.1;
      const z1 = Math.min(d, z + run);
      if (rand() < 0.7) {
        paintLine(ctx, rand, [at(s, xs[k], z), at(s, xs[k], z1)], { width: m(jw * (0.8 + rand() * 0.5)), color: COLORS.floorJoint, wobble: 0.35 });
        // A step across to the next board at the run's end, now and then.
        if (k + 1 < xs.length && rand() < 0.55) {
          paintLine(ctx, rand, [at(s, xs[k], z1), at(s, xs[k + 1], z1)], { width: m(jw), color: COLORS.floorJoint, wobble: 0.35 });
        }
      }
      z = z1 + 0.15 + rand() * 0.5;
    }
  }
  return toTexture(s.canvas);
}

function buildFloor(scene) {
  const { geo, w, d } = planGeometry(false);
  const mesh = new THREE.Mesh(geo, flatMaterial(paintFloor(w, d)));
  mesh.name = 'floor';
  scene.add(mesh);
}

function buildCeiling(scene) {
  const { geo, w, d } = planGeometry(true);
  const s = surface(w, d, 200, COLORS.ceiling.mid, 11);
  dabs(s, COLORS.ceiling, { cover: 1.1, len: [0.1, 0.22], width: [0.035, 0.06] });
  const mesh = new THREE.Mesh(geo, flatMaterial(toTexture(s.canvas)));
  mesh.position.y = H;
  mesh.name = 'ceiling';
  scene.add(mesh);
}

// ---- Window ---------------------------------------------------------------------------

function box(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function outlined(mesh, name) {
  mesh.name = name;
  addOutline(mesh);
  return mesh;
}

// One casement: stiles, top and bottom rails and two glazing bars (three rows of panes, as
// painted), merged into one mesh. x0 is its left edge, y0 its bottom, z its front face.
function casementGeometry(x0, y0, w, h, z) {
  const st = 0.055;
  const top = 0.055;
  const bottom = 0.075;
  const bar = 0.03;
  const d = 0.045;
  const zc = z - d / 2;
  const parts = [
    box(st, h, d, x0 + st / 2, y0 + h / 2, zc),
    box(st, h, d, x0 + w - st / 2, y0 + h / 2, zc),
    box(w - 2 * st, top, d, x0 + w / 2, y0 + h - top / 2, zc),
    box(w - 2 * st, bottom, d, x0 + w / 2, y0 + bottom / 2, zc),
  ];
  const inner = h - top - bottom;
  const pane = (inner - 2 * bar) / 3;
  for (let i = 1; i <= 2; i++) {
    parts.push(box(w - 2 * st, bar * 0.8, d * 0.7, x0 + w / 2, y0 + bottom + i * pane + (i - 0.5) * bar, zc));
  }
  return mergeGeometries(parts);
}

function paintShutter(w, h, seed) {
  const c = COLORS.shutters;
  const s = surface(w, h, PX_SMALL, c.mid, seed);
  const { ctx, rand, m, cw, ch } = s;
  // Long, nearly straight vertical strokes, as the panes are painted (short wiggles read as
  // a printed pattern), then a few lighter yellow bands on top.
  strokes(ctx, rand, { rect: [0, 0, cw, ch], count: Math.round((w * h * 1.4) / (0.3 * 0.022)), palette: c, weights: [0.2, 0.6, 0.2], len: [m(0.18), m(0.42)], width: [m(0.014), m(0.03)], angle: Math.PI / 2, spread: 0.04, curve: 0.05, amount: 0.02 });
  strokes(ctx, rand, { rect: [0, 0, cw, ch], count: Math.round(w * h * 30), palette: c.highlight, len: [m(0.2), m(0.45)], width: [m(0.02), m(0.04)], angle: Math.PI / 2, spread: 0.03, curve: 0.04, alpha: [0.45, 0.75] });
  // Plank joints.
  for (let x = 0.09; x < w - 0.02; x += 0.09) {
    paintLine(ctx, rand, [at(s, x, 0), at(s, x, h)], { width: m(0.006), color: c.dark, alpha: 0.6 });
  }
  return toTexture(s.canvas);
}

function buildWindow(scene) {
  const { s0, s1, y0, y1, depth, setback } = WINDOW;
  const g = wallGroup(WINDOW.wall);
  const W = s1 - s0;
  const Hh = y1 - y0;
  const cx = (s0 + s1) / 2;
  const cy = (y0 + y1) / 2;

  // Reveals: the wall's thickness round the opening, in the back wall's blue, each face a
  // touch lighter or darker by its direction.
  const rs = surface(0.4, 0.4, PX_SMALL, COLORS.backWall.mid, 21);
  dabs(rs, COLORS.backWall, { cover: 1.2 });
  const revealMat = flatMaterial(toTexture(rs.canvas), { tone: 0.1 });
  const reveal = (w, h, rotX, rotY, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), revealMat);
    m.rotation.set(rotX, rotY, 0, 'YXZ');
    m.position.set(x, y, z);
    m.name = 'window-reveal';
    g.add(m);
  };
  reveal(depth, Hh, 0, Math.PI / 2, s0, cy, -depth / 2);
  reveal(depth, Hh, 0, -Math.PI / 2, s1, cy, -depth / 2);
  reveal(W, depth, -Math.PI / 2, 0, cx, y0, -depth / 2);
  reveal(W, depth, Math.PI / 2, 0, cx, y1, -depth / 2);

  // Outer frame: dark green, set back from the room's face of the wall.
  const fs = surface(0.3, 0.3, PX_SMALL, COLORS.windowFrame, 22);
  dabs(fs, { dark: COLORS.windowGreen.dark, mid: COLORS.windowFrame, light: COLORS.windowGreen.mid }, { cover: 1, len: [0.03, 0.08], width: [0.01, 0.02] });
  const frameMat = flatMaterial(toTexture(fs.canvas), { tone: 0.12 });
  const fw = 0.065;
  const fd = 0.07;
  const inset = 0.004;
  const fz = -setback - fd / 2;
  const frame = mergeGeometries([
    box(fw, Hh - 2 * inset, fd, s0 + inset + fw / 2, cy, fz),
    box(fw, Hh - 2 * inset, fd, s1 - inset - fw / 2, cy, fz),
    box(W - 2 * inset - 2 * fw, fw, fd, cx, y1 - inset - fw / 2, fz),
    box(W - 2 * inset - 2 * fw, fw, fd, cx, y0 + inset + fw / 2, fz),
  ]);
  g.add(outlined(new THREE.Mesh(frame, frameMat), 'window-frame'));

  // The two casements, closed, standing a little proud of the frame.
  const ls = surface(0.3, 0.3, PX_SMALL, COLORS.windowGreen.mid, 23);
  dabs(ls, COLORS.windowGreen, { cover: 1, len: [0.03, 0.08], width: [0.01, 0.02] });
  const leafMat = flatMaterial(toTexture(ls.canvas), { tone: 0.12 });
  const ix0 = s0 + inset + fw + 0.004;
  const iw = W - 2 * (inset + fw + 0.004);
  const ih = Hh - 2 * (inset + fw + 0.004);
  const iy0 = y0 + inset + fw + 0.004;
  const lw = (iw - 0.004) / 2;
  const lz = -setback + 0.01;
  g.add(outlined(new THREE.Mesh(casementGeometry(ix0, iy0, lw, ih, lz), leafMat), 'window-casement-left'));
  g.add(outlined(new THREE.Mesh(casementGeometry(ix0 + lw + 0.004, iy0, lw, ih, lz), leafMat), 'window-casement-right'));

  // Closed shutters outside, seen through the panes as the painting's yellow-green.
  const sw = (W - 0.012) / 2;
  const sh = Hh - 0.008;
  // One painting per shutter (its own seed), so the two sides do not repeat.
  for (const [i, x] of [s0 + 0.004 + sw / 2, s1 - 0.004 - sw / 2].entries()) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.03), flatMaterial(paintShutter(sw, sh, 24 + i * 5)));
    m.position.set(x, cy, -depth + 0.035);
    m.name = 'window-shutter';
    g.add(m);
  }
  scene.add(g);
}

// ---- Doors ----------------------------------------------------------------------------

// The leaf's face: strokes up and down the door and the panels' painted outlines.
function paintDoorFace(door) {
  const s = surface(DOOR.w, DOOR.h, PX_SMALL, door.leaf.mid, door.seed);
  const { ctx, rand, m, cw, ch } = s;
  strokes(ctx, rand, {
    rect: [0, 0, cw, ch],
    // Half-size, quieter strokes so the panel lines read (design review).
    count: Math.round((DOOR.w * DOOR.h * 1.3) / (0.085 * 0.015)),
    palette: door.leaf,
    weights: [0.12, 0.76, 0.12],
    len: [m(0.045), m(0.125)],
    width: [m(0.01), m(0.02)],
    angle: Math.PI / 2,
    spread: 0.12,
    alpha: [0.45, 0.75],
    amount: 0.02,
  });
  for (const [p0, p1] of DOOR.panels) rectLine(s, DOOR.stile, p0, DOOR.w - DOOR.stile, p1, door.panel, 0.033);
  return toTexture(s.canvas);
}

function paintPlain(w, h, palette, seed) {
  const s = surface(w, h, PX_SMALL, palette.mid, seed);
  dabs(s, palette, { cover: 1, len: [0.04, 0.1], width: [0.01, 0.02] });
  return toTexture(s.canvas);
}

// A casing strip with painted lines along both long edges (vertical strips: left and right
// edges; the head: top and bottom).
function paintCasing(w, h, base, line, seed) {
  const s = surface(w, h, PX_SMALL, base, seed);
  const { ctx, rand, m, cw, ch } = s;
  strokes(ctx, rand, { rect: [0, 0, cw, ch], count: Math.round((w * h * 1.2) / (0.08 * 0.015)), palette: base, len: [m(0.04), m(0.12)], width: [m(0.01), m(0.02)], angle: w < h ? Math.PI / 2 : 0, spread: 0.15 });
  const edges = w < h ? [[[0, 0], [0, ch]], [[cw, 0], [cw, ch]]] : [[[0, 0], [cw, 0]], [[0, ch], [cw, ch]]];
  for (const e of edges) paintLine(ctx, rand, e, { width: m(0.022), color: line });
  return toTexture(s.canvas);
}

function buildDoor(scene, door) {
  const g = wallGroup(door.wall);
  const { w, h, d, casing: cw } = DOOR;
  const side = flatMaterial(paintPlain(0.4, 0.4, door.leaf, door.seed + 1), { tone: 0.1 });
  const face = flatMaterial(paintDoorFace(door));
  // BoxGeometry faces: +x, -x, +y, -y, +z (into the room), -z.
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, face, side]);
  leaf.position.set(door.s0 + w / 2, h / 2, GAP + d / 2);
  g.add(outlined(leaf, `door-${door.wall}`));
  // The casing stands a little prouder than the leaf, as an architrave does.
  const cd = 0.045;
  const jamb = flatMaterial(paintCasing(cw, h + cw, door.casing, door.casingLine, door.seed + 2));
  const head = flatMaterial(paintCasing(w + 2 * cw, cw, door.casing, door.casingLine, door.seed + 3));
  for (const x of [door.s0 - cw / 2, door.s0 + w + cw / 2]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(cw, h + cw, cd), jamb);
    m.position.set(x, (h + cw) / 2, GAP + cd / 2);
    g.add(outlined(m, `door-${door.wall}-casing`));
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * cw, cw, cd), head);
  top.position.set(door.s0 + w / 2, h + cw / 2, GAP + cd / 2);
  g.add(outlined(top, `door-${door.wall}-head`));
  scene.add(g);
}

// Builds the shell a step at a time, letting the page breathe between the painters.
// `decor`: objects of per-wall painters ({ back(line) {...} }) for cords and nails.
// Returns the walker's colliders: none, the walls are kept by keepInside().
export async function buildRoom(scene, breathe, decor = []) {
  buildFloor(scene);
  await breathe();
  for (const name of ['back', 'right', 'left', 'front']) {
    buildWall(scene, name, decor);
    await breathe();
  }
  buildCeiling(scene);
  await breathe();
  buildWindow(scene);
  await breathe();
  for (const door of DOORS) buildDoor(scene, door);
  return [];
}
