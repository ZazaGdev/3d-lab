// The tall tower group's pieces, after the show's seaward end of the keep: tall square brick
// towers with a flat crenellated top on a projecting pale rim, pale corner quoins and trim
// bands, rows of tall narrow windows with pale surrounds, small corner turrets on the biggest;
// tall round towers of the same make; and one slim round tower with a small gold dome. Flat
// tops everywhere (no cones but the spires of the hall and the finial). Everything goes into
// a Batch (merged by material).
import { PAL, mat } from './palette.js';
import {
  HILL_TOP, STONE, HALF_DOME, litMat, slitMat, merlonMat, rectCrenels, rnd,
} from './towers.js';

const TAU = Math.PI * 2;
const BASE = HILL_TOP - 0.05;

// The four faces of a square: the outward direction and the turn that makes a box face it.
const FACES = [
  { nx: 0, nz: 1, ry: 0 },
  { nx: 1, nz: 0, ry: Math.PI / 2 },
  { nx: 0, nz: -1, ry: Math.PI },
  { nx: -1, nz: 0, ry: -Math.PI / 2 },
];

// A tall narrow window with a pale surround: a dark opening over a slightly wider pale frame.
// (x, z) is the face's point at height y; `ry` faces outward.
export function window2(b, x, y, z, ry, lit = false, w = 0.15, h = 0.52) {
  b.box(STONE.peach, x, y, z, w + 0.12, h + 0.12, 0.04, ry);
  b.box(lit ? litMat : slitMat, x, y, z, w, h, 0.06, ry);
}

// A tall square tower. o: x, z, s (side), h (to the rim), tones [lower, upper], seed,
// turrets (small corner turrets on the rim), base.
export function tallSquare(b, o) {
  const { x, z, s, h, tones = ['rust', 'orange'], seed = 1, turrets = false, base = BASE } = o;
  const top = base + h;
  const lowH = h * 0.46;
  b.stand(STONE[tones[0]], x, base, z, s, lowH, s);
  // The upper shaft ends inside the lower rim (not at the deck's top), so no two faces share a plane.
  b.stand(STONE[tones[1]], x, base + lowH, z, s, h - lowH - 0.3, s);
  // Pale trim bands, and the corner quoins running up the edges.
  b.stand(STONE.peach, x, base + lowH - 0.08, z, s + 0.12, 0.16, s + 0.12);
  b.stand(STONE.peach, x, base + h * 0.76, z, s + 0.1, 0.12, s + 0.1);
  const half = s / 2;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.stand(STONE.peach, x + sx * half, base, z + sz * half, 0.15, h - 0.3, 0.15);
  // Rows of tall narrow windows on every face, the lit ones mostly high up.
  const per = s >= 1.7 ? 3 : s >= 1.15 ? 2 : 1;
  const step = s / (per + 0.5);
  const rows = Math.max(1, Math.floor((h - 2.6) / 1.15) + 1);
  for (let row = 0; row < rows; row++) {
    const y = base + 1.15 + row * ((h - 2.7) / Math.max(1, rows - 1) || 0);
    for (const [fi, f] of FACES.entries()) {
      for (let k = 0; k < per; k++) {
        const u = (k - (per - 1) / 2) * step;
        const lit = row >= rows - 2 && rnd(seed + fi, row * 3 + k) < 0.35;
        window2(b, x + f.nx * (half + 0.01) + f.nz * u, y, z + f.nz * (half + 0.01) + f.nx * u, f.ry, lit);
      }
    }
  }
  // The projecting rim and its merlons.
  b.stand(STONE.peach, x, top - 0.36, z, s + 0.1, 0.12, s + 0.1);
  b.stand(STONE.peach, x, top - 0.26, z, s + 0.3, 0.26, s + 0.3);
  const e = half + 0.15;
  rectCrenels(b, x - e, z - e, x + e, z + e, top, 0.07);
  if (turrets) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tx = x + sx * (half - 0.05);
      const tz = z + sz * (half - 0.05);
      b.stand(STONE[tones[1]], tx, top, tz, 0.36, 0.78, 0.36);
      b.stand(STONE.peach, tx, top + 0.78, tz, 0.5, 0.12, 0.5);
      for (const [mx, mz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.stand(merlonMat, tx + mx * 0.19, top + 0.9, tz + mz * 0.19, 0.12, 0.12, 0.12);
      b.box(slitMat, tx + sx * 0.0, top + 0.45, tz + sz * 0.185, 0.07, 0.3, 0.04, sz > 0 ? 0 : Math.PI);
    }
  }
}

// A tall round tower: two-tone shaft with trim bands, rows of windows with pale surrounds
// facing the bay side, a corbelled rim with merlons. o: x, z, r, h, tones, face (the angle its
// windows look at, 0 faces +z), seed, crown ('crenel' | 'dome'), base.
export function roundTall(b, o) {
  const { x, z, r, h, tones = ['rust', 'orange'], face = 0, seed = 1, crown = 'crenel', base = BASE } = o;
  const top = base + h;
  const seg = r > 0.4 ? 16 : 10;
  const lowH = h * 0.46;
  b.cylinder(STONE[tones[0]], x, base, z, r, lowH, r, seg);
  b.cylinder(STONE.peach, x, base + lowH - 0.07, z, r + 0.045, 0.14, r + 0.045, seg);
  b.cylinder(STONE[tones[1]], x, base + lowH + 0.07, z, r, h - lowH - 0.43, r, seg);
  b.cylinder(STONE.peach, x, base + h * 0.76, z, r + 0.04, 0.1, r + 0.04, seg);
  // Rows of windows on the outward side.
  const rows = Math.max(1, Math.floor((h - 2.4) / 1.15) + 1);
  for (let row = 0; row < rows; row++) {
    const y = base + 1.1 + row * ((h - 2.5) / Math.max(1, rows - 1) || 0);
    for (let k = 0; k < 2; k++) {
      const a = face + (k ? 0.22 : -0.22) / r + (rnd(seed, row * 2 + k) - 0.5) * 0.1;
      const lit = row >= rows - 2 && rnd(seed + 7, row * 2 + k) < 0.3;
      window2(b, x + Math.sin(a) * (r + 0.005), y, z + Math.cos(a) * (r + 0.005), a, lit, 0.13, 0.46);
    }
  }
  // The corbelled rim.
  b.cylinder(STONE[tones[1]], x, top - 0.36, z, r, 0.14, r + 0.08, seg);
  b.cylinder(STONE.peach, x, top - 0.22, z, r + 0.1, 0.22, r + 0.1, seg);
  if (crown === 'crenel') {
    const n = Math.max(8, Math.round((TAU * (r + 0.08)) / 0.3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const R = r + 0.065;
      b.box(merlonMat, x + Math.sin(a) * R, top + 0.09, z + Math.cos(a) * R, 0.14, 0.18, 0.1, a);
    }
    return;
  }
  // A small domed cap: a pale drum, a gold dome and a thin finial.
  const dr = r * 0.82;
  b.cylinder(STONE.peach, x, top, z, dr, 0.3, dr, seg);
  b.cylinder(STONE.peach, x, top + 0.3, z, dr + 0.04, 0.07, dr + 0.04, seg);
  b.blob(HALF_DOME, mat(PAL.flowerYellow), x, top + 0.37, z, dr + 0.03, dr * 1.05, dr + 0.03);
  b.cylinder(mat(PAL.flowerYellow), x, top + 0.37 + dr * 1.05 - 0.02, z, 0.025, 0.3, 0.01, 6);
}
