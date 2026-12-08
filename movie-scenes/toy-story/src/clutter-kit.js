// Shared helpers for the clutter props: parts merged into one mesh per material (so a prop
// made of many shapes costs a few draw calls), instanced repeats, books, small potted plants
// and footprints for the walk-mode colliders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxFor } from './shapes.js';
import { seeded } from './textures.js';
import { paper, plastic, fabric } from './materials.js';
import { makeSpineBandTexture } from './art-paper.js';

const KEEP = ['position', 'normal', 'uv'];
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

// A transform from a position, an Euler rotation ([x, y, z] or [x, y, z, order]) and a
// scale (one number or [x, y, z]).
export function mat4(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  _e.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ');
  _q.setFromEuler(_e);
  if (typeof scale === 'number') _s.set(scale, scale, scale);
  else _s.set(...scale);
  return new THREE.Matrix4().compose(_v.set(...pos), _q, _s);
}

// Collects parts by material and merges each material's parts into one mesh.
export class Kit {
  constructor() {
    this.parts = new Map();
  }

  // Adds a copy of `geo` (the original is left alone) placed by `matrix` or by pos/rot/scale.
  add(geo, mat, pos, rot, scale) {
    const matrix = pos instanceof THREE.Matrix4 ? pos : mat4(pos, rot, scale);
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    g.clearGroups();
    g.applyMatrix4(matrix);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }

  // A bevelled box (UVs in metres for wood and plain paint).
  box(w, h, d, mat, pos, rot, radius) {
    return this.add(boxFor(w, h, d, mat, radius), mat, pos, rot);
  }

  // A cylinder from point a to point b.
  rod(a, b, r, mat, segments = 10) {
    const va = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(va.addScaledVector(dir, 0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, dir.length(), segments), mat, m);
  }

  // A tube along points (a soft cable, cord or strap).
  tube(points, r, mat, { segments = 48, radial = 6, closed = false } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
    return this.add(new THREE.TubeGeometry(curve, segments, r, radial, closed), mat);
  }

  build(parent, { cast = true, receive = true } = {}) {
    for (const [mat, geos] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      parent.add(mesh);
    }
    this.parts.clear();
    return parent;
  }
}

