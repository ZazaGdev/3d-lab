// The floating chunk as a grid of 0.5 unit columns: each cell has a top height, a bottom
// height and a kind (grass, sand, water, hill and so on). Building the mesh from a grid
// gives the pixel look for free: stepped edges, layered sides, a ragged hanging rock.
// Where things stand is in layout.js.
import * as THREE from 'three';
import { texture, uv, vec2, vec4 } from 'three/tsl';
import { mapMat, nodeMat, timeU } from './palette.js';
import { TEX_SCALE } from './pixel-kit.js';
import {
  grassTexture, roadTexture, sandTexture, soilTexture, rockTexture, cliffTexture, cragTexture, shoreTexture, waterTexture,
} from './pixels.js';
import {
  CELL, N, WATER_Y, SAND_Y, HILL_Y, PLAT, WATER, CHANNEL, QUAY, ROAD, PATHS, STAIRS, PLAZAS, LUMPS,
  terraceY, cx, inRect, nearLine, seeded, hash,
} from './layout.js';

export { CELL, N, WATER_Y };

// How many cells each row or column is cut from one edge of the square: runs of 3 to 5
// cells that step by one, so the outline is irregular but made of pixel steps.
function edgeCuts(seed, keepClear = []) {
  const r = seeded(seed);
  const a = [];
  let v = 0;
  while (a.length < N) {
    const run = 3 + Math.floor(r() * 3);
    v = Math.min(3, Math.max(0, v + (r() < 0.5 ? -1 : 1)));
    for (let k = 0; k < run && a.length < N; k++) a.push(v);
  }
  for (const [from, to] of keepClear) for (let k = from; k <= to; k++) a[k] = 0;
  return a;
}

// The hill at a point, or null off the hill: plateau, ledged cliff rings, stepped terraces.
function hillCell(x, z, i, j) {
  const dc = Math.max(PLAT.x0 - x, PLAT.z0 - z, z - PLAT.z1);
  const dR = x - PLAT.x1;
  if (dc <= 0 && dR <= 0) return { kind: 'hillTop', top: HILL_Y, face: 'crag' };
  let cliff = Infinity;
  if (dc > 0) {
    // The headland's rock: ledges stepping down in two or three uneven runs.
    const h = hash(i, j, 1);
    const jitter = h < 0.3 ? 0.5 : h > 0.8 ? -0.5 : 0;
    if (dc <= 0.5) cliff = 2 + jitter;
    else if (dc <= 1.0) cliff = 1 + jitter;
    else if (dc <= 1.5) cliff = h < 0.4 ? 0.5 : 0;
    else cliff = 0;
  }
  const slope = dR > 0 ? terraceY(dR) : Infinity;
  const top = Math.min(cliff, slope);
  if (top <= 0 || !isFinite(top)) return null;
  if (cliff <= slope) return { kind: hash(i, j, 2) < 0.4 ? 'ledgeG' : 'ledge', top, face: 'crag' };
  return { kind: 'terrace', top, face: 'cliff' };
}

