// The long hall beside the tall tower group, after the show's: a brick hall on a pale plinth
// with buttresses and tall arched windows, and a steep pitched roof crowded with rows of thin
// pale spires along both eaves, the middle of each slope and the ridge, so the roof reads as
// a comb. Everything goes into a Batch (merged by material).
import * as THREE from 'three';
import { STONE, litMat, slitMat, pitchedRoof, rnd, HILL_TOP } from './towers.js';

const BASE = HILL_TOP - 0.05;
const DISC = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

// A flat round disc facing outward (the round top of an arch), `diam` wide.
function disc(b, material, x, y, z, ry, diam, depth) {
  _q.setFromEuler(_e.set(Math.PI / 2, ry, 0, 'YXZ'));
  b.add(DISC, material, _m.compose(_p.set(x, y, z), _q, _s.set(diam, depth, diam)));
}

// A tall arched window: a dark opening with a round top inside a pale frame. (x, z) is the
// face's point at the sill height y0; `ry` faces outward; the tangent runs along (tx, tz).
function archWindow(b, x, y0, z, ry, w, h, lit) {
  const fw = w + 0.12;
  const rest = h - w / 2;
  b.box(STONE.peach, x, y0 + rest / 2, z, fw, rest, 0.04, ry);
  disc(b, STONE.peach, x, y0 + rest, z, ry, fw, 0.04);
  const m = lit ? litMat : slitMat;
  b.box(m, x, y0 + rest / 2, z, w, rest, 0.06, ry);
  disc(b, m, x, y0 + rest, z, ry, w, 0.06);
}

// A thin pinnacle: a small square post under a pointed four-sided tip, pale sandstone.
function spire(b, x, y, z, h) {
  b.stand(STONE.peach, x, y, z, 0.1, h * 0.32, 0.1);
  b.cylinder(STONE.peach, x, y + h * 0.32, z, 0.07, h * 0.68, 0.0, 4, Math.PI / 4);
}

// The hall. o: x, z (centre), w (long, along x), d, h (to the eaves), rise (the roof's).
export function spiredHall(b, o) {
  const { x, z, w, d, h, rise = 1.4, base = BASE } = o;
  b.stand(STONE.peach, x, base, z, w + 0.14, 0.22, d + 0.14);
  b.stand(STONE.orange, x, base + 0.2, z, w, h - 0.26, d);
  b.stand(STONE.peach, x, base + h - 0.14, z, w + 0.16, 0.14, d + 0.16);
  const bays = Math.round(w / 0.62);
  const bay = w / bays;
  for (let i = 0; i <= bays; i++) {
    const bx = x - w / 2 + i * bay;
    for (const sd of [1, -1]) b.stand(STONE.peach, bx, base + 0.2, z + sd * (d / 2 + 0.03), 0.16, h - 0.35, 0.14);
  }
  for (let i = 0; i < bays; i++) {
    const wx = x - w / 2 + (i + 0.5) * bay;
    for (const sd of [1, -1]) {
      const lit = sd > 0 && rnd(41, i) < 0.5;
      archWindow(b, wx, base + 0.5, z + sd * (d / 2 + 0.005), sd > 0 ? 0 : Math.PI, 0.24, 1.3, lit);
    }
  }
  // Tall windows in the two ends.
  archWindow(b, x + w / 2 + 0.005, base + 0.5, z, Math.PI / 2, 0.3, 1.3, true);
  archWindow(b, x - w / 2 - 0.005, base + 0.5, z, -Math.PI / 2, 0.3, 1.3, false);
  // The steep roof, then its comb of spires.
  const roofY = base + h;
  pitchedRoof(b, { x, z, w: w + 0.12, d: d + 0.06, y: roofY, rise });
  const half = d / 2 + 0.1;
  const n = Math.round(w / 0.3);
  for (let i = 0; i <= n; i++) {
    const sx = x - w / 2 + (i / n) * w;
    const odd = i % 2;
    spire(b, sx, roofY + rise - 0.1, z, 1.15 - 0.1 * odd);
    for (const sd of [1, -1]) {
      spire(b, sx, roofY + 0.06, z + sd * (half - 0.07), 0.78 - 0.08 * odd);
      if (i % 2 === 0 || i === n) spire(b, sx + (i === n ? 0 : 0.15), roofY + rise * 0.5 - 0.06, z + sd * half * 0.47, 0.92);
    }
  }
  // Pinnacles on the two gable peaks.
  for (const sd of [1, -1]) spire(b, x + sd * (w / 2 + 0.02), roofY + rise - 0.1, z, 1.3);
}
