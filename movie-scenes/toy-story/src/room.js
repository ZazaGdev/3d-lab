// The room shell: floor, wallpapered walls with window and door openings, ceiling,
// skirting, crown moulding, window with sky, blind and curtains, door, closet and ceiling light.
import * as THREE from 'three';
import { WALLPAPER_TILE, makeWallpaperTexture, makeSkyTexture } from './textures.js';
import { floorMaterial, paint, metal, wood, fabric, paper, plaster, plastic, WOOD_MID } from './materials.js';
import { boxFor } from './shapes.js';
import { buildBlind } from './blind.js';

// Room size in metres, origin at the centre of the floor.
export const ROOM = { w: 4.4, d: 5.0, h: 2.6 };
const HW = ROOM.w / 2;
const HD = ROOM.d / 2;
const WALL_T = 0.12;

// Each wall is described in its own frame: local x runs along the wall (to the right as
// seen from inside the room), local y is up and local z points into the room.
const WALLS = {
  back: { origin: [-HW, 0, -HD], along: [1, 0, 0], normal: [0, 0, 1], length: ROOM.w },
  front: { origin: [HW, 0, HD], along: [-1, 0, 0], normal: [0, 0, -1], length: ROOM.w },
  left: { origin: [-HW, 0, HD], along: [0, 0, -1], normal: [1, 0, 0], length: ROOM.d },
  right: { origin: [HW, 0, -HD], along: [0, 0, 1], normal: [-1, 0, 0], length: ROOM.d },
};

// Openings and fittings, in wall-local metres (s along the wall, y up).
// Window on the left long wall, centred at world z = -0.6.
export const WINDOW = { wall: 'left', s0: 2.45, s1: 3.75, y0: 0.9, y1: 2.1 };
// Door on the front wall, centred at world x = -1.35.
export const DOOR = { wall: 'front', s0: 3.14, s1: 3.96, y0: 0, y1: 2.03 };
// Closet on the right wall, world z 0.85 to 2.25.
export const CLOSET = { wall: 'right', s0: 3.35, s1: 4.75, y0: 0, y1: 2.03 };

// White semi-gloss paint on the trim, doors and window, and brushed brass fittings.
const white = paint('#f7f4ec');
const brass = metal('#d1a54a');

function wallGroup(name) {
  const w = WALLS[name];
  const g = new THREE.Group();
  const along = new THREE.Vector3(...w.along);
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3(...w.normal);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, normal));
  g.position.set(...w.origin);
  g.name = `wall-${name}`;
  return g;
}

function addBox(parent, w, h, d, mat, x, y, z, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(boxFor(w, h, d, mat, 0.003), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// A wall rectangle facing into the room, with UVs in wallpaper tiles so every wall
// shows the clouds at the same size whatever its width.
function wallQuad(s0, s1, y0, y1, uOffset) {
  const g = new THREE.BufferGeometry();
  const pos = [s0, y0, 0, s1, y0, 0, s1, y1, 0, s0, y1, 0];
  const uv = [s0, y0, s1, y0, s1, y1, s0, y1].map((v, i) => v / WALLPAPER_TILE + (i % 2 === 0 ? uOffset : 0));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

// A strip of moulding: a 2D profile (x = out from the wall, y = up) run along the wall
// from s0 to s1 at height y.
function moulding(parent, shape, s0, s1, y, mat) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: s1 - s0, bevelEnabled: false, curveSegments: 6 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(s1, y, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function skirtingShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.005, 0);
  s.lineTo(0.016, 0);
  s.lineTo(0.016, 0.095);
  s.quadraticCurveTo(0.016, 0.112, 0.006, 0.118);
  s.lineTo(-0.005, 0.12);
  s.closePath();
  return s;
}

function crownShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.005, -0.095);
  s.lineTo(0.012, -0.095);
  s.lineTo(0.016, -0.08);
  s.quadraticCurveTo(0.03, -0.02, 0.075, -0.012);
  s.lineTo(0.085, 0.005);
  s.lineTo(-0.005, 0.005);
  s.closePath();
  return s;
}

