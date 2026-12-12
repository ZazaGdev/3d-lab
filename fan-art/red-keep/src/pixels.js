// Tiny pixel textures drawn on canvas (8 to 32 px), all in palette colours, with nearest
// filtering and no mipmaps so every texel stays a crisp square. Tiled ones repeat once per
// `tile` units of 16 texels (see pixel-kit.js): the geometry's UVs are in world units, so a
// texel is always about the size of one render pixel. The castle's brick, trim and roof are
// in pixels-castle.js. Every tile wraps without a seam.
import { PAL } from './palette.js';
import { seeded, canvas, pixelTexture, once, px, pxw } from './pixel-kit.js';

export { pixelTextures } from './pixel-kit.js';
export { roofTexture, stoneRustTexture, stoneOrangeTexture, stonePeachTexture } from './pixels-castle.js';

// Wooden boards: rows 4 texels high of planks 6 to 12 long in two browns, a light top edge, a
// dark seam under each row, nail heads at the plank ends and a few knots. Pier decks, boat
// houses and crates.
function drawPlanks() {
  const [c, g] = canvas(16, 16);
  const rand = seeded(71);
  px(g, PAL.rock, 0, 0, 16, 16);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    let x = Math.floor(rand() * 8) - 8;
    while (x < 16) {
      const len = 6 + Math.floor(rand() * 7);
      const light = rand() < 0.4;
      pxw(g, 16, light ? PAL.rockLight : PAL.rock, x, y, len - 1, 3);
      pxw(g, 16, light ? PAL.rockHi : PAL.rockLight, x, y, len - 1, 1);
      pxw(g, 16, PAL.rockDark, x + 1, y + 1, 1, 1);
      pxw(g, 16, PAL.rockDark, x + len - 3, y + 1, 1, 1);
      x += len;
    }
    px(g, PAL.rockDark, 0, y + 3, 16, 1);
  }
  for (let i = 0; i < 3; i++) px(g, PAL.rockDeep, Math.floor(rand() * 16), Math.floor(rand() * 15), 1, 1);
  return pixelTexture(c, 1);
}

// Grass: a base green with darker patches, light and highlight texels, small blades (a light
// tip over a dark foot) and a few flowers, so a lawn reads as grass up close and as a mottled
// green from afar.
function drawGrass() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(3);
  const at = () => [Math.floor(rand() * 32), Math.floor(rand() * 32)];
  px(g, PAL.grass, 0, 0, 32, 32);
  for (let i = 0; i < 9; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.grassDark, x, y, 3 + Math.floor(rand() * 3), 2);
    pxw(g, 32, PAL.grassDark, x + 1, y + 2, 2, 1);
  }
  for (let i = 0; i < 46; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.grassLight, x, y);
  }
  for (let i = 0; i < 12; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.grassHi, x, y);
  }
  for (let i = 0; i < 20; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.grassLight, x, y);
    pxw(g, 32, PAL.grassDark, x, y + 1);
  }
  const flowers = [PAL.cloud, PAL.flowerPink, PAL.flowerYellow, PAL.cloud, PAL.flowerViolet];
  for (const f of flowers) {
    const [x, y] = at();
    pxw(g, 32, f, x, y);
    pxw(g, 32, PAL.grassDark, x, y + 1);
  }
  return pixelTexture(c, 2);
}

// A packed earth path: warm light soil with darker and paler specks and little pebbles (a
// pale pair over a dark foot).
function drawRoad() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(8);
  const at = () => [Math.floor(rand() * 32), Math.floor(rand() * 32)];
  px(g, PAL.soilLight, 0, 0, 32, 32);
  for (let i = 0; i < 40; i++) {
    const [x, y] = at();
    pxw(g, 32, rand() < 0.5 ? PAL.soilHi : PAL.soil, x, y);
  }
  for (let i = 0; i < 12; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.soilDark, x, y, 2, 1);
  }
  for (let i = 0; i < 7; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.cliffLight, x, y, 2, 1);
    pxw(g, 32, PAL.cliffWarm, x + 1, y + 1, 1, 1);
  }
  return pixelTexture(c, 2);
}

