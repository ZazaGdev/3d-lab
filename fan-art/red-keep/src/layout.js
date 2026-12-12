// Where everything stands on the island: one place for the numbers terrain.js, island.js,
// grounds.js and harbour.js all read. World layout (x right, z toward the viewer, y up; the
// island is 24 x 24 units of 0.5 unit cells with its grass top at y = 0, and the start camera
// looks from the front right):
//   the hill: a 9 x 8 plateau at y = 3 in the back left (x -10.5..-1.5, z -10..-2) with ledged
//   cliffs on the left, back and front, and on its right side (the landward side) two
//   terraces at y = 2 and y = 1 behind grey retaining walls, with stairs, and the road down
//   to the outer wall and its small gate at x = 7.5;
//   the bay: water in front of the hill (y = -0.3) with a stone quay under the cliff, a sandy
//   shore and a river channel that runs out over the front edge as the long waterfall;
//   the right front: the harbour (boathouse, pier, storehouse), gardens and a grove.
export const CELL = 0.5;
export const N = 48;
export const WATER_Y = -0.3;
export const SAND_Y = -0.1;
export const HILL_Y = 3;
export const PLAT = { x0: -10.5, x1: -1.5, z0: -10, z1: -2 };

// The terraces to the right of the plateau: [distance from its right edge, height].
export function terraceY(dR) {
  if (dR <= 2) return 2;
  if (dR <= 4) return 1;
  return 0;
}

// Water, as world rectangles (x0, x1, z0, z1). `fall` marks the ones that pour over the edge.
export const BAY = { x0: -10.5, x1: 1.5, z0: -0.5, z1: 6.5 };
export const CHANNEL = { x0: -6.0, x1: -4.5, z0: 6.5, z1: 12.0, fall: true };
export const WATER = [BAY, CHANNEL];
export const QUAY = { x0: -9.0, x1: -1.0, z0: -1.0, z1: -0.5 };

// The road from the gatehouse down the terraces to the outer wall, as a polyline of world
// points on cell boundaries (it is one unit wide). Paths are the narrower garden ways.
export const ROAD = [
  [-1.5, -4], [1, -4], [1, -6.5], [4.5, -6.5], [4.5, -3.5], [7.5, -3.5], [11.5, -3.5],
];
export const PATHS = [
  [[4.5, -3.5], [4.5, 3.5], [2.0, 3.5]],
  [[4.5, 3.5], [4.5, 7], [6, 7]],
  [[4.5, 7], [4.5, 10.5]],
];
// Stone stairs where the road crosses a drop: x0, x1, z0, z1 and the height of the step.
export const STAIRS = [
  { x0: -1.5, x1: -1.0, z0: -4.5, z1: -3.5, top: 2.5 },
  { x0: 0.0, x1: 0.5, z0: -4.5, z1: -3.5, top: 1.5 },
  { x0: 2.0, x1: 2.5, z0: -7.0, z1: -6.0, top: 0.5 },
];
// Paved circles (the fountain's plaza).
export const FOUNTAIN = { x: 6.5, z: 7.5 };
export const PLAZAS = [{ ...FOUNTAIN, r: 1.9 }];

// The harbour and the garden's buildings (footprints; the scatter of trees and flowers keeps
// clear of them).
export const BOATHOUSE = { x0: 2.0, x1: 3.9, z0: -0.2, z1: 1.8 };
export const STOREHOUSE = { x0: 5.3, x1: 7.1, z0: 0.4, z1: 2.3 };
export const PAVILION = { x0: 9.2, x1: 10.8, z0: 8.6, z1: 10.2 };
export const PIER = { x0: -2.4, x1: 2.0, z0: 3.0, z1: 4.0 };
// The small buildings inside the castle's lower rings (keep.js builds them): centre, size,
// height, the ring's ground level and which way the pitched roof runs (no roof: a flat top
// with merlons).
export const WARD_BLOCKS = [
  { x: -0.5, z: -8.4, w: 1.0, d: 1.2, h: 1.0, base: 2, roof: 'z', tone: 'orange' },
  { x: -0.5, z: -6.3, w: 0.9, d: 0.8, h: 0.8, base: 2, tone: 'rust' },
  { x: 1.55, z: -8.6, w: 1.3, d: 1.2, h: 1.1, base: 1, tone: 'orange' },
  { x: 1.95, z: -3.0, w: 0.8, d: 0.7, h: 0.8, base: 1, roof: 'x', tone: 'rust' },
  { x: 3.7, z: -8.8, w: 1.8, d: 1.3, h: 1.5, base: 0, roof: 'x', tone: 'orange' },
  { x: 6.3, z: -8.8, w: 1.3, d: 1.3, h: 1.2, base: 0, tone: 'rust' },
  { x: 6.3, z: -5.5, w: 1.3, d: 1.0, h: 1.0, base: 0, roof: 'x', tone: 'orange' },
  { x: 3.3, z: -4.2, w: 0.9, d: 1.4, h: 0.9, base: 0, roof: 'z', tone: 'rust' },
];
const wardPad = (b) => ({ x0: b.x - b.w / 2 - 0.2, x1: b.x + b.w / 2 + 0.2, z0: b.z - b.d / 2 - 0.2, z1: b.z + b.d / 2 + 0.2 });
export const RESERVED = [
  BOATHOUSE, STOREHOUSE, PAVILION, { x0: 1.4, x1: 3.0, z0: 2.4, z1: 5.2 }, { x0: 7.0, x1: 8.0, z0: -11.2, z1: 0.6 },
  ...WARD_BLOCKS.map(wardPad),
];

// The outer wall runs along x = OUTER_X, with the gate in it where the road passes.
export const OUTER_X = 7.5;
export const GATE_Z = -3.5;

// Stepped cones of rock hanging under the island: [centre i, centre j, depth, slope].
export const LUMPS = [
  [20, 20, 11, 0.55], [30, 17, 8.5, 0.6], [22, 33, 9, 0.6], [34, 31, 7, 0.7],
  [10, 28, 6.5, 0.7], [12, 9, 6, 0.7], [38, 8, 5, 0.8], [26, 42, 4.5, 0.9], [5, 17, 4, 0.9],
];

export const cx = (i) => (i - N / 2 + 0.5) * CELL;
export const inRect = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
export const quant = (v) => Math.round(v / CELL) * CELL;

// Is (x, z) within `half` of the polyline (axis-aligned segments)?
export function nearLine(line, x, z, half) {
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, az] = line[k];
    const [bx, bz] = line[k + 1];
    if (x >= Math.min(ax, bx) - half && x <= Math.max(ax, bx) + half && z >= Math.min(az, bz) - half && z <= Math.max(az, bz) + half) return true;
  }
  return false;
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// A deterministic 0..1 value per cell.
export function hash(i, j, k = 0) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