// One InstancedMesh for many copies: `items` are matrices, or { matrix, color }.
export function instanced(geo, mat, items, { cast = true, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const c = new THREE.Color();
  items.forEach((it, i) => {
    mesh.setMatrixAt(i, it.isMatrix4 ? it : it.matrix);
    if (it.color !== undefined) mesh.setColorAt(i, c.set(it.color));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.computeBoundingSphere();
  return mesh;
}

// Footprint of a placed group for the walk-mode colliders.
export function footprint(object) {
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object);
}

// A padded strap: a flattened, softly rounded section `width` across and `thick` deep swept
// along `curve`, its flat face turned to normalAt(point). Capped at both ends; UVs in metres.
export function bandGeometry(curve, normalAt, width, thick, { segments = 64, radial = 14 } = {}) {
  const pts = curve.getSpacedPoints(segments);
  const ns = pts.map((p) => normalAt(p).clone());
  // Smooth the face normals along the band so it never kinks.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < ns.length - 1; i++) ns[i].add(ns[i - 1]).add(ns[i + 1]).normalize();
  }
  const positions = [];
  const normals = [];
  const uvs = [];
  const index = [];
  const T = new THREE.Vector3();
  const B = new THREE.Vector3();
  const N = new THREE.Vector3();
  const tangent = (i) => T.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
  const len = curve.getLength();
  const ring = radial + 1;
  pts.forEach((p, i) => {
    tangent(i);
    B.crossVectors(T, ns[i]).normalize();
    N.crossVectors(B, T).normalize();
    for (let k = 0; k <= radial; k++) {
      // A superellipse section (|x|^4 + |y|^4 = 1): flat faces, rounded edges.
      const th = (k / radial) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const sx = Math.sign(c) * Math.abs(c) ** 0.5;
      const sy = Math.sign(s) * Math.abs(s) ** 0.5;
      positions.push(...p.clone().addScaledVector(B, (sx * width) / 2).addScaledVector(N, (sy * thick) / 2).toArray());
      const gx = (Math.sign(sx) * Math.abs(sx) ** 3) / width;
      const gy = (Math.sign(sy) * Math.abs(sy) ** 3) / thick;
      normals.push(...new THREE.Vector3().addScaledVector(B, gx).addScaledVector(N, gy).normalize().toArray());
      uvs.push((i / segments) * len, (k / radial) * (width + thick) * 2);
    }
    if (i > 0) {
      for (let k = 0; k < radial; k++) {
        const a = (i - 1) * ring + k;
        const b = i * ring + k;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  });
  // End caps: a fan round each end's centre.
  for (const [i, dir] of [[0, -1], [pts.length - 1, 1]]) {
    const centre = positions.length / 3;
    tangent(i).multiplyScalar(dir);
    positions.push(...pts[i].toArray());
    normals.push(...T.toArray());
    uvs.push(0, 0);
    for (let k = 0; k <= radial; k++) {
      const j = (i * ring + k) * 3;
      positions.push(positions[j], positions[j + 1], positions[j + 2]);
      normals.push(...T.toArray());
      uvs.push(0, 0);
    }
    for (let k = 0; k < radial; k++) {
      if (dir > 0) index.push(centre, centre + 1 + k, centre + 2 + k);
      else index.push(centre, centre + 2 + k, centre + 1 + k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

// Books for the whole room, drawn as two instanced meshes: the tinted cover (two boards and
// a spine with printed bands) and the cream page block. A book stands upright in its own
// frame: thickness along x, height along y, spine facing +z.
export class Books {
  constructor() {
    this.items = [];
  }

  // size: [thickness, height, depth]; matrix places the book's centre.
  add(matrix, size, color) {
    this.items.push({ matrix: matrix.clone().multiply(new THREE.Matrix4().makeScale(...size)), color });
  }

  build(scene) {
    if (!this.items.length) return;
    const board = 0.09; // of the thickness
    const spine = 0.035; // of the depth
    const parts = [];
    const piece = (w, h, d, x, z, uv) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.translate(x, 0, z);
      // Boards sample the texture's plain band; the spine shows the printed bands.
      if (uv) {
        const a = g.attributes.uv;
        for (let i = 0; i < a.count; i++) a.setXY(i, uv[0], uv[1]);
      }
      parts.push(g);
    };
    piece(board, 1, 1, -0.5 + board / 2, 0, [0.04, 0.5]);
    piece(board, 1, 1, 0.5 - board / 2, 0, [0.04, 0.5]);
    piece(1 - 2 * board, 1, spine, 0, 0.5 - spine / 2, null);
    const cover = mergeGeometries(parts);
    // The boards stand a little proud of the pages at the top, bottom and fore-edge.
    const pages = new THREE.BoxGeometry(1 - 2 * board, 0.96, 0.935);
    pages.translate(0, 0, -0.0225);
    const coverMat = paper('#ffffff', { map: makeSpineBandTexture(), roughness: 0.7 });
    const pageMat = paper('#efe3c8', { roughness: 0.92 });
    scene.add(instanced(cover, coverMat, this.items));
    scene.add(instanced(pages, pageMat, this.items.map((it) => it.matrix)));
  }
}

// A leaf lying along +z from its stalk at the origin, face up (+y), folded a little along
// the midrib and curling down towards the tip. Length 1, width `w`.
export function leafGeometry(w = 0.55, segments = 6) {
  const g = new THREE.PlaneGeometry(w, 1, 4, segments);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 0.5);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Leaf outline: narrow at the stalk, widest a third of the way, pointed tip.
    const shape = Math.sin(Math.PI * Math.min(1, z * 1.05) ** 0.8);
    pos.setX(i, x * shape);
    pos.setY(i, Math.abs(x * shape) * 0.25 - z * z * 0.18);
  }
  g.computeVertexNormals();
  return g;
}

// A small potted plant: a terracotta pot, soil, thin stems and instanced leaves. `trail`
// sends some stems out and down over an edge (towards +z) like a trailing ivy.
export function makePlant({ potR = 0.045, potH = 0.075, leaves = 16, size = 0.035, spread = 0.09, height = 0.12, trail = 0, seed = 1 } = {}) {
  const rand = seeded(seed);
  const g = new THREE.Group();
  const kit = new Kit();
  const pot = plastic('#b8643e', { roughness: 0.85 });
  const profile = [
    [0, 0], [potR * 0.72, 0], [potR * 0.78, 0.004], [potR * 0.92, potH * 0.8], [potR * 1.04, potH * 0.8],
    [potR * 1.06, potH], [potR * 0.9, potH], [potR * 0.86, potH * 0.82], [0, potH * 0.82],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  kit.add(new THREE.LatheGeometry(profile, 24), pot);
  kit.add(new THREE.CircleGeometry(potR * 0.87, 20), fabric('#3d2c20', { repeat: 2, roughness: 1.5, sheen: 0 }), [0, potH * 0.9, 0], [-Math.PI / 2, 0, 0]);
  const stem = plastic('#5d7a3a', { roughness: 0.7 });
  const tips = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + rand() * 0.5;
    const trailing = i < trail;
    const r = spread * (0.35 + rand() * 0.65);
    const base = [Math.cos(a) * potR * 0.3, potH * 0.9, Math.sin(a) * potR * 0.3];
    let pts;
    if (trailing) {
      // Out over the front edge (+z) and down.
      const side = (rand() - 0.5) * potR * 2.4;
      const drop = height * (1.2 + rand() * 1.6);
      pts = [base, [side * 0.6, potH + 0.02, potR * 1.2], [side, potH - 0.01, potR * 2.4], [side * 1.2, potH - drop, potR * 2.9]];
    } else {
      const h = height * (0.45 + rand() * 0.55);
      pts = [base, [Math.cos(a) * r * 0.4, potH + h * 0.7, Math.sin(a) * r * 0.4], [Math.cos(a) * r, potH + h, Math.sin(a) * r]];
    }
    kit.tube(pts, 0.0012, stem, { segments: 12, radial: 4 });
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const count = trailing ? 6 : 1;
    for (let k = 0; k < count; k++) {
      const u = trailing ? 0.25 + (k / count) * 0.75 : 1;
      const p = curve.getPointAt(u);
      // Leaves point outwards and a little up; trailing ones alternate sides.
      const out = trailing ? new THREE.Vector3(k % 2 ? 1 : -1, -0.2, 0.5) : new THREE.Vector3(Math.cos(a), 0.35 + rand() * 0.3, Math.sin(a));
      out.normalize();
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), out, up);
      const s = size * (0.75 + rand() * 0.45) * (trailing ? 0.75 : 1);
      m.scale(new THREE.Vector3(s, s, s)).setPosition(p);
      const shade = 0.75 + rand() * 0.35;
      tips.push({ matrix: m, color: new THREE.Color(0.32 * shade, 0.55 * shade, 0.24 * shade) });
    }
  }
  kit.build(g);
  // lookAt above points the leaf's -z at the target; flip the leaf so its tip leads.
  const leaf = leafGeometry();
  leaf.rotateY(Math.PI);
  g.add(instanced(leaf, plastic('#ffffff', { roughness: 0.55, side: THREE.DoubleSide, sheen: 0.4, sheenColor: '#cfe6b0' }), tips));
  return g;
}
