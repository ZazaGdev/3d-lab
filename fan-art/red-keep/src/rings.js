// The castle's rings of curtain walls stepping down the headland: four levels (the upper ward
// at y 3, then 2, 1 and the ground), each walled and crenellated, with many small round turrets
// at the corners and along the walls, gate passages between the levels where the road climbs,
// the gatehouse of the upper ward (two drum towers and a dark arch) and the small square
// buildings inside the lower rings. The outer ring (x 7.5) is built in island.js. Everything
// goes into a Batch (merged by material).
import { STONE, drumTower, squareTower, block, wall, pitchedRoof, archway, rectCrenels, HILL_TOP } from './towers.js';
import { WARD_BLOCKS } from './layout.js';

// The ground each ring stands on, less a sliver so the walls bite into it.
const G = [HILL_TOP - 0.05, 1.95, 0.95, -0.05];
const TONES = [['rust', 'orange'], ['orange', 'peach'], ['rust', 'peach']];

// A drum turret on ring `g`: x, z, radius, height.
function turret(b, g, x, z, r, h, seed) {
  drumTower(b, { x, z, r, h, base: G[g], tones: TONES[seed % 3], seed });
}

// A lintel over a gate passage in a wall along z (a pale-capped block between the towers).
function lintel(b, g, x, z, h0) {
  b.stand(STONE.orange, x, G[g] + h0, z, 0.52, 0.5, 1.2);
  b.stand(STONE.peach, x, G[g] + h0 + 0.5, z, 0.62, 0.1, 1.3);
  rectCrenels(b, x - 0.3, z - 0.62, x + 0.3, z + 0.62, G[g] + h0 + 0.6, 0.05);
}

// Ring 1: the upper ward's walls, with the front wall in front of the tall group, and the
// gatehouse in the landward wall.
function upperRing(b) {
  wall(b, { x0: -9.8, z0: -2.25, x1: -6.4, z1: -2.25, h: 1.6, tone: 'rust', base: G[0], seed: 11 });
  wall(b, { x0: -6.4, z0: -2.25, x1: -1.9, z1: -2.25, h: 1.25, base: G[0], seed: 12 });
  wall(b, { x0: -1.85, z0: -9.7, x1: -1.85, z1: -5.0, h: 1.7, base: G[0], seed: 13 });
  wall(b, { x0: -1.85, z0: -3.0, x1: -1.85, z1: -2.25, h: 1.7, base: G[0], seed: 14 });
  wall(b, { x0: -10.0, z0: -9.7, x1: -1.85, z1: -9.7, h: 1.7, tone: 'rust', base: G[0], seed: 15 });
  wall(b, { x0: -10.0, z0: -9.7, x1: -10.0, z1: -6.4, h: 1.9, tone: 'rust', base: G[0], seed: 16 });
  [[-8.9, 2.2, 0.34], [-7.0, 2.6, 0.4], [-5.0, 2.1, 0.34], [-3.4, 2.3, 0.36], [-1.9, 2.8, 0.44]].forEach(([x, h, r], i) => turret(b, 0, x, -2.25, r, h, 21 + i));
  [[-10.0, 3.1, 0.5], [-5.8, 2.5, 0.42], [-3.7, 2.2, 0.4], [-1.9, 2.8, 0.46]].forEach(([x, h, r], i) => turret(b, 0, x, -9.7, r, h, 31 + i));
  turret(b, 0, -10.0, -7.5, 0.4, 2.6, 36);
  squareTower(b, { x: -8.2, z: -9.7, s: 0.8, h: 2.4, base: G[0], tones: ['rust', 'orange'], seed: 37 });
  squareTower(b, { x: -1.85, z: -7.2, s: 0.8, h: 2.4, base: G[0], tones: ['orange', 'peach'], seed: 38 });
  // The gatehouse: a stone block between two drum towers, a dark arch facing the road.
  block(b, { x: -2.05, z: -4.0, w: 0.8, d: 1.2, h: 1.7, tone: 'orange', slits: false, base: G[0] });
  turret(b, 0, -1.9, -4.6, 0.42, 2.7, 41);
  turret(b, 0, -1.9, -3.4, 0.42, 2.7, 42);
  archway(b, -1.57, HILL_TOP, -4.0, 0.6, 1.0, Math.PI / 2);
}