export function buildGrid() {
  const cutL = edgeCuts(11);
  const cutR = edgeCuts(12);
  const cutB = edgeCuts(13);
  // The river channel pours over the front edge: keep that part of the edge straight.
  const cutF = edgeCuts(14, [[10, 16]]);
  const cells = Array.from({ length: N }, () => Array(N).fill(null));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (i < cutL[j] || i > N - 1 - cutR[j] || j < cutB[i] || j > N - 1 - cutF[i]) continue;
      // Round off the four corners.
      const n = Math.abs(i - (N - 1) / 2);
      const m = Math.abs(j - (N - 1) / 2);
      if (n + m + hash(i, j, 7) * 1.6 > 41.2) continue;
      const x = cx(i);
      const z = cx(j);
      let kind = 'grass';
      let top = 0;
      let face = 'soil';
      const hill = hillCell(x, z, i, j);
      if (hill) {
        ({ kind, top, face } = hill);
        if (kind === 'terrace' && nearLine(ROAD, x, z, 0.5)) kind = 'road';
      } else if (WATER.some((r) => inRect(r, x, z))) {
        kind = 'water';
        top = WATER_Y;
      } else if (nearLine(ROAD, x, z, 0.5)) {
        kind = 'road';
      } else if (PATHS.some((p) => nearLine(p, x, z, 0.3)) || PLAZAS.some((p) => Math.hypot(x - p.x, z - p.z) <= p.r)) {
        kind = 'path';
      }
      const stairs = STAIRS.find((s) => inRect(s, x, z));
      if (stairs) {
        kind = 'stairs';
        top = stairs.top;
        face = 'cliff';
      }
      if (inRect(QUAY, x, z)) {
        kind = 'quay';
        top = SAND_Y;
        face = 'shore';
      }
      // Hanging rock: a slab of 1.5 to 2 units, and stepped lumps under it.
      let depth = 0;
      for (const [li, lj, h, s] of LUMPS) depth = Math.max(depth, h - s * Math.hypot(i - li, j - lj));
      depth = Math.max(0, Math.floor(depth / CELL) * CELL + (hash(i, j, 3) < 0.25 ? -CELL : 0));
      const bottom = -1.3 - 0.25 * Math.floor(hash(i, j, 4) * 3) - depth;
      cells[i][j] = { i, j, x, z, kind, top, face, bottom };
    }
  }
  const at = (i, j) => (i >= 0 && j >= 0 && i < N && j < N ? cells[i][j] : null);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // Water never reaches the island's edge except in the channel that pours over it.
  for (const row of cells) {
    for (const c of row) {
      if (!c || c.kind !== 'water') continue;
      if (DIRS.some(([di, dj]) => !at(c.i + di, c.j + dj)) && !inRect(CHANNEL, c.x, c.z)) {
        c.kind = 'sand';
        c.top = SAND_Y;
        c.face = 'shore';
      }
    }
  }
  // Grass beside water is pale sand, a step lower.
  for (const row of cells) {
    for (const c of row) {
      if (c && c.kind === 'grass' && DIRS.some(([di, dj]) => at(c.i + di, c.j + dj)?.kind === 'water')) {
        c.kind = 'sand';
        c.top = SAND_Y;
        c.face = 'shore';
      }
    }
  }
  return { cells, at };
}

// A quad into an accumulator, wound so its front faces along `n`.
function pushQuad(acc, a, b, c, d, n, uvs) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cross = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  let order = [0, 1, 2, 0, 2, 3];
  if (cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] < 0) order = [0, 3, 2, 0, 2, 1];
  const p = [a, b, c, d];
  for (const k of order) {
    acc.pos.push(...p[k]);
    acc.nor.push(...n);
    acc.uv.push(...uvs[k]);
  }
}

const TOP_MATERIAL = {
  grass: 'grass', hillTop: 'grass', ledgeG: 'grass', terrace: 'grass', ledge: 'crag', road: 'road', path: 'road',
  sand: 'shore', quay: 'sand', water: 'water', stairs: 'cliff',
};

