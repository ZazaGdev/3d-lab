// The garage as data (bounds, wall finish, openings) and `buildGarage(scene)`, which builds
// its shell from that data: concrete floor with a painted parking bay and an oil stain,
// painted brick lower walls under putty upper walls, exposed ceiling beams, the closed
// roll-up door with its row of windows, the switch box beside it, a hanging storage rack and
// the two bulbs on their cords. Also the shared building blocks the other makers use.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAL, mat, flat, mapMat, flatMap } from './palette.js';
import { brickTexture, cardboardTexture, concreteTexture, nightSkyTexture, oilStainTexture, plasterTexture, woodTexture } from './pixels.js';

// Openings are placed in wall-local metres: `s` runs along the wall, left to right as seen
// from inside the room, and `y` is up from the floor.
export const GARAGE = {
  id: 'garage',
  min: { x: -3.0, z: -3.25 },
  max: { x: 3.0, z: 3.25 },
  h: 2.8,
  wallThickness: 0.16,
  // Painted brick up to the ledge, putty paint above.
  ledgeY: 1.1,
  openings: [
    // The roll-up door, a little left of centre so the car's bay lines up with it.
    { id: 'door', wall: 'front', s0: 2.1, s1: 5.5, y0: 0, y1: 2.3 },
  ],
};

// The bulbs' centres; lighting.js puts the lights there. The first one casts shadows.
export const BULBS = [new THREE.Vector3(-0.2, 2.1, 0.5), new THREE.Vector3(0.5, 2.05, -1.45)];

const EPS = 1e-4;

// Each wall's frame: origin at its left end on the floor (seen from inside), the direction
// along it, and the normal into the room.
export function wallFrame(room, wall) {
  const { min, max } = room;
  const w = max.x - min.x;
  const d = max.z - min.z;
  switch (wall) {
    case 'back':
      return { origin: new THREE.Vector3(min.x, 0, min.z), along: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), length: w };
    case 'front':
      return { origin: new THREE.Vector3(max.x, 0, max.z), along: new THREE.Vector3(-1, 0, 0), normal: new THREE.Vector3(0, 0, -1), length: w };
    case 'left':
      return { origin: new THREE.Vector3(min.x, 0, max.z), along: new THREE.Vector3(0, 0, -1), normal: new THREE.Vector3(1, 0, 0), length: d };
    case 'right':
      return { origin: new THREE.Vector3(max.x, 0, min.z), along: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(-1, 0, 0), length: d };
    default:
      throw new Error(`unknown wall ${wall}`);
  }
}

// A group in a wall's frame: local x along the wall, y up, z into the room.
export function wallGroup(room, wall) {
  const f = wallFrame(room, wall);
  const g = new THREE.Group();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.along, new THREE.Vector3(0, 1, 0), f.normal));
  g.position.copy(f.origin);
  g.name = `${room.id}-wall-${wall}`;
  return g;
}

const geoCache = new Map();

function cachedGeo(key, make) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

// A rounded box (cached per size), the chunky, toy-like building block of the whole set.
export function rbox(w, h, d, r = 0.02) {
  const radius = Math.min(r, w / 2 - EPS, h / 2 - EPS, d / 2 - EPS);
  const key = ['r', w, h, d, radius].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join('|');
  return cachedGeo(key, () => new RoundedBoxGeometry(w, h, d, 2, radius));
}

// A plain box whose UVs are in metres on every face, so a tiled pixel texture keeps the
// same texel size on any box (beams, floor, planks).
export function mbox(w, h, d) {
  const key = ['m', w, h, d].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join('|');
  return cachedGeo(key, () => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    // BoxGeometry's faces in order: +x, -x, +y, -y, +z, -z, four vertices each.
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    faces.forEach(([su, sv], f) => {
      for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    });
    return g;
  });
}

