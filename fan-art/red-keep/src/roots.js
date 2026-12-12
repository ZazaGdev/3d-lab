// Hanging roots (brown, thick at the top and tapering) and vines (thin, green, with a few
// leaves) under the island's cliff edges. They are built in small groups of three that share
// a pivot at the top, so each group is one merged mesh that can sway by a slow rotation.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL, gradientMap } from './palette.js';
import { hash } from './layout.js';

const material = new THREE.MeshToonNodeMaterial({ gradientMap, vertexColors: true });
material.name = 'toon-strands';

const ROOT_COLORS = [new THREE.Color(PAL.rockDark), new THREE.Color(PAL.rock)];
const VINE_COLORS = [new THREE.Color(PAL.grassDark), new THREE.Color(PAL.grass)];
const _up = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

function colored(geometry, color) {
  const n = geometry.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(c, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geometry;
}

// A strand hanging from `top` (relative to the pivot), drifting out along (ox, oz), as a
// string of short boxes; thickness goes from t0 to t1.
function strand(top, ox, oz, length, t0, t1, colors, seed, leaves) {
  const parts = [];
  const segs = Math.max(4, Math.round(length / 0.6));
  let prev = _a.copy(top).clone();
  for (let k = 1; k <= segs; k++) {
    const f = k / segs;
    const next = new THREE.Vector3(
      top.x + ox * f * f * 1.2 + Math.sin(f * 5 + seed) * 0.26 * f,
      top.y - length * f,
      top.z + oz * f * f * 1.2 + Math.cos(f * 4 + seed * 1.7) * 0.26 * f,
    );
    _b.copy(next).sub(prev);
    const len = _b.length();
    const th = t0 + (t1 - t0) * f;
    const g = new THREE.BoxGeometry(th, len + 0.02, th);
    _q.setFromUnitVectors(_up, _b.normalize());
    g.applyMatrix4(_m.compose(prev.clone().add(next).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1)));
    parts.push(colored(g, colors[k % 2]));
    if (leaves && k % 2 === 0 && k < segs) {
      const leaf = new THREE.BoxGeometry(0.2, 0.12, 0.2);
      leaf.translate(next.x + (k % 4 === 0 ? 0.1 : -0.1), next.y, next.z + 0.03);
      parts.push(colored(leaf, VINE_COLORS[1]));
    }
    prev = next;
  }
  return parts;
}

// Edge cells of the terrain (a side facing nothing) that hang a strand, in groups of three.
export function buildRoots(terrain, parent) {
  const edges = [];
  for (const c of terrain.cells.flat()) {
    if (!c || c.kind === 'water') continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (terrain.cellAt(c.x + di * 0.5, c.z + dj * 0.5)) continue;
      if (hash(c.i, c.j, 71 + di * 3 + dj) > 0.17) continue;
      edges.push({ x: c.x + di * 0.5, z: c.z + dj * 0.5, di, dj, c });
    }
  }
  // Sorted round the island so a group's three strands hang close together.
  edges.sort((p, q) => Math.atan2(p.x, p.z) - Math.atan2(q.x, q.z));
  const groups = [];
  for (let i = 0; i < edges.length; i += 3) {
    const trio = edges.slice(i, i + 3);
    const pivot = new THREE.Vector3(0, 0, 0);
    for (const e of trio) pivot.add(new THREE.Vector3(e.x, -0.75, e.z));
    pivot.divideScalar(trio.length);
    const parts = [];
    trio.forEach((e, k) => {
      const root = hash(e.c.i, e.c.j, 72) < 0.55;
      const top = new THREE.Vector3(e.x + e.di * 0.04, -0.75, e.z + e.dj * 0.04).sub(pivot);
      const length = root ? 1.8 + hash(e.c.i, e.c.j, 73) * 2.6 : 1.5 + hash(e.c.i, e.c.j, 73) * 2.4;
      const seed = i + k * 2.3;
      parts.push(...strand(top, e.di * 0.6, e.dj * 0.6, length, root ? 0.3 : 0.15, root ? 0.12 : 0.13, root ? ROOT_COLORS : VINE_COLORS, seed, !root));
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts, false), material);
    mesh.name = 'strands';
    mesh.position.copy(pivot);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    groups.push({ mesh, phase: i * 1.37 });
  }
  return groups;
}

// A slow sway by rotation only.
export function updateRoots(groups, t) {
  for (const g of groups) {
    g.mesh.rotation.x = Math.sin(t * 0.7 + g.phase) * 0.05;
    g.mesh.rotation.z = Math.sin(t * 0.55 + g.phase * 1.3) * 0.05;
  }
}