// Builds one wall with an optional rectangular opening.
function buildWall(scene, name, wallMat, opening, uOffset) {
  const g = wallGroup(name);
  const L = WALLS[name].length;
  const H = ROOM.h;
  // Walls run a little past each corner so the sun's shadow map cannot leak light
  // through the corner seams; the extra bit is hidden behind the neighbouring wall.
  const ext = 0.2;
  const pieces = [];
  if (!opening) pieces.push([-ext, L + ext, 0, H]);
  else {
    const { s0, s1, y0, y1 } = opening;
    pieces.push([-ext, s0, 0, H], [s1, L + ext, 0, H], [s0, s1, y1, H]);
    if (y0 > 0) pieces.push([s0, s1, 0, y0]);
    // Reveals: the inside faces of the opening through the wall thickness.
    const rd = WALL_T;
    addBox(g, s1 - s0, 0.004, rd, white, (s0 + s1) / 2, y1 + 0.002, -rd / 2);
    if (y0 > 0) addBox(g, s1 - s0, 0.004, rd, white, (s0 + s1) / 2, y0 - 0.002, -rd / 2);
    addBox(g, 0.004, y1 - y0, rd, white, s0 - 0.002, (y0 + y1) / 2, -rd / 2);
    addBox(g, 0.004, y1 - y0, rd, white, s1 + 0.002, (y0 + y1) / 2, -rd / 2);
  }
  for (const [a, b, c, d] of pieces) {
    const m = new THREE.Mesh(wallQuad(a, b, c, d, uOffset), wallMat);
    m.receiveShadow = true;
    m.castShadow = true;
    g.add(m);
  }
  scene.add(g);
  return g;
}

// Skirting along a wall, broken where a door or closet reaches the floor.
function addSkirting(g, L, gaps) {
  const shape = skirtingShape();
  let s = 0;
  for (const [a, b] of [...gaps, [L, L]]) {
    if (a > s) moulding(g, shape, s, a, 0, white);
    s = b;
  }
}

// Door, casing and knob in the front wall's frame.
function buildDoor(g) {
  const { s0, s1, y1 } = DOOR;
  const w = s1 - s0;
  const cx = (s0 + s1) / 2;
  const slab = new THREE.Group();
  slab.position.set(cx, 0, -0.05);
  g.add(slab);
  addBox(slab, w - 0.006, y1 - 0.01, 0.04, white, 0, (y1 - 0.01) / 2 + 0.005, 0);
  // Four raised panels: two tall at the top, two shorter below the lock rail.
  // Wooden threshold filling the floor inside the opening, under the recessed door.
  addBox(g, w, 0.012, WALL_T, wood(WOOD_MID), cx, 0.006, -WALL_T / 2 + 0.005);
  const pw = (w - 0.3) / 2;
  for (const side of [-1, 1]) {
    const px = side * (pw / 2 + 0.05);
    addBox(slab, pw, 0.82, 0.012, white, px, 1.42, 0.024);
    addBox(slab, pw, 0.62, 0.012, white, px, 0.5, 0.024);
  }
  // Brass knob on a round rose.
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 24), brass);
  rose.rotation.x = Math.PI / 2;
  rose.position.set(w / 2 - 0.07, 0.95, 0.026);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 16), brass);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(w / 2 - 0.07, 0.95, 0.05);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), brass);
  knob.position.set(w / 2 - 0.07, 0.95, 0.08);
  for (const m of [rose, neck, knob]) {
    m.castShadow = true;
    slab.add(m);
  }
  addCasing(g, s0, s1, y1, true);
}

// Flat trim around an opening on the wall face.
function addCasing(g, s0, s1, y1, toFloor, y0 = 0) {
  const cw = 0.07;
  const ct = 0.016;
  const bottom = toFloor ? 0 : y0;
  const hgt = y1 + cw - bottom;
  addBox(g, cw, hgt, ct, white, s0 - cw / 2, bottom + hgt / 2, ct / 2);
  addBox(g, cw, hgt, ct, white, s1 + cw / 2, bottom + hgt / 2, ct / 2);
  addBox(g, s1 - s0 + cw * 2 + 0.02, cw + 0.01, ct + 0.004, white, (s0 + s1) / 2, y1 + cw / 2 + 0.005, ct / 2);
}

