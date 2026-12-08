// On and beside the bed: a second pillow leaning on the headboard, a plush rabbit and an open
// comic on the quilt, and on the bedside table a lamp with a fabric shade (lit low) and a
// glass of water.
import * as THREE from 'three';
import { Kit } from './clutter-kit.js';
import { fabric, paper, plastic, metal } from './materials.js';
import { pillowGeometry } from './shapes.js';
import { quiltTopAt } from './furniture.js';
import { makeComicTexture } from './art-paper.js';

// The bed's frame (see makeBed in furniture.js) and the bedside table's top.
const BED = new THREE.Vector3(1.64, 0, -1.46);
const TABLE_TOP = 0.525;

function place(mesh, parent, { cast = true, receive = true } = {}) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

// A smaller pillow propped against the headboard: its lower edge rests on the first pillow,
// its back against the board, its dented side turned to the room.
function secondPillow(scene) {
  const geo = pillowGeometry(0.5, 0.12, 0.32, 9);
  const m = place(new THREE.Mesh(geo, fabric('#f4e7c6', { repeat: 6, sheenColor: '#efe2c8' })), scene);
  m.position.set(BED.x + 0.08, 0.69, BED.z - 0.845);
  m.rotation.set(0.6, 0.06, -0.04, 'YXZ');
}

// Our own plush rabbit, sitting: a pear-shaped body, a round head with a muzzle, long ears
// (one flopped over), stubby arms, big feet, a tail and a ribbon round the neck. Built facing
// +z with its base at y = 0.
function rabbit() {
  const g = new THREE.Group();
  const kit = new Kit();
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const plush = fabric('#d8c3a2', { repeat: 4, roughness: 1.45, sheenColor: '#f3e6cf' });
  const cream = fabric('#f4ecdd', { repeat: 4, roughness: 1.45, sheenColor: '#ffffff' });
  const pink = fabric('#e7a3a3', { repeat: 3, roughness: 1.4, sheenColor: '#f7d4d4' });
  const bead = plastic('#1d1a1a', { roughness: 0.2 });
  const ribbon = fabric('#3a78c2', { repeat: 2, roughness: 0.9, sheenColor: '#a9c8f0' });
  // Body and belly.
  kit.add(ball, plush, [0, 0.07, 0], [0, 0, 0], [0.068, 0.078, 0.06]);
  kit.add(ball, cream, [0, 0.066, 0.022], [0, 0, 0], [0.05, 0.058, 0.045]);
  // Head, cheeks and muzzle.
  kit.add(ball, plush, [0, 0.172, 0.008], [0, 0, 0], [0.056, 0.05, 0.05]);
  for (const s of [-1, 1]) kit.add(ball, cream, [s * 0.012, 0.16, 0.05], [0, 0, 0], [0.016, 0.013, 0.012]);
  kit.add(ball, pink, [0, 0.171, 0.058], [0, 0, 0], [0.008, 0.006, 0.005]);
  for (const s of [-1, 1]) kit.add(ball, bead, [s * 0.024, 0.184, 0.046], [0, 0, 0], 0.0065);
  // Ears: the left one upright and splayed a little, the right one flopped forward.
  kit.add(ball, plush, [-0.022, 0.265, -0.004], [0.08, 0, 0.18], [0.017, 0.068, 0.009]);
  kit.add(ball, pink, [-0.0215, 0.262, 0.004], [0.08, 0, 0.18], [0.01, 0.054, 0.004]);
  kit.add(ball, plush, [0.04, 0.236, 0.026], [0.9, 0, -0.75], [0.017, 0.066, 0.009]);
  kit.add(ball, pink, [0.0405, 0.236, 0.033], [0.9, 0, -0.75], [0.01, 0.052, 0.004]);
  // Arms resting on the belly, feet sticking out in front, a round tail behind.
  for (const s of [-1, 1]) {
    kit.add(ball, plush, [s * 0.05, 0.085, 0.03], [0.5, 0, s * 0.35], [0.018, 0.04, 0.018]);
    kit.add(ball, plush, [s * 0.033, 0.016, 0.05], [0, s * 0.15, 0], [0.024, 0.017, 0.045]);
    kit.add(ball, pink, [s * 0.033, 0.017, 0.093], [0, s * 0.15, 0], [0.014, 0.011, 0.004]);
  }
  kit.add(ball, cream, [0, 0.03, -0.058], [0, 0, 0], 0.022);
  // Ribbon round the neck with a bow at the front.
  kit.add(new THREE.TorusGeometry(0.045, 0.006, 8, 28), ribbon, [0, 0.128, 0.004], [Math.PI / 2 + 0.1, 0, 0], [1, 0.95, 1]);
  for (const s of [-1, 1]) kit.add(ball, ribbon, [s * 0.013, 0.13, 0.05], [0, 0, s * 0.4], [0.014, 0.009, 0.005]);
  kit.build(g);
  return g;
}

