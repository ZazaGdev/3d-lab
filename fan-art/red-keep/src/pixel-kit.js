// Shared helpers for the pixel textures (pixels.js for the ground, pixels-castle.js for the
// castle): a seeded random source, tiny canvases, nearest-filtered textures and the registry
// main.js uses to upload them one a frame.
import * as THREE from 'three';

const textures = [];

// A texel is 1/16 of TEX_SCALE world units, whatever the texture's size: a 16 px texture
// repeats once per TEX_SCALE, a 32 px one once per 2 * TEX_SCALE (its `tile` of 2). Sized so a
// texel is about one render pixel at the start view on High (pixel size 2).
export const TEX_SCALE = 1.2;

// A small seeded random source, so every load draws the same picture.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

// `tile` is the size in tiles of 16 texels; materials that take the map get it as the
// texture's repeat, node materials scale the UVs themselves (`repeat` is left alone there).
export function pixelTexture(c, tile = 1, applyRepeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (applyRepeat) t.repeat.set(1 / (tile * TEX_SCALE), 1 / (tile * TEX_SCALE));
  textures.push(t);
  return t;
}

export function pixelTextures() {
  return textures;
}

// Each texture is drawn once, however many surfaces ask for it.
export function once(make) {
  let t = null;
  return () => (t ??= make());
}

export function px(g, color, x, y, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

// The same, wrapping round a square tile of `size` so a shape cut by the edge continues on
// the other side and the texture repeats without a seam.
export function pxw(g, size, color, x, y, w = 1, h = 1) {
  const xs = ((x % size) + size) % size;
  const ys = ((y % size) + size) % size;
  for (const ox of [0, -size]) for (const oy of [0, -size]) px(g, color, xs + ox, ys + oy, w, h);
}
