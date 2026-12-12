// The diorama's one fixed palette and the material factory. Every material and every canvas
// texture takes its colours from PAL. The ramps are hue-shifted the way hand-made pixel art
// is: the dark end turns cooler and more saturated (toward blue-violet), the light end warmer
// (toward yellow), so a shaded face never just goes grey-brown. Materials are toon-shaded
// with a four-step gradient, and are cached per colour or texture so the shader count stays
// low.
import * as THREE from 'three';
import { uniform } from 'three/tsl';

export const PAL = {
  // Sky: a smooth blue from the top to a warm pale haze at the horizon (sky.js paints it at
  // full resolution, not through the pixel pass); clouds, their shade and their warm light.
  skyTop: '#3f86dc',
  skyMid: '#8fc4f3',
  skyLow: '#f5ecd9',
  cloud: '#ffffff',
  cloudShade: '#b4cde8',
  cloudWarm: '#fff3dc',
  // Grass: a teal shadow up to a yellow highlight.
  grassDeep: '#1f6a4c',
  grassDark: '#2e8847',
  grass: '#5db443',
  grassLight: '#a0da4f',
  grassHi: '#d4ee6e',
  // Leaves of the trees (a little deeper than the lawn so a tree parts from the grass).
  leafDeep: '#1b5a49',
  leafDark: '#277446',
  leaf: '#3c9644',
  leafLight: '#6dbd48',
  leafHi: '#aedc5a',
  // The cypresses' narrow flames.
  cypressDeep: '#124439',
  cypressDark: '#1a5a43',
  cypress: '#26724a',
  cypressLight: '#3f9150',
  // Soil, from a cool red-brown shadow to a warm ochre light.
  soilDeep: '#8a5638',
  soilDark: '#b07a3e',
  soil: '#d09a46',
  soilLight: '#ecc46c',
  soilHi: '#f8dc8c',
  // The brown rock under the island.
  rockDeep: '#46303c',
  rockDark: '#5e3a34',
  rock: '#8a5330',
  rockLight: '#b8764a',
  rockHi: '#d99a62',
  // Grey stone: the headland's cliffs, the boulders, the fountain. A cool blue-grey shadow, a
  // warm sandy light and a warm strata tone.
  cliffDeep: '#4b4d60',
  cliffDark: '#686a78',
  cliff: '#938c86',
  cliffLight: '#c0b8aa',
  cliffHi: '#e2dac6',
  cliffWarm: '#b49e84',
  // Water and the pale shore.
  waterDeep: '#2c78cc',
  water: '#46a8e2',
  waterLight: '#92dcf2',
  waterHi: '#dcf6fb',
  sand: '#ecd9a2',
  sandDark: '#c4ad78',
  // The castle's brick, from a cool plum-red shadow to a warm sunlit orange, and its mortar.
  brickDeep: '#612a30',
  brickDark: '#84392e',
  brick: '#b04e30',
  brickLight: '#cf6c3d',
  brickHi: '#e88c4c',
  mortar: '#6e3330',
  // The lighter sandstone trim (cornices, rims, quoins, window surrounds): pale peach-tan.
  trimDeep: '#a98264',
  trim: '#d9b389',
  trimLight: '#ecd0a4',
  trimHi: '#faeac8',
  // Older names for the castle's tones, still used for flat parts.
  rustDeep: '#8c3a28',
  rust: '#b9532f',
  orange: '#d97440',
  peach: '#eea560',
  peachLight: '#f8cc90',
  // Roof tiles.
  roofDeep: '#47202a',
  roof: '#6c2b22',
  roofLight: '#8f3d2b',
  roofHi: '#b4563a',
  // Flower beds.
  flowerRed: '#d6453d',
  flowerPink: '#f08fb0',
  flowerYellow: '#ffd25a',
  flowerViolet: '#a874e0',
  // The dragon: a bronze-green body from a cool shadow to a warm light, a paler belly, warm
  // amber wing membranes, pale bone for horns and claws, a tan ridge of spines.
  dragonDeep: '#26443b',
  dragonDark: '#3d6140',
  dragon: '#617f42',
  dragonLight: '#8c9a4a',
  dragonHi: '#c2b45e',
  dragonBelly: '#d6c68a',
  wingDeep: '#97501f',
  wingDark: '#c4702e',
  wing: '#eba03c',
  wingLight: '#f8cf6a',
  wingHi: '#ffe9a6',
  horn: '#efe3c0',
  hornDark: '#c2aa7c',
  // Lit windows and the dark slits.
  windowLit: '#ffd25a',
  ink: '#261a2c',
};

// Seconds since start, shared by the water, the waterfalls and the other scrolling textures.
export const timeU = uniform(0);

// Four steps of light: deep shadow, shadow, lit and full sun. Nearest filtering keeps the
// steps hard. The sun's cut-offs fall at the dot product -0.5, 0 and 0.5, so with the sun
// where it is the roofs and grass take the full step, the sunward walls the lit one, the
// front walls the shadow one and the far walls the deep one.
const STEPS = new Uint8Array([78, 138, 200, 255]);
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

// A textured toon material drawn on both faces (the wing membranes); one per texture key.
export function mapMatTwoSided(texture, key) {
  return cached(`map2-${key}`, () => new THREE.MeshToonNodeMaterial({ map: texture, gradientMap, side: THREE.DoubleSide }));
}

// A toon material showing a pixel texture; one per texture key.
export function mapMat(texture, key) {
  return cached(`map-${key}`, () => new THREE.MeshToonNodeMaterial({ map: texture, gradientMap }));
}

// A toon material whose colour comes from a node (the scrolling water); one per key.
export function nodeMat(key, colorNode) {
  return cached(`node-${key}`, () => {
    const m = new THREE.MeshToonNodeMaterial({ gradientMap });
    m.colorNode = colorNode;
    return m;
  });
}

// An unlit material in one palette colour (lit windows, clouds).
export function flat(color) {
  return cached(`flat-${hex(color)}`, () => new THREE.MeshBasicNodeMaterial({ color }));
}

// An unlit material from a node, optionally with a cut-out edge (the waterfalls).
export function flatNode(key, colorNode, alphaTest = 0) {
  return cached(`flatnode-${key}`, () => {
    const m = new THREE.MeshBasicNodeMaterial();
    m.colorNode = colorNode;
    if (alphaTest > 0) m.alphaTest = alphaTest;
    return m;
  });
}
