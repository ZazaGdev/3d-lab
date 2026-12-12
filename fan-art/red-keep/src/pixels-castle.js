// The castle's pixel textures, all in palette colours, about one texel per render pixel at
// the start view: red-brown brick with mortar lines and a few darker and lighter bricks,
// pale sandstone trim in ashlar blocks, and roof tiles in rows with a shadow edge under each.
import { PAL } from './palette.js';
import { seeded, canvas, pixelTexture, once, px, pxw } from './pixel-kit.js';

// One tone up or down a five-tone ramp [deep, dark, base, light, hi].
const up = (ramp, i) => ramp[Math.min(4, i + 1)];
const down = (ramp, i) => ramp[Math.max(0, i - 1)];

// Brick: courses 4 texels high (three of brick and a mortar line) of bricks 7 long and a
// joint, in running bond. Every brick has a lighter top row, a body in one of five tones and
// now and then a darker chip; a texture is one 32 px tile (2 per repeat).
function drawBrick(ramp, mortar, seed, pick) {
  const [c, g] = canvas(32, 32);
  const rand = seeded(seed);
  px(g, mortar, 0, 0, 32, 32);
  for (let row = 0; row < 8; row++) {
    const y = row * 4;
    const shift = row % 2 ? 4 : 0;
    for (let k = 0; k < 4; k++) {
      const x = shift + k * 8;
      const r = rand();
      const tone = r < pick[0] ? 2 : r < pick[1] ? 3 : r < pick[2] ? 1 : r < pick[3] ? 0 : 4;
      pxw(g, 32, ramp[tone], x, y, 7, 3);
      pxw(g, 32, up(ramp, tone), x, y, 7, 1);
      pxw(g, 32, down(ramp, tone), x + 1, y + 2, 6, 1);
      if (rand() < 0.22) pxw(g, 32, down(ramp, tone), x + 2 + Math.floor(rand() * 4), y + 1, 1, 1);
      if (rand() < 0.12) pxw(g, 32, up(ramp, tone), x + 1 + Math.floor(rand() * 4), y + 1, 2, 1);
    }
  }
  return pixelTexture(c, 2);
}

const BRICK = [PAL.brickDeep, PAL.brickDark, PAL.brick, PAL.brickLight, PAL.brickHi];
// A warmer, lighter brick for the upper courses of the towers.
const BRICK_WARM = [PAL.brickDark, PAL.brick, PAL.brickLight, PAL.brickHi, PAL.peach];

// Sandstone trim: ashlar blocks 7 texels high in rows, each a lighter top row, speckles and a
// hairline crack here and there. Row cuts differ per row so the joints do not line up.
function drawTrim() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(77);
  const ramp = [PAL.trimDeep, PAL.trimDeep, PAL.trim, PAL.trimLight, PAL.trimHi];
  px(g, PAL.trimDeep, 0, 0, 32, 32);
  const rows = [[14, 18], [20, 12], [10, 22], [16, 16]];
  rows.forEach((widths, row) => {
    const y = row * 8;
    let x = row * 5;
    for (const w of widths) {
      const tone = rand() < 0.35 ? 3 : 2;
      pxw(g, 32, ramp[tone], x, y, w - 1, 7);
      pxw(g, 32, up(ramp, tone), x, y, w - 1, 1);
      for (let i = 0; i < 6; i++) pxw(g, 32, rand() < 0.5 ? up(ramp, tone) : down(ramp, tone), x + 1 + Math.floor(rand() * (w - 3)), y + 1 + Math.floor(rand() * 5));
      if (rand() < 0.3) {
        const cx = x + 2 + Math.floor(rand() * (w - 5));
        pxw(g, 32, PAL.trimDeep, cx, y + 2, 1, 2);
        pxw(g, 32, PAL.trimDeep, cx + 1, y + 4, 1, 2);
      }
      x += w;
    }
  });
  return pixelTexture(c, 2);
}

// Roof tiles: rows 4 texels high of tiles 8 wide in running bond; a light top edge, a deep
// shadow row under each, a joint between tiles, some lighter tiles and a few bright flecks.
function drawRoof() {
  const [c, g] = canvas(32, 32);
  const rand = seeded(61);
  px(g, PAL.roofDeep, 0, 0, 32, 32);
  for (let row = 0; row < 8; row++) {
    const y = row * 4;
    const shift = row % 2 ? 4 : 0;
    for (let k = 0; k < 4; k++) {
      const x = shift + k * 8;
      const r = rand();
      const body = r < 0.18 ? PAL.roofLight : r < 0.28 ? PAL.roofDeep : PAL.roof;
      pxw(g, 32, body, x, y, 7, 3);
      pxw(g, 32, body === PAL.roofLight ? PAL.roofHi : PAL.roofLight, x + 1, y, 6, 1);
      pxw(g, 32, PAL.roofDeep, x, y + 2, 7, 1);
      if (rand() < 0.3) pxw(g, 32, PAL.roofHi, x + 1 + Math.floor(rand() * 5), y, 1, 1);
    }
  }
  return pixelTexture(c, 2);
}

export const roofTexture = once(drawRoof);
export const stoneRustTexture = once(() => drawBrick(BRICK, PAL.mortar, 51, [0.5, 0.72, 0.9, 0.95]));
export const stoneOrangeTexture = once(() => drawBrick(BRICK_WARM, PAL.brickDark, 52, [0.46, 0.7, 0.88, 0.94]));
export const stonePeachTexture = once(drawTrim);
