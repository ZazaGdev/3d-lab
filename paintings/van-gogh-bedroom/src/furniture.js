// The furniture, read off the painting: the big yellow bed in the back right corner, the two
// rush-seated chairs and the little dressing table under the window. Each piece is a few
// merged meshes in the painted look; every outlined mesh is closed.
import * as THREE from 'three';
import { COLORS, surface, strokes, paintLine, toTexture, flatMaterial, grainTexture } from './paint.js';
import { addOutline } from './outline.js';
import { beam, rod, soft, merge, grainUVs } from './shapes.js';

// Where each piece stands in the room frame (metres; yaw turns the piece's own +z, its foot
// or front, about the vertical), fitted so the start view lines up with the painting.
// Bed: `at` is the head-left post's centre; w and l the post spacing across and along.
export const BED = { at: [0.155, -3.2], yaw: 0.14, w: 1.16, l: 2.0, foot: 1.33, head: 1.3, post: 0.085 };
// Table: `at` is the middle of its top; w across the front, d front to back, h to the top;
// the legs stand `inset` in from the top's sides and front and back.
export const TABLE = { at: [-0.92, -2.89], yaw: 0.25, w: 0.86, d: 0.55, h: 0.82, inset: [0.16, 0.075] };
// Chairs: `at` is the middle of the seat; both face the bed, their ladder backs to the left.
export const CHAIRS = [
  // Refitted with yaw free to its seat corners, near front foot and back top (design
  // review): turned about 18 degrees toward the painter so the seat's near edge runs nearly
  // level, as painted, instead of reading as a long bench.
  // Its seat is narrower (w, across x; the default SEAT_W is 0.44) so it reads as a chair, not
  // a bench: from the start view the seat's x edge is the one running back to the right, and
  // the painting shows it much shorter than the front edge. An entry may also set a seat
  // depth d (front to back; the default SEAT_D is 0.42), which this one keeps: a shallower
  // seat shortens the front edge, away from the painting.
  { name: 'chair-front', at: [-1.103, -1.97], yaw: 1.263, w: 0.26 },
  // Moved 5 cm left of its fit so its seat clears the bed's head post (about 2 cm to the
  // post, the back wall and the table).
  { name: 'chair-back', at: [-0.19, -3.08], yaw: 1.15 },
];
export const SEAT_H = 0.45;
export const SEAT_W = 0.44; // a chair's seat across its x, unless its entry has a `w`
export const SEAT_D = 0.42; // and front to back (z), unless its entry has a `d`

function placed(name, at, yaw) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(at[0], 0, at[1]);
  g.rotation.y = yaw;
  return g;
}

function outlined(mesh, name) {
  mesh.name = name;
  addOutline(mesh);
  return mesh;
}

// ---- Bed ------------------------------------------------------------------------------

// The boards' wavy top rails, as drops below the post tops across the board (0 at the left
// post, 1 at the right): up in a hump left of the middle, down in a dip, up to the right.
const FOOT_TOP = [[0, 0.08], [0.3, 0.035], [0.66, 0.11], [0.9, 0.07], [1, 0.05]];
const HEAD_TOP = [[0, 0.07], [0.35, 0.04], [0.7, 0.09], [1, 0.05]];
const RAIL = 0.08; // depth of the top rail band
const BOTTOM = [0.2, 0.31]; // bottom rail, from and to
const PLANK = 0.14;

function curveAt(drops, u) {
  for (let i = 1; i < drops.length; i++) {
    const [u0, d0] = drops[i - 1];
    const [u1, d1] = drops[i];
    if (u <= u1) {
      const t = (u - u0) / (u1 - u0);
      const s = t * t * (3 - 2 * t);
      return d0 + (d1 - d0) * s;
    }
  }
  return drops[drops.length - 1][1];
}