// Sand: pale grains, short wind ripples (a dark line over a light one) and a few white
// shell flecks.
function drawSand() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(12);
  const at = () => [Math.floor(rand() * 32), Math.floor(rand() * 32)];
  px(g, PAL.sand, 0, 0, 32, 32);
  for (let i = 0; i < 36; i++) {
    const [x, y] = at();
    pxw(g, 32, rand() < 0.5 ? PAL.cloudWarm : PAL.sandDark, x, y);
  }
  for (let i = 0; i < 8; i++) {
    const [x, y] = at();
    const len = 4 + Math.floor(rand() * 4);
    pxw(g, 32, PAL.sandDark, x, y, len, 1);
    pxw(g, 32, PAL.cloudWarm, x + 1, y + 1, len - 1, 1);
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.cloud, x, y);
  }
  return pixelTexture(c, 2);
}

// Stone courses in a light and a dark: rows `rowH` texels high of blocks 6 to 12 long, each a
// highlight along its top, a dark line under every row and short vertical joints. Used for
// the shore and the quay.
function courses(rowH, base, light, dark, hi, seed) {
  const [c, g] = canvas(32, 32);
  const rand = seeded(seed);
  px(g, dark, 0, 0, 32, 32);
  for (let y = 0; y < 32; y += rowH) {
    let x = Math.floor(rand() * 6) - 6;
    while (x < 32) {
      const len = 6 + Math.floor(rand() * 7);
      const r = rand();
      const tone = r < 0.3 ? light : base;
      pxw(g, 32, tone, x, y, len - 1, rowH - 1);
      pxw(g, 32, tone === light ? hi : light, x, y, len - 1, 1);
      if (rand() < 0.5) pxw(g, 32, dark, x + 1 + Math.floor(rand() * (len - 3)), y + 1 + Math.floor(rand() * (rowH - 3)));
      x += len;
    }
  }
  return pixelTexture(c, 2);
}

// Soil in strata 8 texels (0.4 unit) high: a pale top edge, an ochre body, a dithered shadow
// at the foot of each layer, round pebbles, thin roots and flecks. The sides of the island.
function drawSoil() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(17);
  px(g, PAL.soil, 0, 0, 32, 32);
  for (let y = 0; y < 32; y += 8) {
    for (let x = 0; x < 32; x++) {
      pxw(g, 32, rand() < 0.55 ? PAL.soilHi : PAL.soilLight, x, y);
      if (rand() < 0.35) pxw(g, 32, PAL.soilLight, x, y + 1);
      if (x % 2 === 1) pxw(g, 32, PAL.soilDark, x, y + 5);
      pxw(g, 32, PAL.soilDark, x, y + 6);
      if (rand() < 0.8) pxw(g, 32, PAL.soilDeep, x, y + 7);
    }
    for (let i = 0; i < 6; i++) pxw(g, 32, rand() < 0.5 ? PAL.soilLight : PAL.soilDark, Math.floor(rand() * 32), y + 2 + Math.floor(rand() * 3));
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(rand() * 32);
    const y = Math.floor(rand() * 32);
    pxw(g, 32, PAL.soilLight, x, y, 2, 1);
    pxw(g, 32, PAL.cliffWarm, x, y + 1, 2, 1);
    pxw(g, 32, PAL.soilDeep, x + 1, y + 2, 1, 1);
  }
  for (let i = 0; i < 3; i++) {
    const x = Math.floor(rand() * 32);
    const y = Math.floor(rand() * 32);
    pxw(g, 32, PAL.soilDeep, x, y, 1, 3);
    pxw(g, 32, PAL.soilDeep, x + 1, y + 3, 1, 2);
  }
  return pixelTexture(c, 2);
}

// Brown rock under the island: strata 3 to 6 texels high in alternating browns, each a lit
// top edge and a deep line under it, cracks that run through two or three layers and bright
// flecks.
function drawRock() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(23);
  const tones = [PAL.rock, PAL.rockLight, PAL.rock, PAL.rockDark];
  let y = 0;
  let t = 0;
  while (y < 32) {
    const h = Math.min(3 + Math.floor(rand() * 4), 32 - y);
    const tone = tones[t % tones.length];
    px(g, tone, 0, y, 32, h);
    for (let x = 0; x < 32; x++) {
      if (rand() < 0.45) px(g, tone === PAL.rockLight ? PAL.rockHi : PAL.rockLight, x, y);
      if (h > 2) px(g, PAL.rockDeep, x, y + h - 1, 1, rand() < 0.85 ? 1 : 0);
    }
    y += h;
    t++;
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(rand() * 32);
    const cy = Math.floor(rand() * 26);
    pxw(g, 32, PAL.rockDeep, x, cy, 1, 3);
    pxw(g, 32, PAL.rockDeep, x + 1, cy + 3, 1, 3);
  }
  for (let i = 0; i < 12; i++) pxw(g, 32, PAL.rockHi, Math.floor(rand() * 32), Math.floor(rand() * 32));
  return pixelTexture(c, 2);
}