function plushRabbit(scene) {
  const g = rabbit();
  const x = 1.9;
  const z = -1.86;
  // Sunk a few millimetres into the quilt.
  g.position.set(x, quiltTopAt(x, z) - 0.004, z);
  g.rotation.set(-0.06, -0.55, 0.03, 'YXZ');
  scene.add(g);
}

// A comic left open face up on the quilt. Every vertex follows the quilt's lumps; the pages
// rise gently from the spine, and a slightly larger card cover lies underneath.
function openComic(scene) {
  const cx = 1.78;
  const cz = -1.2;
  const yaw = 0.42;
  const W = 0.36;
  const D = 0.24;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const drape = (w, d, lift) => {
    const geo = new THREE.PlaneGeometry(w, d, 30, 18);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      const t = Math.min(1, Math.abs(lx) / (W / 2));
      const y = quiltTopAt(wx, wz) + lift(t);
      pos.setXYZ(i, wx, y, wz);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const pages = drape(W, D, (t) => 0.004 + 0.007 * Math.sin(Math.PI * t) * (1 - 0.3 * t));
  const cover = drape(W + 0.01, D + 0.008, (t) => 0.0025 + 0.002 * Math.sin(Math.PI * Math.min(1, t)));
  place(new THREE.Mesh(pages, paper('#ffffff', { map: makeComicTexture(), roughness: 0.75 })), scene);
  place(new THREE.Mesh(cover, paper('#d94b3d', { roughness: 0.55, side: THREE.DoubleSide })), scene);
}

// Bedside lamp: a glazed ceramic base, a brass neck, a warm bulb and a pleated fabric shade
// that glows faintly, with a small light inside it.
function bedsideLamp(scene) {
  const g = new THREE.Group();
  g.position.set(0.96, TABLE_TOP, -2.35);
  scene.add(g);
  const kit = new Kit();
  const glaze = plastic('#5f9e94', { roughness: 0.32 });
  const brass = metal('#d1a54a', { roughness: 0.42 });
  const base = [
    [0, 0], [0.045, 0], [0.048, 0.006], [0.044, 0.012], [0.06, 0.05], [0.064, 0.09],
    [0.055, 0.13], [0.03, 0.155], [0.018, 0.162], [0.018, 0.17], [0, 0.17],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  kit.add(new THREE.LatheGeometry(base, 40), glaze);
  kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 24), brass, [0, 0.176, 0]);
  kit.rod([0, 0.18, 0], [0, 0.245, 0], 0.006, brass);
  kit.add(new THREE.CylinderGeometry(0.013, 0.015, 0.03, 20), brass, [0, 0.255, 0]);
  // Wire rings at the shade's rims.
  kit.add(new THREE.TorusGeometry(0.112, 0.0018, 6, 48), brass, [0, 0.205, 0], [Math.PI / 2, 0, 0]);
  kit.add(new THREE.TorusGeometry(0.074, 0.0018, 6, 40), brass, [0, 0.355, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    kit.rod([0, 0.3, 0], [Math.cos(a) * 0.074, 0.355, Math.sin(a) * 0.074], 0.0015, brass, 6);
  }
  kit.build(g);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 20, 14),
    plastic('#fff4dc', { roughness: 0.3, emissive: '#ffcf8a', emissiveIntensity: 1.6 }),
  );
  bulb.position.set(0, 0.295, 0);
  place(bulb, g, { cast: false });

  // Shade: a truncated cone with soft vertical pleats, lit from inside.
  const shadeGeo = new THREE.CylinderGeometry(0.074, 0.112, 0.15, 72, 1, true);
  const pos = shadeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.025 * Math.abs(Math.sin(a * 12));
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  shadeGeo.computeVertexNormals();
  const shade = new THREE.Mesh(shadeGeo, fabric('#f1dfbd', {
    repeat: [6, 2],
    side: THREE.DoubleSide,
    sheenColor: '#fff2da',
    emissive: '#ffb468',
    emissiveIntensity: 0.22,
  }));
  shade.position.y = 0.28;
  place(shade, g, { cast: false });

  const light = new THREE.PointLight('#ffb870', 0.35, 2, 2);
  light.position.set(0, 0.29, 0);
  light.castShadow = false;
  g.add(light);
}

// A glass of water: thin transparent glass and a pale water column, neither writing depth so
// the table and the clock show through.
function glassOfWater(scene) {
  const g = new THREE.Group();
  g.position.set(0.67, TABLE_TOP, -2.15);
  scene.add(g);
  const wall = [[0, 0], [0.028, 0], [0.03, 0.003], [0.033, 0.11], [0.031, 0.11], [0.0285, 0.008], [0, 0.008]];
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(wall.map(([x, y]) => new THREE.Vector2(x, y)), 36),
    plastic('#eef6f4', { roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  place(glass, g, { cast: false });
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0306, 0.0287, 0.07, 36),
    plastic('#cfe4ec', { roughness: 0.06, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  water.position.y = 0.008 + 0.035;
  place(water, g, { cast: false });
}

export function buildBedClutter(scene) {
  secondPillow(scene);
  plushRabbit(scene);
  openComic(scene);
  bedsideLamp(scene);
  glassOfWater(scene);
}
