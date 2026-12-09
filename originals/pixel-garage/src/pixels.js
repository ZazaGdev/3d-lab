// Tiny pixel textures drawn on canvas (16 to 64 px), all in palette colours, with nearest
// filtering and no mipmaps so every texel stays a crisp square. Tiled ones repeat once per
// `tile` metres (set from the texture's size in metres on the surface's metre UVs).
import * as THREE from 'three';
import { PAL } from './palette.js';

const textures = [];

// A small seeded random source, so every load draws the same picture.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

// `tile` is [width, height] in metres of one copy of the texture, for surfaces whose UVs are
// in metres (the extruded walls); leave it out for 0..1 UVs.
function pixelTexture(c, { tile = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  if (tile) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile[0], 1 / tile[1]);
  }
  textures.push(t);
  return t;
}

export function pixelTextures() {
  return textures;
}

// Each texture is drawn once, however many surfaces ask for it.
function once(make) {
  let t = null;
  return () => (t ??= make());
}

function px(g, color, x, y, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

// Concrete: a 32 px tile per metre of speckled grey with a few hairline cracks.
function drawConcrete() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(11);
  px(g, PAL.concrete, 0, 0, 32, 32);
  for (let i = 0; i < 70; i++) px(g, rand() < 0.5 ? PAL.concreteDark : PAL.concreteLight, Math.floor(rand() * 32), Math.floor(rand() * 32));
  // A short crack that wanders a few texels.
  let x = 5;
  let y = 20;
  for (let i = 0; i < 9; i++) {
    px(g, PAL.concreteDark, x, y);
    x += 1;
    y += rand() < 0.4 ? -1 : 0;
  }
  return pixelTexture(c, { tile: [1, 1] });
}

// An oil stain to lay on the floor: an irregular dark blob with a lighter rim, on clear.
function drawOilStain() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(5);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 15.5) / 15;
      const dy = (y - 15.5) / 11;
      const wobble = 0.12 * Math.sin(x * 0.7) + 0.1 * Math.cos(y * 0.9) + rand() * 0.08;
      const d = Math.hypot(dx, dy) + wobble;
      if (d < 0.62) px(g, PAL.ink, x, y);
      else if (d < 0.85) px(g, PAL.concreteDark, x, y);
    }
  }
  // A small drip beside the main stain.
  px(g, PAL.ink, 26, 6, 3, 2);
  px(g, PAL.ink, 27, 5, 1, 4);
  return pixelTexture(c);
}

// Painted brick: one tile is 1 m by 0.5 m (32 by 16 px), four courses of 0.25 m bricks in
// running bond with lighter mortar, a few bricks a shade off.
function drawBrick() {
  const [c, g] = canvas(32, 16);
  const rand = seeded(3);
  px(g, PAL.mortar, 0, 0, 32, 16);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const shift = row % 2 ? 4 : 0;
    for (let b = -1; b < 4; b++) {
      const x = b * 8 + shift;
      const tone = rand() < 0.2 ? PAL.putty : PAL.brick;
      px(g, tone, x + 1, y + 1, 7, 3);
    }
  }
  return pixelTexture(c, { tile: [1, 0.5] });
}

// The upper walls: putty paint with a few faint flecks, 16 px per metre.
function drawPlaster() {
  const [c, g] = canvas(16, 16);
  const rand = seeded(9);
  px(g, PAL.putty, 0, 0, 16, 16);
  for (let i = 0; i < 6; i++) px(g, PAL.mortar, Math.floor(rand() * 16), Math.floor(rand() * 16));
  return pixelTexture(c, { tile: [1, 1] });
}

// Wood grain for beams and planks, 32 by 16 px per 1 m by 0.25 m: long streaks and a knot.
function drawWood() {
  const [c, g] = canvas(32, 16);
  const rand = seeded(21);
  px(g, PAL.wood, 0, 0, 32, 16);
  for (let y = 2; y < 16; y += 4) {
    let x = Math.floor(rand() * 8);
    while (x < 32) {
      const len = 6 + Math.floor(rand() * 10);
      px(g, rand() < 0.7 ? PAL.woodDark : PAL.woodLight, x, y, len, 1);
      x += len + 6 + Math.floor(rand() * 8);
    }
  }
  px(g, PAL.woodDark, 20, 6, 3, 3);
  px(g, PAL.woodLight, 21, 7);
  return pixelTexture(c, { tile: [1, 0.25] });
}

// Cardboard: a 16 px box side with a darker tape stripe across the top and a coloured label
// block (plain colour, no writing). Covers each face once (0..1 UVs).
function drawCardboard() {
  const [c, g] = canvas(16, 16);
  px(g, PAL.cardboard, 0, 0, 16, 16);
  px(g, PAL.woodLight, 0, 0, 16, 1);
  px(g, PAL.woodLight, 6, 0, 4, 16);
  px(g, PAL.cream, 2, 9, 3, 3);
  px(g, PAL.wood, 0, 15, 16, 1);
  return pixelTexture(c);
}

// The night through the door windows: one strip 64 by 12 px shared by the row of windows
// (each takes its own slice), three bands of night blue, two stars and a low hedge line.
function drawNightSky() {
  const [c, g] = canvas(64, 12);
  px(g, PAL.nightDeep, 0, 0, 64, 5);
  px(g, PAL.night, 0, 5, 64, 5);
  px(g, PAL.ink, 0, 10, 64, 2);
  // A bumpy hedge top.
  for (let x = 0; x < 64; x += 5) px(g, PAL.ink, x, 9, 3, 1);
  // Two stars, each a 2x2 block so it survives the pixelation pass.
  for (const [x, y] of [[10, 2], [47, 1]]) px(g, PAL.star, x, y, 2, 2);
  return pixelTexture(c);
}