export function addMesh(parent, geometry, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// How far a flat-backed piece sinks into the surface it sits on, so its back face never
// z-fights with that surface.
export const SINK = 0.012;

// A rounded box whose visible part is `size` ([w, h, d]) centred at `pos` ([x, y, z]), with
// each side named in `sides` ('-x', '+x', '-y', '+y', '-z', '+z') sitting on a surface: the
// box grows SINK into that surface, so its visible stand-off stays the same.
export function addSunk(parent, size, material, pos, sides = ['-z'], { r = 0.02, cast = true, receive = true } = {}) {
  const s = [...size];
  const p = [...pos];
  for (const side of sides) {
    const i = 'xyz'.indexOf(side[1]);
    s[i] += SINK;
    p[i] += side[0] === '-' ? -SINK / 2 : SINK / 2;
  }
  return addMesh(parent, rbox(s[0], s[1], s[2], r), material, p[0], p[1], p[2], { cast, receive });
}

// Splits [a, b] into the pieces left after removing the spans.
function subtractSpans(a, b, spans) {
  let pieces = [[a, b]];
  for (const [c, d] of spans) {
    const next = [];
    for (const [p, q] of pieces) {
      if (d <= p || c >= q) next.push([p, q]);
      else {
        if (c > p) next.push([p, c]);
        if (d < q) next.push([d, q]);
      }
    }
    pieces = next;
  }
  return pieces.filter(([p, q]) => q - p > EPS);
}

// One horizontal band of a wall (from ya to yb) as shapes with the openings cut out. An
// opening through the whole band splits it; one rising from the band's bottom is a notch;
// one inside the band is a hole. Openings here are rectangles.
function wallBand(openings, a, b, ya, yb) {
  const through = [];
  const notches = [];
  const holes = [];
  for (const o of openings) {
    if (o.y1 <= ya + EPS || o.y0 >= yb - EPS) continue;
    const fromBottom = o.y0 <= ya + EPS;
    const pastTop = o.y1 >= yb - EPS;
    if (fromBottom && pastTop) through.push(o);
    else if (fromBottom) notches.push(o);
    else if (!pastTop) holes.push(o);
    else throw new Error(`opening ${o.id} crosses the top of a wall band`);
  }
  const rect = (o, yLow) => [new THREE.Vector2(o.s0, yLow), new THREE.Vector2(o.s0, o.y1), new THREE.Vector2(o.s1, o.y1), new THREE.Vector2(o.s1, yLow)];
  const shapes = [];
  for (const [p, q] of subtractSpans(a, b, through.map((o) => [o.s0, o.s1]))) {
    const pts = [new THREE.Vector2(p, ya)];
    for (const o of notches.filter((n) => n.s0 >= p && n.s1 <= q).sort((m, n) => m.s0 - n.s0)) pts.push(...rect(o, ya));
    pts.push(new THREE.Vector2(q, ya), new THREE.Vector2(q, yb), new THREE.Vector2(p, yb));
    const shape = new THREE.Shape(pts);
    for (const o of holes.filter((n) => n.s0 >= p && n.s1 <= q)) shape.holes.push(new THREE.Path(rect(o, o.y0)));
    shapes.push(shape);
  }
  return shapes;
}

// A strip along the wall from y to y + h, standing `depth` out from it, broken at openings.
function strip(group, openings, a, b, y, h, depth, material) {
  const spans = openings.filter((o) => o.y0 < y + h && o.y1 > y).map((o) => [o.s0 - 0.08, o.s1 + 0.08]);
  for (const [p, q] of subtractSpans(a, b, spans)) {
    addSunk(group, [q - p, h, depth], material, [(p + q) / 2, y + h / 2, depth / 2], ['-z'], { r: 0.01, cast: false });
  }
}

function buildWall(room, wall) {
  const t = room.wallThickness;
  const group = wallGroup(room, wall);
  const { length } = wallFrame(room, wall);
  const openings = room.openings.filter((o) => o.wall === wall);
  // The back and front walls run past the corners so the room is closed from outside too.
  const ends = wall === 'back' || wall === 'front' ? [-t, length + t] : [0, length];
  const bands = [
    [0, room.ledgeY, mapMat(brickTexture(), 'brick')],
    [room.ledgeY, room.h, mapMat(plasterTexture(), 'plaster')],
  ];
  for (const [ya, yb, material] of bands) {
    // Extruded shapes get UVs in shape units (metres along the wall and up), which the
    // tiled textures expect.
    for (const shape of wallBand(openings, ends[0], ends[1], ya, yb)) {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
      geo.translate(0, 0, -t);
      addMesh(group, geo, material, 0, 0, 0, { cast: false });
    }
  }
  // A wooden ledge on top of the brick and a low concrete kerb along the floor.
  strip(group, openings, 0, length, room.ledgeY - 0.03, 0.06, 0.05, mat(PAL.wood));
  strip(group, openings, 0, length, 0, 0.1, 0.035, mat(PAL.concreteDark));
  return group;
}

function buildFloor(room) {
  const w = room.max.x - room.min.x;
  const d = room.max.z - room.min.z;
  const group = new THREE.Group();
  group.name = `${room.id}-floor`;
  const floor = addMesh(group, mbox(w, 0.1, d), mapMat(concreteTexture(), 'concrete'), (room.min.x + room.max.x) / 2, -0.05, (room.min.z + room.max.z) / 2, { cast: false });
  floor.name = 'floor';
  // The parking bay's painted lines (a long side line and a stop line at the back), laid
  // a few millimetres over the concrete so they read as paint, not as a step.
  const paint = mat(PAL.mustard);
  const flat = (w2, d2, x, z) => {
    const m = addMesh(group, new THREE.PlaneGeometry(w2, d2), paint, x, 0.003, z, { cast: false });
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  flat(0.09, 4.1, -0.72, 1.05);
  flat(2.1, 0.09, -1.77, -1.0);
  // The oil stain in front of where the car's nose stands.
  const stain = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), mapMat(oilStainTexture(), 'oil', { alphaTest: 0.5 }));
  stain.rotation.x = -Math.PI / 2;
  stain.position.set(-1.55, 0.004, 2.25);
  stain.receiveShadow = true;
  group.add(stain);
  return group;
}

