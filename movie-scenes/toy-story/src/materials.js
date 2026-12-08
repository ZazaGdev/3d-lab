// Shared physically based materials. CC0 photo maps (listed in assets/textures/SOURCES.md)
// add grain, weave, brush marks and wear; our own canvas-drawn colour maps stay the colour.
import * as THREE from 'three';
import {
  materialReference, materialRoughness, mx_noise_float, normalMap, positionWorld, texture, uv, vec2,
} from 'three/tsl';

// Each map is a static URL so the build copies the file.
const FILES = {
  floorColor: new URL('../assets/textures/laminate_floor_03_diff_2k.jpg', import.meta.url),
  floorNormal: new URL('../assets/textures/laminate_floor_03_nor_gl_2k.jpg', import.meta.url),
  floorRough: new URL('../assets/textures/laminate_floor_03_rough_2k.jpg', import.meta.url),
  woodColor: new URL('../assets/textures/oak_veneer_01_diff_1k.jpg', import.meta.url),
  woodNormal: new URL('../assets/textures/oak_veneer_01_nor_gl_1k.jpg', import.meta.url),
  woodRough: new URL('../assets/textures/oak_veneer_01_rough_1k.jpg', import.meta.url),
  fabricNormal: new URL('../assets/textures/rough_linen_nor_gl_1k.jpg', import.meta.url),
  fabricRough: new URL('../assets/textures/rough_linen_rough_1k.jpg', import.meta.url),
  plasterNormal: new URL('../assets/textures/painted_plaster_wall_nor_gl_1k.jpg', import.meta.url),
  paperNormal: new URL('../assets/textures/Paper005_2K-JPG_NormalGL.jpg', import.meta.url),
  paintNormal: new URL('../assets/textures/PaintedWood001_1K-JPG_NormalGL.jpg', import.meta.url),
  paintRough: new URL('../assets/textures/PaintedWood001_1K-JPG_Roughness.jpg', import.meta.url),
  metalNormal: new URL('../assets/textures/Metal009_1K-JPG_NormalGL.jpg', import.meta.url),
  metalRough: new URL('../assets/textures/Metal009_1K-JPG_Roughness.jpg', import.meta.url),
  cardColor: new URL('../assets/textures/Cardboard002_1K-JPG_Color.jpg', import.meta.url),
  cardNormal: new URL('../assets/textures/Cardboard002_1K-JPG_NormalGL.jpg', import.meta.url),
  cardRough: new URL('../assets/textures/Cardboard002_1K-JPG_Roughness.jpg', import.meta.url),
};
const COLOR_MAPS = new Set(['floorColor', 'woodColor', 'cardColor']);
// Seen at grazing angles across the room: these get the renderer's full anisotropy.
const WIDE_MAPS = new Set(['floorColor', 'floorNormal', 'floorRough', 'paperNormal', 'plasterNormal']);

// Decoded off the main thread (fetch and createImageBitmap) and flipped as they decode. An
// <img> is decoded on the main thread when it is first uploaded, 5-44 ms a map, which added
// about 180 ms to one start-up frame. The maps' sRGB profiles need no colour conversion.
const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
async function load(key) {
  const tex = new THREE.Texture(await loader.loadAsync(FILES[key].href));
  tex.flipY = false;
  tex.needsUpdate = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = COLOR_MAPS.has(key) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.userData.key = key;
  return [key, tex];
}

// Top-level await: every module that imports this one gets materials whose maps are already
// loaded, so the one-time environment capture in main.js sees the finished room.
const maps = Object.fromEntries(await Promise.all(Object.keys(FILES).map(load)));

// The floor and the wood each use their maps at a single repeat, so they set it on one copy
// of the map. Every other map is sampled at its repeat in the material (`tile` below): each
// GPU texture is one upload, so a copy per repeat would upload the same image again.
const tiles = new Map();
function tiled(key, rx, ry = rx) {
  const id = `${key}|${rx.toFixed(4)}|${ry.toFixed(4)}`;
  if (!tiles.has(id)) {
    const t = maps[key].clone();
    t.repeat.set(rx, ry);
    tiles.set(id, t);
  }
  return tiles.get(id);
}

// The shared maps some material samples through `tile` (the floor and wood use copies only).
const sampled = new Set();

