// A plastic laundry basket by the toy chest, full of clothes: slotted sides, a rolled rim and
// hand-holes on the ends, a jumble of clothes heaped a little above the rim, a pair of folded
// jeans and a folded striped T-shirt on top, a jumper sleeve hanging out over the front and a
// rolled sock dropped on the floor. Returns its footprint for the walk-mode colliders.
//
// Everything is built in the basket's frame: base on the floor, long sides along x, front
// (+z) to the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Kit, footprint, bandGeometry } from './clutter-kit.js';
import { fabric, plastic } from './materials.js';
import { smoothNormals } from './shapes.js';
import { makeStripeTexture } from './textures.js';
import { makeBasketSideTexture, makeLaundryTexture } from './art-cloth.js';

const smoothstep = THREE.MathUtils.smoothstep;

const BASKET = { L: 0.5, D: 0.36, H: 0.28, T: 0.006 };
// The clothes inside fill to `fill` at the walls and mound up in the middle.
const PILE = { fill: 0.25, mound: 0.035, w: BASKET.L - 2 * BASKET.T - 0.004, d: BASKET.D - 2 * BASKET.T - 0.004 };

// Height of the clothes' top inside the basket (away from the walls).
function pileTop(x, z) {
  const u = Math.min(1, Math.abs(x) / (PILE.w / 2));
  const v = Math.min(1, Math.abs(z) / (PILE.d / 2));
  let h = PILE.fill + PILE.mound * (1 - u * u) * (1 - v * v);
  for (const [cx, cz, r, a] of [[-0.12, 0.05, 0.08, 0.012], [0.14, -0.06, 0.07, 0.01], [0.05, 0.1, 0.05, -0.006]]) {
    h += a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  }
  return h;
}

// A folded garment: a soft slab w x h x d with rounded folded edges, a little fuller in the
// middle and with a shallow crease where it was folded, centred at (cx, cz), turned by yaw
// and draped over support(x, z), the height of whatever it lies on.
function foldedGeometry(w, h, d, { cx, cz, yaw, support, crease = 0.3 }) {
  const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(h * 0.45, 0.016));
  const pos = g.attributes.position;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const u = (2 * lx) / w;
    const v = (2 * lz) / d;
    let y = ly + h / 2;
    if (ly > 0) y += 0.005 * (1 - u * u) * (1 - v * v) - 0.0025 * Math.exp(-(((v - crease) / 0.08) ** 2)) * (1 - u * u);
    const x = cx + lx * c + lz * s;
    const z = cz - lx * s + lz * c;
    pos.setXYZ(i, x, y + support(x, z), z);
  }
  smoothNormals(g);
  return g;
}

// The height a folded garment (as placed by foldedGeometry) adds at a point: its thickness
// and the fullness of its top, falling away from just inside its rounded edges to `soft`
// beyond them, so whatever lies over it drapes over the edge without cutting into it.
function overFolded(x, z, { cx, cz, yaw, w, d, h }, soft) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const lx = (x - cx) * c - (z - cz) * s;
  const lz = (x - cx) * s + (z - cz) * c;
  const u = Math.min(1, Math.abs((2 * lx) / w));
  const v = Math.min(1, Math.abs((2 * lz) / d));
  const mask = (1 - smoothstep(Math.abs(lx), w / 2 - 0.008, w / 2 + soft)) * (1 - smoothstep(Math.abs(lz), d / 2 - 0.008, d / 2 + soft));
  return mask * (h + 0.005 * (1 - u * u) * (1 - v * v));
}