// The grey cliff: strata 4 to 7 texels high in pale grey, a warmer sandy grey and a darker
// grey, each with bright chips along its top, a shadow line under it and a few vertical
// joints; cracks that zig-zag down; and small tufts of green scrub on the ledges.
function drawCliff() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(31);
  const tones = [PAL.cliff, PAL.cliffLight, PAL.cliff, PAL.cliffWarm, PAL.cliffDark, PAL.cliffLight];
  const bands = [];
  let y = 0;
  let t = 0;
  while (y < 32) {
    const h = Math.min(4 + Math.floor(rand() * 4), 32 - y);
    bands.push([y, h]);
    const tone = tones[t % tones.length];
    const top = tone === PAL.cliffDark ? PAL.cliff : PAL.cliffHi;
    px(g, tone, 0, y, 32, h);
    for (let x = 0; x < 32; x++) {
      if (rand() < 0.5) px(g, top, x, y);
      if (h > 2) px(g, PAL.cliffDeep, x, y + h - 1, 1, rand() < 0.88 ? 1 : 0);
      if (rand() < 0.1) px(g, rand() < 0.5 ? PAL.cliffDark : PAL.cliffHi, x, y + 1 + Math.floor(rand() * Math.max(1, h - 2)));
    }
    for (let k = 0; k < 2; k++) px(g, PAL.cliffDark, Math.floor(rand() * 32), y + 1, 1, Math.max(1, h - 2));
    y += h;
    t++;
  }
  for (let i = 0; i < 3; i++) {
    let x = Math.floor(rand() * 32);
    let cy = Math.floor(rand() * 20);
    for (let s = 0; s < 6; s++) {
      pxw(g, 32, PAL.cliffDeep, x, cy, 1, 2);
      x += rand() < 0.5 ? -1 : 1;
      cy += 2;
    }
  }
  for (let i = 0; i < 5; i++) {
    const [by] = bands[1 + Math.floor(rand() * (bands.length - 1))];
    const x = Math.floor(rand() * 32);
    pxw(g, 32, PAL.leafDark, x, by - 1, 3, 1);
    pxw(g, 32, PAL.leaf, x + 1, by - 2, 1, 1);
    pxw(g, 32, PAL.leafLight, x + 2, by - 1, 1, 1);
  }
  return pixelTexture(c, 2);
}

// The headland's pale grey rock, rougher than the cliff's courses: broad strata 6 to 10 texels
// high in a light grey, a sandy warm grey and a shadow grey, each cut into uneven chunks with
// a lit top edge and a dark right and under edge, stained streaks that run down from the
// joints, a few diagonal cracks and tufts of green scrub in the crevices.
function drawCrag() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(47);
  const tones = [PAL.cliffLight, PAL.cliffWarm, PAL.cliffHi, PAL.cliffLight, PAL.cliff];
  px(g, PAL.cliffLight, 0, 0, 32, 32);
  const bands = [];
  let y = 0;
  let t = 0;
  while (y < 32) {
    const h = Math.min(6 + Math.floor(rand() * 5), 32 - y);
    bands.push([y, h]);
    const tone = tones[t % tones.length];
    const shade = tone === PAL.cliff ? PAL.cliffDark : tone === PAL.cliffWarm ? PAL.cliff : PAL.cliffWarm;
    pxw(g, 32, tone, 0, y, 32, h);
    for (let x = 0; x < 32; x++) {
      // A ragged lit lip along the top, a ragged shadow along the foot of the stratum.
      if (rand() < 0.6) pxw(g, 32, tone === PAL.cliffHi ? PAL.cloudWarm : PAL.cliffHi, x, y);
      if (rand() < 0.75) pxw(g, 32, shade, x, y + h - 1);
      if (rand() < 0.4) pxw(g, 32, shade, x, y + h - 2);
      if (rand() < 0.5) pxw(g, 32, PAL.cliffDeep, x, y + h - 1);
      if (rand() < 0.12) pxw(g, 32, rand() < 0.5 ? PAL.cliffHi : shade, x, y + 1 + Math.floor(rand() * Math.max(1, h - 3)));
    }
    // One or two joints that cut a stratum into slabs.
    for (let k = 0; k < 2; k++) {
      const jx = Math.floor(rand() * 32);
      pxw(g, 32, shade, jx, y + 1, 1, h - 2);
      pxw(g, 32, PAL.cliffHi, jx + 1, y + 2, 1, h - 4);
    }
    y += h;
    t++;
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(rand() * 32);
    const [by, bh] = bands[Math.floor(rand() * bands.length)];
    pxw(g, 32, PAL.cliffDark, x, by + 1, 1, bh + 2);
    pxw(g, 32, PAL.cliffWarm, x + 1, by + 2, 1, bh - 1);
  }
  for (let i = 0; i < 3; i++) {
    let x = Math.floor(rand() * 32);
    let cy = Math.floor(rand() * 22);
    for (let s = 0; s < 5; s++) {
      pxw(g, 32, PAL.cliffDeep, x, cy, 1, 2);
      x += rand() < 0.5 ? -1 : 1;
      cy += 2;
    }
  }
  for (let i = 0; i < 4; i++) {
    const [by] = bands[1 + Math.floor(rand() * (bands.length - 1))];
    const x = Math.floor(rand() * 32);
    pxw(g, 32, PAL.leafDark, x, by - 1, 4, 1);
    pxw(g, 32, PAL.leaf, x + 1, by - 2, 2, 1);
    pxw(g, 32, PAL.leafLight, x + 2, by - 3, 1, 1);
  }
  return pixelTexture(c, 2);
}

