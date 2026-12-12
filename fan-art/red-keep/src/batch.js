// Collects many small pieces (merlons, trunks, tower drums) and merges them into one mesh
// per material, so the draw count stays low. Pieces are added with a world matrix; their UVs
// are made in world units (the textures repeat once per tile, see pixels.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Batch {
  constructor() {
    this.parts = new Map();
  }

  // `uv`: 'world' rebuilds the UVs from world position and the face normal (boxes and
  // blobs); 'keep' leaves the ones the geometry brought (cylinders prepared by cylinder()).
  add(geometry, material, matrix, uv = 'world') {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(matrix);
    if (uv === 'world') {
      const pos = g.attributes.position;
      const nor = g.attributes.normal;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const ax = Math.abs(nor.getX(i));
        const ay = Math.abs(nor.getY(i));
        const az = Math.abs(nor.getZ(i));
        if (ay >= ax && ay >= az) {
          uvs[i * 2] = pos.getX(i);
          uvs[i * 2 + 1] = pos.getZ(i);
        } else if (ax >= az) {
          uvs[i * 2] = pos.getZ(i);
          uvs[i * 2 + 1] = pos.getY(i);
        } else {
          uvs[i * 2] = pos.getX(i);
          uvs[i * 2 + 1] = pos.getY(i);
        }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
  }

  // A box centred at (x, y, z), sizes w, h, d, turned by `ry` about the vertical.
  box(material, x, y, z, w, h, d, ry = 0) {
    _p.set(x, y, z);
    _q.setFromEuler(_e.set(0, ry, 0));
    _s.set(w, h, d);
    this.add(UNIT_BOX, material, _m.compose(_p, _q, _s));
  }

  // A box standing on y0 with its footprint centred at (x, z).
  stand(material, x, y0, z, w, h, d, ry = 0) {
    this.box(material, x, y0 + h / 2, z, w, h, d, ry);
  }

  // A cylinder (or cone: r1 is the top radius) standing on y0.
  cylinder(material, x, y0, z, r0, h, r1 = r0, seg = 12, thetaStart = 0) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false, thetaStart);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const uv = g.attributes.uv;
    const circ = Math.PI * (r0 + r1);
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.7) uv.setXY(i, pos.getX(i) + x, pos.getZ(i) + z);
      else uv.setXY(i, uv.getX(i) * circ, pos.getY(i) + y0 + h / 2);
    }
    this.add(g, material, _m.makeTranslation(x, y0 + h / 2, z), 'keep');
    g.dispose();
  }

  // Any geometry at a position with a uniform scale and a turn about the vertical.
  blob(geometry, material, x, y, z, sx, sy = sx, sz = sx, ry = 0) {
    _p.set(x, y, z);
    _q.setFromEuler(_e.set(0, ry, 0));
    _s.set(sx, sy, sz);
    this.add(geometry, material, _m.compose(_p, _q, _s));
  }

  // One merged mesh per material, added to `parent`.
  build(parent, { cast = true, receive = true } = {}) {
    const meshes = [];
    for (const [material, geos] of this.parts) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.name = `batch-${material.name}`;
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.parts.clear();
    return meshes;
  }
}