// The ceiling plane and the exposed joists running across the room under it.
function buildCeiling(room) {
  const group = new THREE.Group();
  group.name = `${room.id}-ceiling`;
  const w = room.max.x - room.min.x;
  const d = room.max.z - room.min.z;
  const t = room.wallThickness;
  const top = addMesh(group, mbox(w + 2 * t, 0.1, d + 2 * t), mat(PAL.putty), 0, room.h + 0.05, 0, { cast: false });
  top.name = 'ceiling';
  const beams = mapMat(woodTexture(), 'wood');
  for (let z = room.min.z + 0.45; z < room.max.z - 0.2; z += 0.9) {
    addMesh(group, mbox(w, 0.16, 0.09), beams, 0, room.h - 0.08, z, { cast: false });
  }
  return group;
}

// The roll-up door filling its opening: four stacked panels with raised blocks, the third
// with a row of five windows onto the night, a rubber seal, a pull handle and the side
// tracks, which turn and run back under the ceiling.
function buildDoor(room, parent) {
  const o = room.openings.find((n) => n.id === 'door');
  const group = wallGroup(room, o.wall);
  group.name = 'roll-up-door';
  const w = o.s1 - o.s0;
  const cx = (o.s0 + o.s1) / 2;
  const panelH = (o.y1 - o.y0) / 4;
  const face = -0.035; // the panels' front face, inside the wall opening
  const steel = mat(PAL.steel);
  const raised = mat(PAL.concreteLight);
  // An ink backing plate behind the panels, so the 4 cm gaps between them read as dark seams
  // at the render's pixel size.
  addMesh(group, rbox(w - 0.02, o.y1 - o.y0, 0.01, 0.004), mat(PAL.ink), cx, (o.y0 + o.y1) / 2, face - 0.055, { cast: false });
  for (let i = 0; i < 4; i++) {
    const y = o.y0 + panelH * (i + 0.5);
    addMesh(group, rbox(w - 0.02, panelH - 0.04, 0.05, 0.012), steel, cx, y, face - 0.025);
    if (i === 2) continue;
    for (let k = 0; k < 4; k++) {
      const x = o.s0 + (w / 4) * (k + 0.5);
      addSunk(group, [w / 4 - 0.14, panelH - 0.18, 0.02], raised, [x, y, face + 0.01], ['-z'], { r: 0.008 });
    }
  }
  // The windows: cream frames with the shared night strip, each showing its own slice.
  const sky = flatMap(nightSkyTexture(), 'night-sky');
  const frame = mat(PAL.cream);
  const n = 5;
  const y = o.y0 + panelH * 2.5;
  for (let k = 0; k < n; k++) {
    const x = o.s0 + (w / n) * (k + 0.5);
    addSunk(group, [0.5, 0.3, 0.02], frame, [x, y, face + 0.01], ['-z'], { r: 0.01 });
    const pane = new THREE.PlaneGeometry(0.4, 0.2);
    const uv = pane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / n);
    addMesh(group, pane, sky, x, y, face + 0.028, { cast: false, receive: false });
  }
  // Seal along the bottom and the pull handle.
  addMesh(group, rbox(w - 0.02, 0.03, 0.06, 0.01), mat(PAL.ink), cx, 0.015, face - 0.02, { cast: false });
  const handle = mat(PAL.steelDark);
  addSunk(group, [0.3, 0.05, 0.05], handle, [cx, 0.32, face + 0.06], [], { r: 0.02 });
  for (const dx of [-0.13, 0.13]) addSunk(group, [0.04, 0.05, 0.05], handle, [cx + dx, 0.32, face + 0.025], ['-z'], { r: 0.012 });
  // Side tracks up the opening's edges.
  const track = mat(PAL.steelDark);
  for (const s of [o.s0 - 0.05, o.s1 + 0.05]) addSunk(group, [0.07, o.y1 + 0.12, 0.08], track, [s, (o.y1 + 0.12) / 2, 0.04], ['-z', '-y'], { r: 0.012 });
  parent.add(group);
  // The tracks turn and run back under the ceiling, hung from the joists by straps.
  const f = wallFrame(room, o.wall);
  const runY = o.y1 + 0.12;
  for (const s of [o.s0 - 0.05, o.s1 + 0.05]) {
    const x = f.origin.x + f.along.x * s;
    const len = 2.4;
    addMesh(parent, rbox(0.07, 0.08, len, 0.012), track, x, runY, room.max.z - len / 2);
    addMesh(parent, rbox(0.04, room.h - runY, 0.04, 0.01), track, x, (room.h + runY) / 2, room.max.z - len + 0.1, { cast: false });
  }
}