// Pegboard over the bench: 64 by 24 px for the whole 2.4 m by 0.9 m board (0..1 UVs), a
// grid of holes every 4 px, and the tools hanging on it as flat silhouettes (a hammer,
// three wrenches, a saw and three screwdrivers). Flat, so the thin parts cannot flicker.
function drawPegboard() {
  const [c, g] = canvas(64, 24);
  px(g, PAL.woodLight, 0, 0, 64, 24);
  for (let y = 2; y < 24; y += 4) for (let x = 2; x < 64; x += 4) px(g, PAL.wood, x, y);
  // Hammer: mustard handle, steel head.
  px(g, PAL.mustard, 6, 6, 2, 14);
  px(g, PAL.steelDark, 3, 4, 9, 3);
  // Wrenches, short to long, each with an open head.
  for (const [x, len] of [[15, 9], [19, 11], [23, 13]]) {
    px(g, PAL.steel, x, 6, 2, len);
    px(g, PAL.steel, x - 1, 4, 4, 3);
    px(g, PAL.woodLight, x, 4, 2, 1);
  }
  // Saw: a steel blade tapering to the left, a coral handle on the right.
  for (let i = 0; i < 14; i++) px(g, PAL.steel, 30 + i, 8 - Math.floor(i / 5), 1, 4 + Math.floor(i / 5));
  px(g, PAL.coral, 44, 5, 5, 7);
  px(g, PAL.woodLight, 46, 7, 2, 3);
  // Screwdrivers: fat coloured handles and steel shafts.
  for (const [x, col] of [[53, PAL.coral], [57, PAL.teal], [61, PAL.mustard]]) {
    px(g, col, x - 1, 5, 3, 5);
    px(g, PAL.steel, x, 10, 1, 8);
  }
  return pixelTexture(c);
}

// A monitor's screen: rows of green bars of different lengths on near black, like a log
// or a bar chart (no letters). The blinking cursor is its own block in bench.js.
function drawScreen(seed) {
  const [c, g] = canvas(16, 12);
  const rand = seeded(seed);
  px(g, PAL.ink, 0, 0, 16, 12);
  for (let y = 1; y < 10; y += 2) {
    const len = 3 + Math.floor(rand() * 10);
    px(g, rand() < 0.3 ? PAL.green : PAL.greenDark, 1, y, len, 1);
  }
  return pixelTexture(c);
}

// The whiteboard: scribbled diagrams in teal and coral marker on cream: a circle, a box,
// arrows and a wavy line (shapes only, never writing).
function drawWhiteboard() {
  const [c, g] = canvas(32, 24);
  px(g, PAL.cream, 0, 0, 32, 24);
  for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI * 2;
    px(g, PAL.teal, Math.round(8 + Math.cos(t) * 5), Math.round(15 + Math.sin(t) * 5));
  }
  px(g, PAL.coral, 19, 10, 9, 1);
  px(g, PAL.coral, 19, 18, 9, 1);
  px(g, PAL.coral, 19, 10, 1, 9);
  px(g, PAL.coral, 27, 10, 1, 9);
  // An arrow from the circle to the box.
  px(g, PAL.teal, 14, 14, 4, 1);
  px(g, PAL.teal, 16, 13);
  px(g, PAL.teal, 16, 15);
  // A wavy line along the top, above the shapes, so the board never reads as a face.
  for (let x = 3; x < 29; x++) px(g, PAL.steelDark, x, Math.round(4 + Math.sin(x * 0.7) * 2));
  return pixelTexture(c);
}

// The pinned blueprint: pale lines on blue over a faint grid: a tall tank outline with a
// pipe off its top, a diagonal dimension line and a row of small squares, abstract.
function drawBlueprint() {
  const [c, g] = canvas(24, 32);
  px(g, PAL.cyanDark, 0, 0, 24, 32);
  for (let i = 4; i < 32; i += 6) {
    px(g, PAL.teal, 0, i, 24, 1);
    if (i < 24) px(g, PAL.teal, i, 0, 1, 32);
  }
  // The tank outline and its pipe.
  px(g, PAL.cream, 4, 6, 1, 16);
  px(g, PAL.cream, 13, 6, 1, 16);
  px(g, PAL.cream, 4, 6, 10, 1);
  px(g, PAL.cream, 4, 21, 10, 1);
  px(g, PAL.cream, 8, 2, 1, 4);
  px(g, PAL.cream, 8, 2, 12, 1);
  px(g, PAL.cream, 19, 2, 1, 9);
  // A diagonal dimension line beside it.
  for (let i = 0; i < 9; i++) px(g, PAL.cream, 16 + Math.floor(i / 3), 12 + i);
  // Small parts along the bottom.
  for (let x = 3; x < 21; x += 5) px(g, PAL.cream, x, 26, 3, 3);
  return pixelTexture(c);
}

export const pegboardTexture = once(drawPegboard);
export const screenTextures = once(() => [drawScreen(31), drawScreen(47)]);
export const whiteboardTexture = once(drawWhiteboard);
export const blueprintTexture = once(drawBlueprint);
export const concreteTexture = once(drawConcrete);
export const oilStainTexture = once(drawOilStain);
export const brickTexture = once(drawBrick);
export const plasterTexture = once(drawPlaster);
export const woodTexture = once(drawWood);
export const cardboardTexture = once(drawCardboard);
export const nightSkyTexture = once(drawNightSky);