// A shared map sampled at a repeat (and rotation) in UV units, the same transform as a
// texture's repeat and rotation (centre 0, 0). The normal map's tangent frame comes from the
// mesh UVs either way.
function tile(key, rx, ry = rx, rotation = 0) {
  sampled.add(maps[key]);
  let st = uv();
  if (rotation) {
    const c = Math.cos(rotation);
    const s = Math.sin(rotation);
    st = vec2(st.x.mul(c).add(st.y.mul(s)), st.x.mul(-s).add(st.y.mul(c)));
  }
  return texture(maps[key], st.mul(vec2(rx, ry)));
}

// Node material with tiled detail maps: `normal` and `rough` are map keys (or null), the
// strength comes from the material's own normalScale and roughness as before.
function detailed(params, { normal = null, rough = null, color = null, rx, ry = rx, rotation = 0 }) {
  const m = new THREE.MeshPhysicalNodeMaterial(params);
  const ref = (name, type) => materialReference(name, type, m);
  if (color) m.colorNode = tile(color, rx, ry, rotation).rgb.mul(ref('color', 'color'));
  if (normal) m.normalNode = normalMap(tile(normal, rx, ry, rotation), ref('normalScale', 'vec2'));
  if (rough) m.roughnessNode = ref('roughness', 'float').mul(tile(rough, rx, ry, rotation).g);
  return m;
}

// Sharper maps at grazing angles once the renderer exists.
export function applyMaterialAnisotropy(renderer) {
  const max = renderer.getMaxAnisotropy();
  for (const t of [...Object.values(maps), ...tiles.values()]) {
    t.anisotropy = WIDE_MAPS.has(t.userData.key) ? max : Math.min(8, max);
    t.needsUpdate = true;
  }
}

// Every map a material uses, for uploading them one at a time before the first render.
export function materialTextures() {
  return [...sampled, ...tiles.values()];
}

const v2 = (s) => new THREE.Vector2(s, s);
// A repeat given as one number or as [x, y].
const pair = (r) => (Array.isArray(r) ? r : [r, r]);

// Metres of surface per texture tile for maps laid out in metres (see metresUV in shapes.js).
const WOOD_TILE = 0.6;
const PAINT_TILE = 0.5;

// Materials on geometry whose UVs are in metres (wood boards, painted trim) carry
// `userData.metres`, so the box helpers know to lay their UVs out that way.
function inMetres(material) {
  material.userData.metres = true;
  return material;
}

// Identical materials are one shared object: fewer materials means fewer render pipelines
// to build on the first frames. Nothing changes a factory material after it is made.
const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