// The switch box beside the door: a chunky steel box with a big round coral button and a
// mustard toggle, with its conduit running up to the ceiling.
function buildSwitch(room, parent) {
  const group = wallGroup(room, 'front');
  group.name = 'switch-box';
  const s = 1.5;
  const y = 1.3;
  addSunk(group, [0.18, 0.26, 0.07], mat(PAL.steel), [s, y, 0.035], ['-z'], { r: 0.02 });
  const button = addMesh(group, new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16), mat(PAL.coral), s, y + 0.05, 0.08);
  button.rotation.x = Math.PI / 2;
  addSunk(group, [0.05, 0.07, 0.04], mat(PAL.mustard), [s, y - 0.07, 0.09], [], { r: 0.015 });
  addSunk(group, [0.04, room.h - y - 0.13, 0.04], mat(PAL.steelDark), [s, (room.h + y + 0.13) / 2, 0.02], ['-z', '+y'], { r: 0.01, cast: false });
  parent.add(group);
}

// A storage rack hung from the joists over the car's bay: four rods, a plywood deck with a
// steel rim and a few cardboard boxes on it.
function buildRack(room, parent) {
  const group = new THREE.Group();
  group.name = 'ceiling-rack';
  const cx = -1.75;
  const cz = 1.95;
  const w = 1.1;
  const d = 1.3;
  const deckY = 2.15;
  const rod = mat(PAL.steelDark);
  for (const dx of [-w / 2 + 0.03, w / 2 - 0.03]) {
    for (const dz of [-d / 2 + 0.03, d / 2 - 0.03]) {
      addMesh(group, rbox(0.035, room.h - deckY, 0.035, 0.008), rod, cx + dx, (room.h + deckY) / 2, cz + dz, { cast: false });
    }
  }
  addMesh(group, mbox(w, 0.04, d), mapMat(woodTexture(), 'wood'), cx, deckY, cz);
  addMesh(group, rbox(w + 0.04, 0.07, 0.04, 0.01), rod, cx, deckY + 0.02, cz - d / 2);
  addMesh(group, rbox(w + 0.04, 0.07, 0.04, 0.01), rod, cx, deckY + 0.02, cz + d / 2);
  const box = mapMat(cardboardTexture(), 'cardboard');
  for (const [dx, dz, bw, bh, bd] of [[-0.25, -0.3, 0.42, 0.3, 0.45], [0.22, -0.28, 0.4, 0.24, 0.4], [-0.05, 0.3, 0.55, 0.28, 0.45]]) {
    addMesh(group, rbox(bw, bh, bd, 0.015), box, cx + dx, deckY + 0.02 + bh / 2, cz + dz);
  }
  parent.add(group);
}

// The two bare bulbs: a cord from the ceiling, a steel cap and a fat glowing bulb.
function buildBulbs(room, parent) {
  const cord = mat(PAL.ink);
  const cap = mat(PAL.steelDark);
  const bulb = flat(PAL.bulb);
  for (const p of BULBS) {
    const top = p.y + 0.1;
    addMesh(parent, new THREE.CylinderGeometry(0.012, 0.012, room.h - top, 6), cord, p.x, (room.h + top) / 2, p.z, { cast: false });
    addMesh(parent, new THREE.CylinderGeometry(0.032, 0.036, 0.07, 10), cap, p.x, p.y + 0.075, p.z, { cast: false });
    addMesh(parent, new THREE.SphereGeometry(0.07, 12, 10), bulb, p.x, p.y, p.z, { cast: false, receive: false });
  }
}

export function buildGarage(scene, room = GARAGE) {
  const group = new THREE.Group();
  group.name = `room-${room.id}`;
  group.add(buildFloor(room), buildCeiling(room));
  for (const wall of ['back', 'front', 'left', 'right']) group.add(buildWall(room, wall));
  buildDoor(room, group);
  buildSwitch(room, group);
  buildRack(room, group);
  buildBulbs(room, group);
  scene.add(group);
  return group;
}

// A world-space box around an object, for walk collision (only x and z are used).
export function footprint(object) {
  object.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(object);
}

// Where the walker may stand: inside the garage's walls, clear of the closed door.
export function walkBounds(room = GARAGE) {
  return { min: { ...room.min }, max: { x: room.max.x, z: room.max.z - 0.08 }, h: room.h };
}
