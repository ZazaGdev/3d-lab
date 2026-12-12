// The dragon's pixel textures, in palette colours, at the castle's texel size (a texel is
// 1/16 of TEX_SCALE world units): overlapping scales on the body, cross plates on the belly and
// leathery membranes with veins and mottles, one per membrane tone.
import { PAL } from './palette.js';
import { seeded, canvas, pixelTexture, once, px, pxw } from './pixel-kit.js';

// Scales: rows 4 texels high of scales 4 wide, every other row shifted by half a scale. Each
// has a light cap, a body of its own and a dark lower edge over deep gaps, and now and then a
// bright glint.
function drawScales() {
  const [c, g] = canvas(16, 16);
  const rand = seeded(91);
  px(g, PAL.dragonDeep, 0, 0, 16, 16);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const shift = row % 2 ? 2 : 0;
    for (let k = 0; k < 4; k++) {
      const x = shift + k * 4;
      const r = rand();
      const body = r < 0.25 ? PAL.dragonDark : r < 0.8 ? PAL.dragon : PAL.dragonLight;
      pxw(g, 16, body, x, y, 3, 3);
      pxw(g, 16, body === PAL.dragonLight ? PAL.dragonHi : PAL.dragonLight, x, y, 2, 1);
      pxw(g, 16, PAL.dragonDark, x + 1, y + 2, 2, 1);
      if (rand() < 0.3) pxw(g, 16, PAL.dragonHi, x + 1, y, 1, 1);
    }
  }
  return pixelTexture(c, 1);
}

// Belly: pale plates across the body (the texture's x runs along it), each with a light edge
// and a dark joint, with a few specks.
function drawBelly() {
  const [c, g] = canvas(16, 16);
  const rand = seeded(92);
  px(g, PAL.dragonBelly, 0, 0, 16, 16);
  for (let k = 0; k < 4; k++) {
    const x = k * 4;
    px(g, PAL.hornDark, x, 0, 1, 16);
    px(g, PAL.horn, x + 1, 0, 1, 16);
  }
  for (let i = 0; i < 12; i++) pxw(g, 16, rand() < 0.5 ? PAL.horn : PAL.hornDark, Math.floor(rand() * 16), Math.floor(rand() * 16));
  return pixelTexture(c, 1);
}

// A membrane in one tone: a main vein along the texture's x at the top and a branching vein
// halfway, a few darker flecks and lighter mottles. `ramp` is [dark, base, light, glint]; the
// vein and the finger edge (v = 0 of a wedge) both fall on row 0, so veins follow the fingers.
function drawMembrane(ramp, seed) {
  const [c, g] = canvas(32, 32);
  const rand = seeded(seed);
  px(g, ramp[1], 0, 0, 32, 32);
  for (let i = 0; i < 26; i++) pxw(g, 32, rand() < 0.6 ? ramp[2] : ramp[0], Math.floor(rand() * 32), 2 + Math.floor(rand() * 28), 1 + Math.floor(rand() * 3), 1);
  px(g, ramp[0], 0, 0, 32, 1);
  px(g, ramp[2], 0, 1, 32, 1);
  for (let x = 0; x < 32; x += 8) {
    pxw(g, 32, ramp[0], x, 16, 5, 1);
    for (let i = 1; i <= 4; i++) {
      pxw(g, 32, ramp[0], x + 4 + i, 16 - i, 1, 1);
      pxw(g, 32, ramp[0], x + 4 + i, 16 + i, 1, 1);
    }
  }
  for (let i = 0; i < 5; i++) pxw(g, 32, ramp[3], Math.floor(rand() * 32), 3 + Math.floor(rand() * 26), 1, 1);
  return pixelTexture(c, 2);
}

export const scaleTexture = once(drawScales);
export const bellyTexture = once(drawBelly);
export const membraneDarkTexture = once(() => drawMembrane([PAL.wingDeep, PAL.wingDark, PAL.wing, PAL.wingLight], 93));
export const membraneTexture = once(() => drawMembrane([PAL.wingDark, PAL.wing, PAL.wingLight, PAL.wingHi], 94));
export const membraneLightTexture = once(() => drawMembrane([PAL.wing, PAL.wingLight, PAL.wingHi, PAL.horn], 95));
