// The island: the terrain grid (terrain.js) with the grounds (grounds.js), the harbour
// (harbour.js), the outer wall and its small gate, the long waterfall that pours off the front
// edge into the clouds, and the hanging roots and vines (roots.js). Static pieces are merged by
// material; the boats, the roots and the island itself move by transforms only.
import * as THREE from 'three';
import { texture, uv, vec2, vec3, vec4, mix, smoothstep } from 'three/tsl';
import { PAL, flat, flatNode, timeU } from './palette.js';
import { fallStreakTexture, fallFadeTexture } from './pixels.js';
import { Batch } from './batch.js';
import { buildTerrain, WATER_Y } from './terrain.js';
import { OUTER_X, GATE_Z } from './layout.js';
import { buildGrounds, groundAt, LEAF } from './grounds.js';
import { buildHarbour, updateBoats } from './harbour.js';
import { buildRoots, updateRoots } from './roots.js';
import { drumTower, wall } from './towers.js';

const FALL_LEN = 12;
const FALL_ROWS = 8;

// The outer wall along x = OUTER_X with a small gate (two drum towers and a lintel) where
// the road passes, and a tower at each end.
function outerWall(terrain, parent) {
  const b = new Batch();
  const base = -0.05;
  const x = OUTER_X;
  const tones = ['rust', 'orange'];
  const gap = 1.25;
  wall(b, { x0: x, z0: -10.6, x1: x, z1: GATE_Z - gap, h: 1.1, t: 0.3, tone: 'rust', base, seed: 81 });
  wall(b, { x0: x, z0: GATE_Z + gap, x1: x, z1: 0.2, h: 1.1, t: 0.3, tone: 'rust', base, seed: 82 });
  wall(b, { x0: x, z0: GATE_Z - gap, x1: x, z1: GATE_Z + gap, h: 0.55, t: 0.34, tone: 'orange', base: 1.15, seed: 83 });
  const towers = [[-10.7, 1.9], [GATE_Z - gap, 2.1], [GATE_Z + gap, 2.1], [0.2, 1.7]];
  towers.forEach(([z, h], i) => {
    if (groundAt(terrain, x, z, true) !== null) drumTower(b, { x, z, r: 0.42, h, tones, base, seed: 85 + i });
  });
  b.build(parent);
}

// A sheet of falling water in front of each exposed run of water cells: narrow where it
// leaves the island, widening and paling as it falls, with a puff of spray at the bottom.
function waterfalls(terrain, parent) {
  const runs = new Map();
  for (const f of terrain.falls) {
    const key = `${f.di},${f.dj},${f.di !== 0 ? f.x : f.z}`;
    const a = f.di !== 0 ? f.z : f.x;
    const run = runs.get(key) ?? { di: f.di, dj: f.dj, at: f.di !== 0 ? f.x : f.z, lo: a, hi: a };
    run.lo = Math.min(run.lo, a);
    run.hi = Math.max(run.hi, a);
    runs.set(key, run);
  }
  const streaks = texture(fallStreakTexture(), vec2(uv().x.mul(2), uv().y.mul(FALL_LEN / 3).add(timeU.mul(0.8))));
  const fade = texture(fallFadeTexture(), uv());
  const pale = smoothstep(0.75, 0.0, uv().y).mul(0.7);
  const material = flatNode('fall-long', vec4(mix(streaks.rgb, vec3(1, 1, 1), pale), fade.a), 0.5);
  material.side = THREE.DoubleSide;
  const spray = new Batch();
  for (const run of runs.values()) {
    const w0 = run.hi - run.lo + 0.5;
    const centre = (run.hi + run.lo) / 2;
    const pos = [];
    const nor = [];
    const uvs = [];
    const idx = [];
    for (let r = 0; r <= FALL_ROWS; r++) {
      const f = r / FALL_ROWS;
      const y = WATER_Y - FALL_LEN * f;
      const half = (w0 / 2) * (1 + 1.1 * Math.pow(f, 1.3));
      for (const s of [-1, 1]) {
        const a = centre + s * half;
        const p = run.at + (run.di !== 0 ? run.di : run.dj) * 0.08;
        pos.push(...(run.di !== 0 ? [p, y, a] : [a, y, p]));
        nor.push(run.di, 0, run.dj);
        uvs.push(s < 0 ? 0 : 1, 1 - f);
      }
      if (r > 0) {
        const k = r * 2;
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = 'waterfall';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    parent.add(mesh);
    // Spray: a ring of little white puffs where the water meets the clouds.
    const yb = WATER_Y - FALL_LEN;
    const bx = run.di !== 0 ? run.at + run.di * 0.5 : centre;
    const bz = run.di !== 0 ? centre : run.at + run.dj * 0.5;
    for (let k = 0; k < 7; k++) {
      const s = k - 3;
      const ox = run.di !== 0 ? 0 : s * w0 * 0.42;
      const oz = run.di !== 0 ? s * w0 * 0.42 : 0;
      const r = 0.55 + 0.25 * ((k * 7) % 3);
      spray.blob(LEAF, flat(k % 2 ? PAL.cloud : PAL.cloudShade), bx + ox, yb + 0.2 + (k % 2) * 0.35, bz + oz, r, r * 0.6, r);
    }
  }
  spray.build(parent, { cast: false, receive: false });
}

export function buildIsland(scene) {
  const terrain = buildTerrain();
  const group = new THREE.Group();
  group.add(terrain.group);
  const { skipped } = buildGrounds(terrain, group);
  const { boats } = buildHarbour(terrain, group);
  outerWall(terrain, group);
  waterfalls(terrain, group);
  const roots = buildRoots(terrain, group);
  scene.add(group);
  return { group, terrain, boats, roots, skipped };
}

// The island itself holds still: its old few-centimetre bob was about one render
// pixel, so every edge, texel and shadow crawled while the camera was still.
export function updateIsland(island, t) {
  updateBoats(island.boats, t);
  updateRoots(island.roots, t);
}