// Two white sliding closet doors with raised panels and round finger pulls.
function buildCloset(g) {
  const { s0, s1, y1 } = CLOSET;
  const w = (s1 - s0) / 2 + 0.03;
  const pull = metal('#8a8a8a', { roughness: 0.85 });
  // Dark backing so the slight gap between the doors does not show the wallpaper.
  addBox(g, s1 - s0, y1, 0.004, paint('#3a3530', { roughness: 2.5 }),
    (s0 + s1) / 2, y1 / 2, 0.002, { cast: false });
  const doors = [
    { x: s0 + w / 2, z: 0.018 },
    { x: s1 - w / 2, z: 0.046 },
  ];
  doors.forEach((d, i) => {
    const door = new THREE.Group();
    door.position.set(d.x, 0, d.z);
    g.add(door);
    addBox(door, w, y1 - 0.02, 0.028, white, 0, (y1 - 0.02) / 2 + 0.01, 0);
    addBox(door, w - 0.16, 0.9, 0.01, white, 0, 1.4, 0.018);
    addBox(door, w - 0.16, 0.7, 0.01, white, 0, 0.5, 0.018);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 20), pull);
    p.rotation.x = Math.PI / 2;
    p.position.set(i === 0 ? w / 2 - 0.06 : -w / 2 + 0.06, 1.0, 0.016);
    door.add(p);
  });
  // Track header across the top.
  addBox(g, s1 - s0, 0.05, 0.07, white, (s0 + s1) / 2, y1 - 0.025, 0.035);
  addCasing(g, s0, s1, y1, true);
}

// Window frame with four panes, sill, sky behind and plain curtains on a rod.
function buildWindow(scene, g) {
  const { s0, s1, y0, y1 } = WINDOW;
  const w = s1 - s0;
  const h = y1 - y0;
  const cx = (s0 + s1) / 2;
  const cy = (y0 + y1) / 2;
  const fz = -0.07;
  const fw = 0.05;
  // Sash frame, a vertical mullion and a horizontal bar: four panes.
  addBox(g, w, fw, 0.05, white, cx, y0 + fw / 2, fz);
  addBox(g, w, fw, 0.05, white, cx, y1 - fw / 2, fz);
  addBox(g, fw, h, 0.05, white, s0 + fw / 2, cy, fz);
  addBox(g, fw, h, 0.05, white, s1 - fw / 2, cy, fz);
  addBox(g, 0.035, h, 0.04, white, cx, cy, fz);
  addBox(g, w, 0.035, 0.04, white, cx, cy, fz);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ color: '#dff1ff', transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false }),
  );
  glass.position.set(cx, cy, fz - 0.005);
  g.add(glass);
  // Sill (stool) and apron.
  addBox(g, w + 0.2, 0.028, 0.16, white, cx, y0 - 0.014, -0.02);
  addBox(g, w + 0.1, 0.07, 0.016, white, cx, y0 - 0.065, 0.008);
  addCasing(g, s0, s1, y1, false, y0);
  buildBlind(g, WINDOW);

  // Sky beyond the window: a self-lit painted plane well outside the wall, brighter than
  // anything indoors (HDR) so the window glows like real daylight. Black and fully rough
  // so the lights and the reflection pass leave it alone.
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 11),
    new THREE.MeshStandardMaterial({
      color: '#000000',
      roughness: 1,
      emissive: '#ffffff',
      emissiveMap: makeSkyTexture(),
      emissiveIntensity: 2.4,
    }),
  );
  sky.position.set(cx, cy + 0.6, -3.2);
  g.add(sky);

  // Curtain rod with ball finials and two plain gathered panels.
  const rodY = y1 + 0.17;
  const rodZ = 0.11;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, w + 0.5, 16), brass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(cx, rodY, rodZ);
  rod.castShadow = true;
  g.add(rod);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), brass);
    fin.position.set(cx + side * (w / 2 + 0.27), rodY, rodZ);
    g.add(fin);
    addBox(g, 0.02, 0.06, rodZ, brass, cx + side * (w / 2 + 0.18), rodY - 0.01, rodZ / 2, { cast: false });
  }
  const cw = 0.44;
  const ch = rodY - (y0 - 0.12);
  const curtainMat = fabric('#e58a3a', { side: THREE.DoubleSide, repeat: [cw / 0.1, ch / 0.1], sheenColor: '#f5c79a' });
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(cw, ch, 40, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin((x / cw) * Math.PI * 7) * 0.022);
    }
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, curtainMat);
    c.position.set(cx + side * (w / 2 - cw / 2 + 0.2), rodY - ch / 2 - 0.01, rodZ - 0.02);
    c.castShadow = true;
    c.receiveShadow = true;
    g.add(c);
  }
}