// Water: a base blue with ripples, each a light line over a deeper one a texel below and to
// the right, a few bright crests and foam flecks. Scrolls slowly (see terrain.js).
function drawWater() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(5);
  const at = () => [Math.floor(rand() * 32), Math.floor(rand() * 32)];
  px(g, PAL.water, 0, 0, 32, 32);
  for (let i = 0; i < 9; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.waterDeep, x, y, 5 + Math.floor(rand() * 4), 1);
  }
  for (let i = 0; i < 16; i++) {
    const [x, y] = at();
    const len = 3 + Math.floor(rand() * 4);
    pxw(g, 32, PAL.waterLight, x, y, len, 1);
    pxw(g, 32, PAL.waterDeep, x + 1, y + 1, len - 1, 1);
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.waterHi, x, y, 2, 1);
  }
  for (let i = 0; i < 2; i++) {
    const [x, y] = at();
    pxw(g, 32, PAL.cloud, x, y, 1, 1);
  }
  return pixelTexture(c, 2, false);
}

// A waterfall's colour: vertical streaks, scrolled downward.
function drawFallStreaks() {
  const [c, g] = canvas(8, 32);
  const rand = seeded(9);
  px(g, PAL.water, 0, 0, 8, 32);
  for (let x = 0; x < 8; x += 2) {
    for (let k = 0; k < 3; k++) px(g, rand() < 0.3 ? PAL.cloud : PAL.waterLight, x, Math.floor(rand() * 28), 1, 3 + Math.floor(rand() * 5));
  }
  return pixelTexture(c, 1, false);
}

// A waterfall's shape: solid at the top, dithered away toward the bottom (alpha is cut at
// 0.5, so the fade is a pixel pattern, not a blur). v = 1 at the top.
function drawFallFade() {
  const [c, g] = canvas(8, 32);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < 32; y++) {
    // Opaque down to row 19, then the share of solid texels falls to nothing by row 31.
    const keep = y < 19 ? 1 : Math.max(0, 1 - (y - 19) / 12);
    for (let x = 0; x < 8; x++) if ((bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16 < keep) px(g, '#ffffff', x, y);
  }
  return pixelTexture(c, 1, false);
}

export const plankTexture = once(drawPlanks);
export const grassTexture = once(drawGrass);
export const roadTexture = once(drawRoad);
export const sandTexture = once(drawSand);
export const soilTexture = once(drawSoil);
export const rockTexture = once(drawRock);
export const cliffTexture = once(drawCliff);
export const cragTexture = once(drawCrag);
export const shoreTexture = once(() => courses(4, PAL.sand, PAL.cloudWarm, PAL.sandDark, PAL.cloud, 41));
export const waterTexture = once(drawWater);
export const fallStreakTexture = once(drawFallStreaks);
export const fallFadeTexture = once(drawFallFade);
