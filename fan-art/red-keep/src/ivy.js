// Green ivy climbing the foot of the towers and walls: small faceted leaf clusters in a ragged
// column on a wall face. Goes into a Batch (merged by material).
import { PAL, mat } from './palette.js';
import { LEAF_LOW } from './grounds.js';
import { rnd } from './towers.js';

// A climbing patch of ivy on a wall face at (x, z): a column of flattened leaf blobs, wide at
// the foot and thinner as it climbs. `a` is the face's outward angle (0 faces +z).
export function ivy(b, x, y0, z, a, size = 1, rise = 1.5) {
  const mats = [mat(PAL.grassDeep), mat(PAL.grassDark), mat(PAL.grass), mat(PAL.grassLight), mat(PAL.grassHi)];
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  // Many small, faceted leaf clusters in a ragged column that is wide at the foot and thins
  // as it climbs, so it reads as leaves clinging to the stone, not a few green blobs. The
  // lighter tones sit toward the top of each patch.
  const n = Math.max(8, Math.round(rise / 0.075));
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const side = (rnd(x * 3.1 + z, k) - 0.5) * 0.62 * size * (1 - f * 0.6);
    const s = size * (0.13 - 0.06 * f) * (0.7 + rnd(z * 1.7 + x, k + 9) * 0.6);
    const tone = Math.min(4, Math.floor(rnd(x + k, z * 2.3) * 3 + f * 2));
    b.blob(LEAF_LOW, mats[tone], x + cs * side + sn * 0.02, y0 + f * rise + (rnd(x, k) - 0.5) * 0.1, z - sn * side + cs * 0.02, s * 1.25, s * 0.9, s * 0.35, a);
  }
}