// The face of a board: vertical strokes, the orange lines between the planks, under the top
// rail and round the bottom rail, and the posts' edges. Canvas x runs from the left post's
// outer edge, y up from the floor.
function paintBoard(w, h, drops, seed) {
  const P = BED.post;
  const W = w + P;
  const s = surface(W, h, 300, COLORS.bed.mid, seed);
  const { ctx, rand, m, cw, ch } = s;
  strokes(ctx, rand, {
    rect: [0, 0, cw, ch],
    count: Math.round((W * h * 1.6) / (0.16 * 0.022)),
    palette: COLORS.bed,
    len: [m(0.08), m(0.24)],
    width: [m(0.014), m(0.03)],
    angle: Math.PI / 2,
    spread: 0.06,
    curve: 0.08,
    alpha: [0.6, 0.95],
    amount: 0.035,
  });
  const px = (x, y) => [(x + P / 2) * s.sx, ch - y * s.sy];
  const top = (x) => h - curveAt(drops, x / w);
  const line = (pts, width = 0.013) => paintLine(ctx, rand, pts, { width: m(width), color: COLORS.bedLine, wobble: 0.3 });
  // Under the top rail, along its curve.
  const under = [];
  for (let i = 0; i <= 24; i++) {
    const x = P / 2 + ((w - P) * i) / 24;
    under.push(px(x, top(x) - RAIL));
  }
  line(under, 0.016);
  // Round the bottom rail.
  line([px(P / 2, BOTTOM[1]), px(w - P / 2, BOTTOM[1])]);
  line([px(P / 2, BOTTOM[0]), px(w - P / 2, BOTTOM[0])], 0.01);
  // Between the planks.
  for (let x = P / 2 + PLANK; x < w - P / 2 - 0.05; x += PLANK * (0.9 + rand() * 0.2)) {
    line([px(x, BOTTOM[1] + 0.02), px(x + (rand() - 0.5) * 0.01, top(x) - RAIL - 0.02)], 0.011);
  }
  // The posts' inner edges.
  for (const x of [P / 2, w - P / 2]) line([px(x, BOTTOM[0]), px(x, top(x))], 0.01);
  return toTexture(s.canvas);
}

// A board between two posts (posts included), in a frame with x across from the left
// post's centre, y up and z out of the bed. One mesh, its UVs the canvas of paintBoard.
function boardGeometry(w, h, drops) {
  const P = BED.post;
  const x0 = P / 2;
  const x1 = w - P / 2;
  const top = (x) => h - curveAt(drops, x / w);
  const n = 24;
  const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
  const extrude = (shape, depth, z) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, z - depth / 2);
    return g;
  };
  const panel = new THREE.Shape();
  panel.moveTo(x0, BOTTOM[1]);
  panel.lineTo(x1, BOTTOM[1]);
  for (let i = n; i >= 0; i--) panel.lineTo(xs[i], top(xs[i]) - RAIL + 0.005);
  panel.closePath();
  const rail = new THREE.Shape();
  rail.moveTo(xs[0], top(xs[0]));
  for (let i = 1; i <= n; i++) rail.lineTo(xs[i], top(xs[i]));
  for (let i = n; i >= 0; i--) rail.lineTo(xs[i], top(xs[i]) - RAIL);
  rail.closePath();
  const parts = [
    extrude(panel, 0.03, -0.01),
    extrude(rail, 0.06, 0),
    new THREE.BoxGeometry(x1 - x0, BOTTOM[1] - BOTTOM[0], 0.06).translate(w / 2, (BOTTOM[0] + BOTTOM[1]) / 2, 0),
  ];
  for (const x of [0, w]) {
    parts.push(new THREE.BoxGeometry(P, h, P).translate(x, h / 2, 0));
    // A cap a little wider than the post.
    parts.push(new THREE.BoxGeometry(P + 0.024, 0.03, P + 0.024).translate(x, h - 0.03, 0));
  }
  const geo = merge(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  // Planar UVs: the board's canvas seen from the front.
  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + P / 2) / (w + P);
    uv[i * 2 + 1] = pos.getY(i) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// The red blanket: a w x h x d slab centred on the origin, domed about 0.09 m in the middle
// with rounded shoulders, its near side (-x, toward the painter) falling over the side
// board lowest at the middle of its length, so its lower edge bulges in a curve as painted.
function blanketGeometry(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d, 20, 6, 24);
  const pos = geo.getAttribute('position');
  const DOME = 0.09;
  const DROP = 0.09;
  const LIFT = 0.1;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (2 * x) / w;
    const s = (2 * y) / h;
    const v = (2 * z) / d;
    const up = (s + 1) / 2;
    // Round the top edges in (a soft mound, not a slab).
    x *= 1 - 0.1 * Math.max(0, s) ** 2;
    // The dome, highest in the middle, easing off to the ends and sides.
    y += DOME * (1 - u * u) * (1 - v ** 4) * up;
    // The near side hangs lower in the middle of its length and its ends tuck up to the
    // side board's top, so its lower edge is one convex curve.
    const near = THREE.MathUtils.smoothstep(-u, 0.3, 1);
    // (The foot end tucks up further, as painted against the foot post.)
    const lift = v > 0 ? LIFT * 1.8 : LIFT;
    y -= (DROP * near * (1 - v * v) - lift * v * v) * (1 - up);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return grainUVs(geo, 'z');
}