export function buildTerrain() {
  const { cells, at } = buildGrid();
  const acc = {};
  const get = (key) => (acc[key] ??= { pos: [], nor: [], uv: [] });
  const falls = [];

  // One side face of a cell between heights y0 and y1, on the plane of the cell's edge.
  const side = (c, di, dj, y0, y1, key) => {
    if (y1 - y0 < 1e-4) return;
    const x0 = c.x - CELL / 2;
    const x1 = c.x + CELL / 2;
    const z0 = c.z - CELL / 2;
    const z1 = c.z + CELL / 2;
    let a;
    let b;
    let u0;
    let u1;
    if (di !== 0) {
      const x = di > 0 ? x1 : x0;
      a = [x, y0, z0];
      b = [x, y0, z1];
      u0 = z0;
      u1 = z1;
    } else {
      const z = dj > 0 ? z1 : z0;
      a = [x0, y0, z];
      b = [x1, y0, z];
      u0 = x0;
      u1 = x1;
    }
    const c2 = [b[0], y1, b[2]];
    const d2 = [a[0], y1, a[2]];
    pushQuad(get(key), a, b, c2, d2, [di, 0, dj], [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
  };

  for (const row of cells) {
    for (const c of row) {
      if (!c) continue;
      const x0 = c.x - CELL / 2;
      const x1 = c.x + CELL / 2;
      const z0 = c.z - CELL / 2;
      const z1 = c.z + CELL / 2;
      pushQuad(get(TOP_MATERIAL[c.kind]), [x0, c.top, z0], [x1, c.top, z0], [x1, c.top, z1], [x0, c.top, z1], [0, 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = at(c.i + di, c.j + dj);
        if (!n) {
          // The island's outer edge: a grass lip, ochre soil (grey stone on the tall hill),
          // then brown rock.
          const lipY = c.top - 0.25;
          side(c, di, dj, Math.max(c.bottom, lipY), c.top, 'grass');
          side(c, di, dj, Math.max(c.bottom, -1.0), Math.min(c.top, lipY), c.top > 1.2 ? 'crag' : 'soil');
          side(c, di, dj, c.bottom, Math.min(c.top, -1.0), 'rock');
          if (c.kind === 'water') falls.push({ x: c.x + (di * CELL) / 2, z: c.z + (dj * CELL) / 2, di, dj });
        } else {
          if (c.top > n.top) side(c, di, dj, Math.max(c.bottom, n.top), c.top, c.face);
          if (c.bottom < n.bottom) side(c, di, dj, c.bottom, Math.min(c.top, n.bottom), 'rock');
        }
      }
    }
  }

  const water = nodeMat(
    'water',
    (() => {
      // The ripple texture (32 px, a texel about one render pixel) twice, scrolling slowly
      // apart: the second layer only adds its bright crests to the first.
      const t = waterTexture();
      const tile = 2 * TEX_SCALE;
      const a = texture(t, uv().div(tile).add(vec2(timeU.mul(0.012), timeU.mul(0.006))));
      const b = texture(t, uv().div(tile).add(vec2(timeU.mul(-0.008), timeU.mul(0.01))).add(vec2(0.37, 0.61)));
      return vec4(b.r.greaterThan(0.6).select(b.rgb, a.rgb), 1);
    })(),
  );
  const materials = {
    grass: mapMat(grassTexture(), 'grass'),
    road: mapMat(roadTexture(), 'road'),
    sand: mapMat(sandTexture(), 'sand'),
    soil: mapMat(soilTexture(), 'soil'),
    rock: mapMat(rockTexture(), 'rock'),
    cliff: mapMat(cliffTexture(), 'cliff'),
    crag: mapMat(cragTexture(), 'crag'),
    shore: mapMat(shoreTexture(), 'shore'),
    water,
  };

  // The pale headland rock keeps a little glow of its own colour, so its shaded faces stay
  // light grey instead of going dull.
  materials.crag.emissive = new THREE.Color('#ffffff');
  materials.crag.emissiveMap = materials.crag.map;
  materials.crag.emissiveIntensity = 0.25;

  const group = new THREE.Group();
  for (const [key, a] of Object.entries(acc)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
    const mesh = new THREE.Mesh(g, materials[key]);
    mesh.name = `terrain-${key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // The height of the ground at a point (the top of its cell), or null off the island.
  const cellAt = (x, z) => at(Math.floor(x / CELL + N / 2), Math.floor(z / CELL + N / 2));
  return {
    group,
    falls,
    cells,
    cellAt,
    heightAt: (x, z) => cellAt(x, z)?.top ?? null,
    kindAt: (x, z) => cellAt(x, z)?.kind ?? null,
  };
}