export function buildLaundryBasket(scene) {
  const { L, D, H, T } = BASKET;
  const g = new THREE.Group();
  g.position.set(1.62, 0, 0.52);
  g.rotation.y = 0.35;
  scene.add(g);
  const kit = new Kit();

  // The basket: slotted sides (cut out by an alpha map), round corner posts, a base and a
  // rolled rim standing a little proud of the sides.
  const white = '#ece9e2';
  const long = plastic(white, { roughness: 0.42, alphaMap: makeBasketSideTexture(L, H), alphaTest: 0.5 });
  const short = plastic(white, { roughness: 0.42, alphaMap: makeBasketSideTexture(D - 2 * T, H, { handle: true }), alphaTest: 0.5 });
  const solid = plastic(white, { roughness: 0.42 });
  for (const sz of [-1, 1]) kit.add(new THREE.BoxGeometry(L, H, T), long, [0, H / 2, sz * (D / 2 - T / 2)]);
  for (const sx of [-1, 1]) kit.add(new THREE.BoxGeometry(T, H, D - 2 * T), short, [sx * (L / 2 - T / 2), H / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add(new RoundedBoxGeometry(0.022, H, 0.022, 2, 0.008), solid, [sx * (L / 2 - 0.009), H / 2, sz * (D / 2 - 0.009)]);
  kit.add(new THREE.BoxGeometry(L - 2 * T, 0.006, D - 2 * T), solid, [0, 0.003, 0]);
  for (const sz of [-1, 1]) kit.add(new RoundedBoxGeometry(L + 0.012, 0.018, 0.016, 2, 0.006), solid, [0, H - 0.005, sz * (D / 2 + 0.001)]);
  for (const sx of [-1, 1]) kit.add(new RoundedBoxGeometry(0.016, 0.018, D + 0.012, 2, 0.006), solid, [sx * (L / 2 + 0.001), H - 0.005, 0]);

  // The clothes inside: one soft mass in a jumble of colours, its top heaped up.
  const pile = new RoundedBoxGeometry(PILE.w, PILE.fill - 0.006, PILE.d, 6, 0.03);
  pile.translate(0, 0.006 + (PILE.fill - 0.006) / 2, 0);
  const pp = pile.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i);
    const lift = smoothstep(y, PILE.fill - 0.05, PILE.fill);
    pp.setY(i, y + lift * (pileTop(pp.getX(i), pp.getZ(i)) - PILE.fill));
  }
  smoothNormals(pile);
  kit.add(pile, fabric('#ffffff', { map: makeLaundryTexture(), repeat: 6, roughness: 1.3, sheenColor: '#d8dce4' }));

  // Folded jeans on the heap, and a folded striped T-shirt half on them.
  const jeans = { cx: -0.06, cz: -0.02, yaw: 0.18, w: 0.3, d: 0.2, h: 0.038 };
  kit.add(foldedGeometry(jeans.w, jeans.h, jeans.d, { ...jeans, support: pileTop }), fabric('#4a6283', { repeat: 5, roughness: 1.2, sheenColor: '#a8b8d0' }));
  const onJeans = (x, z) => pileTop(x, z) + overFolded(x, z, jeans, 0.03);
  const stripes = makeStripeTexture(['#f4f1ea', '#2f5d9c', '#f4f1ea', '#2f5d9c', '#f4f1ea', '#2f5d9c', '#f4f1ea', '#2f5d9c', '#f4f1ea', '#2f5d9c']);
  kit.add(foldedGeometry(0.24, 0.026, 0.19, { cx: 0.07, cz: 0.02, yaw: -0.22, support: onJeans, crease: -0.2 }), fabric('#ffffff', { map: stripes, repeat: 4, roughness: 1.25 }));

  // A jumper sleeve pulled out of the heap and hanging over the front rim, with its ribbed
  // cuff. It runs over the rim on an arc round the rim's outer top edge.
  const sleeveR = 0.011;
  const rim = { z: D / 2 + 0.001, y: H - 0.005 };
  const arc = [];
  for (let k = 0; k <= 5; k++) {
    const a = Math.PI * (0.65 - (k / 5) * 0.75);
    arc.push([-0.152 - k * 0.002, rim.y + Math.sin(a) * 0.026, rim.z + Math.cos(a) * 0.026]);
  }
  const path = [
    [-0.14, pileTop(-0.14, 0.09) - 0.02, 0.09],
    [-0.145, pileTop(-0.145, 0.125) + sleeveR - 0.003, 0.125],
    [-0.15, pileTop(-0.15, 0.152) + sleeveR + 0.004, 0.152],
    ...arc,
    [-0.164, H - 0.08, D / 2 + sleeveR + 0.004],
    [-0.168, H - 0.14, D / 2 + sleeveR + 0.003],
  ].map((p) => new THREE.Vector3(...p));
  const up = new THREE.Vector3(0, 1, 0);
  const out = new THREE.Vector3(0, 0, 1);
  const faceAt = (p) => up.clone().lerp(out, smoothstep(p.z, D / 2 - 0.01, D / 2 + 0.02)).normalize();
  const sleeve = new THREE.CatmullRomCurve3(path);
  kit.add(bandGeometry(sleeve, faceAt, 0.075, 2 * sleeveR, { segments: 60 }), fabric('#d9a040', { repeat: [3, 1], roughness: 1.25, sheenColor: '#f7dca8' }));
  const cuffPts = [0.93, 0.965, 1].map((t) => sleeve.getPoint(t));
  cuffPts.push(cuffPts[2].clone().add(new THREE.Vector3(0.0005, -0.035, -0.0005)));
  kit.add(bandGeometry(new THREE.CatmullRomCurve3(cuffPts), faceAt, 0.066, 2 * sleeveR + 0.002, { segments: 16 }), fabric('#bf8a30', { repeat: [12, 1], roughness: 1.2, sheenColor: '#f7dca8' }));

  // A rolled sock dropped on the floor by the front corner.
  const r = 0.017;
  const sock = [[-0.31, r, 0.2], [-0.27, r, 0.23], [-0.23, r, 0.22]];
  kit.tube(sock, r, fabric('#f4f1ea', { repeat: [2, 6], roughness: 1.3 }), { segments: 16, radial: 12 });
  kit.add(new THREE.SphereGeometry(r, 14, 10), fabric('#f4f1ea', { repeat: 2, roughness: 1.3 }), sock[0]);
  kit.add(new THREE.SphereGeometry(r * 1.02, 14, 10), fabric('#c8463c', { repeat: 2, roughness: 1.3 }), sock[2], [0, 0, 0], [1.1, 1, 1]);
  kit.build(g);
  return footprint(g);
}