function buildBed(scene) {
  const { w, l, post: P } = BED;
  const g = placed('bed', BED.at, BED.yaw);
  // Footboard (its face toward the foot, +z) and headboard (face toward the wall).
  const foot = new THREE.Mesh(boardGeometry(w, BED.foot, FOOT_TOP), flatMaterial(paintBoard(w, BED.foot, FOOT_TOP, 51), { tone: 0.12 }));
  foot.position.z = l;
  g.add(outlined(foot, 'bed-footboard'));
  const head = new THREE.Mesh(boardGeometry(w, BED.head, HEAD_TOP), flatMaterial(paintBoard(w, BED.head, HEAD_TOP, 52), { tone: 0.12 }));
  g.add(outlined(head, 'bed-headboard'));

  // Side boards between the posts, as tall as the painting's.
  const wood = flatMaterial(grainTexture(COLORS.bed, { seed: 53 }), { tone: 0.18 });
  const rails = merge([0, w].map((x) => beam(0.05, 0.36, l - P, [x, 0.38, l / 2], 'z')));
  g.add(outlined(new THREE.Mesh(rails, wood), 'bed-rails'));

  // Mattress in the sheet, the blanket over the lower part hanging down over the side
  // boards, two plump pillows at the head.
  const sheet = flatMaterial(grainTexture(COLORS.sheet, { seed: 54, len: [0.08, 0.22], width: [0.015, 0.035], spread: 0.4, curve: 0.3 }), { tone: 0.15 });
  const mattress = soft(w - 0.06, 0.22, l - 0.1, 0.06, [w / 2, 0.6, l / 2], 'z');
  g.add(outlined(new THREE.Mesh(mattress, sheet), 'bed-mattress'));
  // Short, scratchy strokes, as painted, rather than long curls.
  const red = flatMaterial(grainTexture(COLORS.blanket, { seed: 55, len: [0.04, 0.1], width: [0.016, 0.03], spread: 0.6, curve: 0.15 }), { tone: 0.15 });
  const bl = 1.25;
  const blanket = blanketGeometry(w + 0.1, 0.32, bl).translate(w / 2, 0.6, l - 0.06 - bl / 2);
  g.add(outlined(new THREE.Mesh(blanket, red), 'bed-blanket'));
  const pillowMat = flatMaterial(grainTexture(COLORS.pillow, { seed: 56, len: [0.06, 0.16], width: [0.014, 0.03], spread: 0.8, curve: 0.35 }), { tone: 0.15 });
  // Two plump square-ish pillows, propped about 30 degrees up against the headboard.
  const pillows = merge(
    [0.26, 0.74].map((u, i) => {
      const p = soft(0.58, 0.14, 0.4, 0.065, [0, 0, 0], 'x', 4);
      p.rotateX(0.52 + i * 0.06);
      p.rotateY((i - 0.5) * 0.1);
      return p.translate(w * u, 0.86, 0.24);
    }),
  );
  g.add(outlined(new THREE.Mesh(pillows, pillowMat), 'bed-pillows'));
  scene.add(g);
  return g;
}

// ---- Chairs ---------------------------------------------------------------------------

// The rush seat: four triangles of strokes, each running along its own edge, and the
// red-brown lines from the corners to the middle where the rush crosses.
function paintRush(width = SEAT_W, depth = SEAT_D) {
  const s = surface(width, 0.44 * (depth / SEAT_D), 400, COLORS.rush.mid, 61);
  const { ctx, rand, m, cw, ch } = s;
  const c = [cw / 2, ch / 2];
  const corners = [[0, 0], [cw, 0], [cw, ch], [0, ch]];
  for (let k = 0; k < 4; k++) {
    const a = corners[k];
    const b = corners[(k + 1) % 4];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
    ctx.clip();
    strokes(ctx, rand, {
      rect: [0, 0, cw, ch],
      count: 260,
      palette: COLORS.rush,
      len: [m(0.06), m(0.16)],
      width: [m(0.008), m(0.016)],
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      spread: 0.1,
      curve: 0.1,
      alpha: [0.7, 1],
      amount: 0.04,
    });
    ctx.restore();
  }
  for (const a of corners) paintLine(ctx, rand, [a, c], { width: m(0.008), color: COLORS.rushLine, wobble: 0.4 });
  return toTexture(s.canvas);
}

