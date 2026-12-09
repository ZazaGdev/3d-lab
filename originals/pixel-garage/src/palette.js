// The garage's one fixed palette and the material factory. Every material and every canvas
// texture takes its colours from PAL, so the whole room shares one small set of colours.
// Materials are toon-shaded with a three-step gradient, so faces shade in clean steps, and
// are cached per colour so the shader count stays low.
import * as THREE from 'three';

export const PAL = {
  // Darks: the outline-ish near black, the night outside, cords and rubber.
  ink: '#1d1924',
  night: '#27305a',
  nightDeep: '#181c3a',
  star: '#f7efc8',
  // The garage: concrete, painted brick, putty walls, wood and steel.
  concreteDark: '#6f6862',
  concrete: '#8e877d',
  concreteLight: '#a8a093',
  brick: '#a99a88',
  mortar: '#c8bba6',
  putty: '#d6c7a3',
  cream: '#f2e4bf',
  woodDark: '#7a4f31',
  wood: '#a8734a',
  woodLight: '#cf9a64',
  cardboard: '#c39a62',
  steelDark: '#565d62',
  steel: '#949b9a',
  // Toys and the car.
  coral: '#e8705a',
  mustard: '#e5b33f',
  teal: '#3e9c94',
  tealDark: '#2a6b6a',
  // Glows: bench green, machine cyan and the warm bulbs.
  greenDark: '#2f8a4c',
  green: '#86f27c',
  cyanDark: '#2a8ca6',
  cyan: '#77eef0',
  bulb: '#fff1bf',
};

// Shadow, mid and lit tones. Nearest filtering keeps the steps hard.
const STEPS = new Uint8Array([80, 165, 255]);
export const gradientMap = new THREE.DataTexture(STEPS, STEPS.length, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.colorSpace = THREE.NoColorSpace;
gradientMap.needsUpdate = true;

const cache = new Map();

function cached(key, make) {
  let m = cache.get(key);
  if (!m) {
    m = make();
    m.name = key;
    cache.set(key, m);
  }
  return m;
}

const hex = (c) => new THREE.Color(c).getHexString();

// A flat toon material in one palette colour, shared by every caller asking for it.
export function mat(color) {
  return cached(`toon-${hex(color)}`, () => new THREE.MeshToonNodeMaterial({ color, gradientMap }));
}

// A toon material that also glows on its own. Glows of the same pair share one material, so
// lighting.js can pulse every green (or cyan) glow through one `emissiveIntensity`.
export function glow(color, emissive = color, intensity = 1) {
  return cached(`glow-${hex(color)}-${hex(emissive)}`, () => {
    const m = new THREE.MeshToonNodeMaterial({ color, emissive, gradientMap });
    m.emissiveIntensity = intensity;
    return m;
  });
}

// A toon material showing a pixel texture; one per texture key.
export function mapMat(texture, key, opts = {}) {
  return cached(`map-${key}`, () => new THREE.MeshToonNodeMaterial({ map: texture, gradientMap, ...opts }));
}

// An unlit material in one palette colour (the bulbs: lit on top of their own glow they
// would burn out to white).
export function flat(color) {
  return cached(`flat-${hex(color)}`, () => new THREE.MeshBasicNodeMaterial({ color }));
}

// An unlit material showing a texture as drawn (the night sky in the door windows).
export function flatMap(texture, key) {
  return cached(`flat-${key}`, () => new THREE.MeshBasicNodeMaterial({ map: texture }));
}