// A cache key for factory arguments: textures by id, colours and vectors by value.
function keyOf(v) {
  if (v === null || typeof v !== 'object') return String(v);
  if (v.isTexture) return `t${v.id}`;
  if (v.isColor) return `c${v.getHexString()}`;
  if (v.isVector2) return `v${v.x},${v.y}`;
  if (Array.isArray(v)) return `[${v.map(keyOf).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${k}:${keyOf(v[k])}`).join(',')}}`;
}

// Wraps a material factory so the same arguments return the same material.
function shared(name, make) {
  return (...args) => cached(`${name}|${keyOf(args)}`, () => make(...args));
}

// Varnished honey-coloured plank floor, w x d metres, planks about 15.5 cm wide.
export function floorMaterial(w, d) {
  const tile = 1.7; // 11 planks per tile
  const rx = w / tile;
  const ry = d / tile;
  const m = new THREE.MeshPhysicalNodeMaterial({
    // A touch warmer than the scan, towards honey.
    color: new THREE.Color().setRGB(1.12, 1.0, 0.84),
    map: tiled('floorColor', rx, ry),
    normalMap: tiled('floorNormal', rx, ry),
    normalScale: v2(0.6),
    roughnessMap: tiled('floorRough', rx, ry),
    clearcoat: 0.5,
  });
  // The scanned roughness varies by only about 1 %; stretch it so each plank has its own
  // sheen, and add a soft, large-scale wear pattern so the reflection breaks up.
  const plank = materialRoughness.sub(0.516);
  const wear = mx_noise_float(positionWorld.xz.mul(1.4));
  m.roughnessNode = plank.mul(9).add(0.45).add(wear.mul(0.08)).clamp(0.22, 0.72);
  m.clearcoatRoughnessNode = plank.mul(4).add(0.14).add(wear.mul(0.05)).clamp(0.05, 0.28);
  return m;
}

// Wood tints: honey for the bed, desk and bedside table, mid for the bookshelf and drawer
// fronts, dark for the toy chest.
export const WOOD_LIGHT = [1.2, 1.1, 0.92];
export const WOOD_MID = [0.85, 0.66, 0.48];
export const WOOD_DARK = [0.52, 0.37, 0.26];

// Oak with a satin varnish. `tint` ([r, g, b], linear, may pass 1) multiplies the photo
// colour to make the light, mid and dark woods.
export const wood = shared('wood', (tint, extra = {}) => inMetres(new THREE.MeshPhysicalMaterial({
  color: new THREE.Color().setRGB(...tint),
  map: tiled('woodColor', 1 / WOOD_TILE),
  normalMap: tiled('woodNormal', 1 / WOOD_TILE),
  normalScale: v2(0.7),
  roughnessMap: tiled('woodRough', 1 / WOOD_TILE),
  roughness: 0.85,
  clearcoat: 0.25,
  clearcoatRoughness: 0.32,
  ...extra,
})));

// Painted wood or metal with a faint brush texture. Without a colour map the strokes follow
// the boards (UVs in metres); with one, `repeat` sets the detail in UV units.
export const paint = shared('paint', (color, { map = null, repeat = 1, ...extra } = {}) => {
  const r = map ? repeat : 1 / PAINT_TILE;
  const m = detailed({
    color,
    map,
    normalScale: v2(0.35),
    roughness: 1.15,
    ...extra,
    // The scanned strokes run across the image; turned a quarter so they run along v.
  }, { normal: 'paintNormal', rough: 'paintRough', rx: r, rotation: Math.PI / 2 });
  return map ? m : inMetres(m);
});

// Woven cloth with sheen. `repeat` is the weave tiling in UV units.
export const fabric = shared('fabric', (color, { map = null, repeat = 8, sheenColor = '#e8ddd0', ...extra } = {}) => {
  const [rx, ry] = pair(repeat);
  return detailed({
    color,
    map,
    normalScale: v2(0.8),
    roughness: 1.2,
    sheen: 1,
    sheenColor,
    sheenRoughness: 0.55,
    ...extra,
  }, { normal: 'fabricNormal', rough: 'fabricRough', rx, ry });
});

// Paper and printed card with a fibre texture. `repeat` in UV units.
export const paper = shared('paper', (color, { map = null, repeat = 1, ...extra } = {}) => {
  const [rx, ry] = pair(repeat);
  return detailed({
    color,
    map,
    normalScale: v2(0.6),
    roughness: 0.8,
    ...extra,
  }, { normal: 'paperNormal', rx, ry });
});

// Brushed metal (brass, steel, iron).
export const metal = shared('metal', (color, { repeat = 3, roughness = 0.68, ...extra } = {}) => detailed({
  color,
  metalness: 1,
  normalScale: v2(0.3),
  roughness,
  ...extra,
}, { normal: 'metalNormal', rough: 'metalRough', rx: repeat }));

// Smooth moulded plastic, enamel or lacquered tin: no photo detail needed.
export const plastic = shared('plastic', (color, extra = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.35, ...extra,
}));

// Brown corrugated cardboard. `repeat` in UV units.
export const cardboard = shared('cardboard', ({ repeat = 1, ...extra } = {}) => {
  const [rx, ry] = pair(repeat);
  return detailed({
    normalScale: v2(0.7),
    roughness: 1.25,
    ...extra,
  }, { color: 'cardColor', normal: 'cardNormal', rough: 'cardRough', rx, ry });
});

// Matt painted plaster for the ceiling. `repeat` in UV units.
export const plaster = shared('plaster', (color, { repeat = 1, ...extra } = {}) => {
  const [rx, ry] = pair(repeat);
  return detailed({
    color,
    normalScale: v2(0.5),
    roughness: 0.92,
    ...extra,
  }, { normal: 'plasterNormal', rx, ry });
});