// A chair in its own frame: seat middle on the floor at the origin, front toward +z. `k`
// scales its width (x) and `kd` its depth (z): the legs, stretchers and ladder slats follow the seat.
function chairGeometry(k = 1, kd = 1) {
  const hw = 0.2 * k;
  const hd = 0.19 * kd;
  const H = SEAT_H;
  const parts = [];
  for (const x of [-hw, hw]) {
    // Front legs to the seat; back legs carry on up as the ladder back's posts.
    parts.push(rod(0.021, 0.018, H, [x, H / 2, hd]));
    parts.push(rod(0.022, 0.017, 0.96, [x * 0.97, 0.48, -hd]));
  }
  const along = (len, at) => rod(0.014, 0.014, len, at, [0, 0, Math.PI / 2]);
  const across = (len, at) => rod(0.014, 0.014, len, at, [Math.PI / 2, 0, 0]);
  // Seat frame and stretchers: two on the front, two on each side, one at the back.
  for (const y of [H - 0.02, 0.24, 0.12]) parts.push(along(2 * hw, [0, y, hd]));
  for (const y of [H - 0.02, 0.15]) parts.push(along(2 * hw, [0, y, -hd]));
  for (const x of [-hw, hw]) for (const y of [H - 0.02, 0.26, 0.13]) parts.push(across(2 * hd, [x, y, 0]));
  // Three ladder slats.
  for (const y of [0.62, 0.75, 0.88]) parts.push(beam(2 * hw - 0.03, 0.05, 0.016, [0, y, -hd - 0.004], 'x'));
  return merge(parts);
}

function buildChair(scene, c, wood, rush, geo) {
  const g = placed(c.name, c.at, c.yaw);
  g.add(outlined(new THREE.Mesh(geo, wood), `${c.name}-frame`));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(c.w ?? SEAT_W, 0.035, c.d ?? SEAT_D), rush);
  seat.position.y = SEAT_H + 0.0;
  g.add(outlined(seat, `${c.name}-seat`));
  scene.add(g);
  return g;
}

// ---- Dressing table -------------------------------------------------------------------

function buildTable(scene) {
  const { w, d, h } = TABLE;
  const g = placed('table', TABLE.at, TABLE.yaw);
  const t = 0.035;
  const top = beam(w, t, d, [0, h - t / 2, 0], 'x');
  g.add(outlined(new THREE.Mesh(top, flatMaterial(grainTexture(COLORS.tableTop, { seed: 71 }), { tone: 0.12 })), 'table-top'));
  const lx = w / 2 - TABLE.inset[0];
  const lz = d / 2 - TABLE.inset[1];
  const ay = h - t - 0.05;
  const parts = [];
  for (const x of [-lx, lx]) for (const z of [-lz, lz]) parts.push(beam(0.045, h - t, 0.045, [x, (h - t) / 2, z], 'y'));
  parts.push(beam(2 * lx, 0.1, 0.022, [0, ay, lz], 'x'));
  parts.push(beam(2 * lx, 0.1, 0.022, [0, ay, -lz], 'x'));
  for (const x of [-lx, lx]) parts.push(beam(0.022, 0.1, 2 * lz, [x, ay, 0], 'z'));
  // The drawer front, a little proud of the apron, and its knob.
  parts.push(beam(0.34, 0.07, 0.014, [0.05, ay, lz + 0.017], 'x'));
  parts.push(rod(0.012, 0.012, 0.025, [0.05, ay, lz + 0.034], [Math.PI / 2, 0, 0], 8));
  const body = new THREE.Mesh(merge(parts), flatMaterial(grainTexture(COLORS.table, { seed: 72 }), { tone: 0.16 }));
  g.add(outlined(body, 'table-body'));
  scene.add(g);
  return g;
}

// Builds the furniture and returns the walker's colliders (their floor-plan boxes).
export function buildFurniture(scene) {
  const groups = [buildBed(scene), buildTable(scene)];
  const wood = flatMaterial(grainTexture(COLORS.chair, { seed: 62 }), { tone: 0.16 });
  // The frame and the rush texture are shared by the chairs of one seat size (width and depth).
  const made = new Map();
  for (const c of CHAIRS) {
    const w = c.w ?? SEAT_W;
    const d = c.d ?? SEAT_D;
    const key = `${w}x${d}`;
    if (!made.has(key)) made.set(key, [flatMaterial(paintRush(w, d), { tone: 0.1 }), chairGeometry(w / SEAT_W, d / SEAT_D)]);
    const [rush, geo] = made.get(key);
    groups.push(buildChair(scene, c, wood, rush, geo));
  }
  return groups.map((o) => {
    o.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(o);
  });
}