// Ring 2 (y 2) and ring 3 (y 1): each ends in a wall across the terrace with a gate where the
// road's stairs go through, and walls along the back and the front stepping down with it.
function lowerRings(b) {
  // Ring 2, at x 0.4.
  wall(b, { x0: -1.85, z0: -9.7, x1: 0.4, z1: -9.7, h: 1.5, tone: 'rust', base: G[1], seed: 51 });
  wall(b, { x0: -1.85, z0: -2.25, x1: 0.4, z1: -2.25, h: 1.3, base: G[1], seed: 52 });
  wall(b, { x0: 0.4, z0: -9.7, x1: 0.4, z1: -5.2, h: 1.3, base: G[1], tone: 'rust', seed: 53 });
  wall(b, { x0: 0.4, z0: -2.8, x1: 0.4, z1: -2.25, h: 1.3, base: G[1], seed: 54 });
  turret(b, 1, 0.4, -9.7, 0.4, 2.1, 55);
  turret(b, 1, 0.4, -7.3, 0.33, 1.8, 56);
  turret(b, 1, 0.4, -4.85, 0.35, 2.0, 57);
  turret(b, 1, 0.4, -3.15, 0.35, 2.0, 58);
  turret(b, 1, 0.4, -2.25, 0.38, 2.1, 59);
  lintel(b, 1, 0.4, -4.0, 1.1);
  // Ring 3, at x 2.4.
  wall(b, { x0: 0.4, z0: -9.7, x1: 2.4, z1: -9.7, h: 1.4, base: G[2], seed: 61 });
  wall(b, { x0: 0.4, z0: -2.25, x1: 2.4, z1: -2.25, h: 1.2, tone: 'rust', base: G[2], seed: 62 });
  wall(b, { x0: 2.4, z0: -9.7, x1: 2.4, z1: -7.75, h: 1.2, base: G[2], tone: 'rust', seed: 63 });
  wall(b, { x0: 2.4, z0: -5.25, x1: 2.4, z1: -2.25, h: 1.2, base: G[2], seed: 64 });
  turret(b, 2, 2.4, -9.7, 0.4, 2.0, 65);
  turret(b, 2, 2.4, -7.4, 0.35, 1.8, 66);
  turret(b, 2, 2.4, -5.6, 0.35, 1.8, 67);
  turret(b, 2, 2.4, -3.8, 0.32, 1.7, 68);
  turret(b, 2, 2.4, -2.25, 0.4, 2.1, 69);
  lintel(b, 2, 2.4, -6.5, 1.0);
  // The ground ward: its back and front walls run on to the outer ring (x 7.5).
  wall(b, { x0: 2.4, z0: -9.7, x1: 7.5, z1: -9.7, h: 1.5, tone: 'rust', base: G[3], seed: 71 });
  wall(b, { x0: 2.4, z0: -2.25, x1: 7.2, z1: -2.25, h: 1.1, base: G[3], seed: 72 });
  turret(b, 3, 4.2, -9.7, 0.4, 2.2, 73);
  turret(b, 3, 6.0, -9.7, 0.36, 2.0, 74);
  turret(b, 3, 4.9, -2.25, 0.36, 1.9, 75);
  turret(b, 3, 3.3, -2.25, 0.32, 1.7, 76);
}

// The small square buildings in the lower rings (layout.js lists them): flat tops with merlons
// or a low pitched roof.
function houses(b) {
  WARD_BLOCKS.forEach((w, i) => {
    const base = w.base - 0.05;
    block(b, { x: w.x, z: w.z, w: w.w, d: w.d, h: w.h, tone: w.tone, base, crenel: !w.roof, seed: 81 + i, slits: w.w >= 0.9 });
    if (w.roof) pitchedRoof(b, { x: w.x, z: w.z, w: w.w + 0.1, d: w.d + 0.1, y: base + w.h, rise: 0.5, alongZ: w.roof === 'z' });
  });
  // Two in the upper ward, behind the hall (the ward's lawn is its front).
  block(b, { x: -4.3, z: -8.8, w: 1.8, d: 1.0, h: 1.3, tone: 'orange', base: G[0], crenel: false, seed: 95 });
  pitchedRoof(b, { x: -4.3, z: -8.8, w: 1.9, d: 1.1, y: G[0] + 1.3, rise: 0.55 });
  block(b, { x: -8.4, z: -8.3, w: 1.0, d: 1.1, h: 1.5, tone: 'rust', base: G[0], seed: 96 });
}

export function walls(b) {
  upperRing(b);
  lowerRings(b);
  houses(b);
}