// Flush dome ceiling fixture, switched off in the afternoon.
function buildCeilingLight(scene) {
  const g = new THREE.Group();
  g.position.set(0, ROOM.h, 0);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.03, 32), brass);
  canopy.position.y = -0.015;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    plastic('#fff8ea', { roughness: 0.4 }),
  );
  dome.scale.set(1, 0.55, 1);
  dome.position.y = -0.03;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 8, 48), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.03;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), brass);
  finial.position.y = -0.145;
  g.add(canopy, dome, ring, finial);
  scene.add(g);
}

// Thick boxes around the outside of the room that only the sun's shadow camera sees
// (layer 1). Thin wall planes seen edge-on by the sun let light leak through the corners;
// this shell closes those gaps and leaves only the window open.
export const SHADOW_LAYER = 1;
function buildShadowShell(scene) {
  const mat = new THREE.MeshBasicMaterial();
  const T = 0.3;
  const E = 0.5;
  const add = (g, s0, s1, y0, y1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y1 - y0, T), mat);
    m.position.set((s0 + s1) / 2, (y0 + y1) / 2, -0.01 - T / 2);
    m.castShadow = true;
    m.layers.set(SHADOW_LAYER);
    g.add(m);
  };
  for (const name of Object.keys(WALLS)) {
    const g = wallGroup(name);
    const L = WALLS[name].length;
    const top = ROOM.h + 0.4;
    if (name === WINDOW.wall) {
      const { s0, s1, y0, y1 } = WINDOW;
      add(g, -E, s0, -0.2, top);
      add(g, s1, L + E, -0.2, top);
      add(g, s0, s1, -0.2, y0);
      add(g, s0, s1, y1, top);
    } else {
      add(g, -E, L + E, -0.2, top);
    }
    scene.add(g);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w + 2 * E, T, ROOM.d + 2 * E), mat);
  roof.position.set(0, ROOM.h + 0.01 + T / 2, 0);
  roof.castShadow = true;
  roof.layers.set(SHADOW_LAYER);
  scene.add(roof);
}

export function buildRoom(scene) {
  buildShadowShell(scene);
  // Varnished plank floor.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMaterial(ROOM.w, ROOM.d));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Painted plaster ceiling. Casts shadows so the sun only enters through the window.
  const ceilW = ROOM.w + 0.4;
  const ceilD = ROOM.d + 0.4;
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ceilW, ceilD),
    plaster('#fbf8f1', { repeat: [ceilW / 1.2, ceilD / 1.2], shadowSide: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM.h;
  ceiling.castShadow = true;
  ceiling.receiveShadow = true;
  scene.add(ceiling);

  // Walls: our cloud wallpaper on a paper grain (UVs are in wallpaper tiles).
  const wallMat = paper('#ffffff', {
    map: makeWallpaperTexture(),
    repeat: 2,
    roughness: 0.85,
    shadowSide: THREE.DoubleSide,
  });
  const back = buildWall(scene, 'back', wallMat, null, 0.13);
  const front = buildWall(scene, 'front', wallMat, DOOR, 0.41);
  const left = buildWall(scene, 'left', wallMat, WINDOW, 0.77);
  const right = buildWall(scene, 'right', wallMat, null, 0.29);

  const cw = 0.08;
  addSkirting(back, ROOM.w, []);
  addSkirting(front, ROOM.w, [[DOOR.s0 - cw, DOOR.s1 + cw]]);
  addSkirting(left, ROOM.d, []);
  addSkirting(right, ROOM.d, [[CLOSET.s0 - cw, CLOSET.s1 + cw]]);
  const crown = crownShape();
  for (const [g, L] of [[back, ROOM.w], [front, ROOM.w], [left, ROOM.d], [right, ROOM.d]]) {
    moulding(g, crown, 0, L, ROOM.h, white);
  }

  buildWindow(scene, left);
  buildDoor(front);
  buildCloset(right);
  buildCeilingLight(scene);
}
