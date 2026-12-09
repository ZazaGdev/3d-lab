// Geometry helpers for the furniture and objects: parts whose UVs follow their grain, merged
// into one geometry per material, and closed lathe solids.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GRAIN_SIZE } from './paint.js';

const AXIS = { x: 0, y: 1, z: 2 };

/**
 * UVs in metres / GRAIN_SIZE with v along the `grain` axis ('x', 'y' or 'z'): each vertex is
 * mapped by the main direction of its normal (box mapping), so a grain texture's strokes run
 * along the part on every side. Call before rotating or moving the part.
 */
export function grainUVs(geo, grain = 'y') {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  const g = AXIS[grain];
  const p = [0, 0, 0];
  const n = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i);
    p[1] = pos.getY(i);
    p[2] = pos.getZ(i);
    n[0] = Math.abs(nor.getX(i));
    n[1] = Math.abs(nor.getY(i));
    n[2] = Math.abs(nor.getZ(i));
    const main = n[0] >= n[1] && n[0] >= n[2] ? 0 : n[1] >= n[2] ? 1 : 2;
    const rest = [0, 1, 2].filter((a) => a !== main);
    const v = rest.includes(g) ? g : rest[1];
    const u = rest[0] === v ? rest[1] : rest[0];
    uv[i * 2] = p[u] / GRAIN_SIZE;
    uv[i * 2 + 1] = p[v] / GRAIN_SIZE;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * A part for merging: grain UVs, then an optional rotation (Euler, radians, XYZ) and a move
 * to `at` [x, y, z].
 */
export function part(geo, grain, at = [0, 0, 0], rot = null) {
  grainUVs(geo, grain);
  if (rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  geo.translate(...at);
  return geo;
}

// A box part of w x h x d metres centred on `at`, grain along its longest side unless given.
export function beam(w, h, d, at, grain, rot) {
  const g = grain ?? (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z');
  return part(new THREE.BoxGeometry(w, h, d), g, at, rot);
}

// A round part (leg, rung, peg) of radius r0 at the bottom and r1 at the top, `len` long,
// standing upright and centred on `at` unless `rot` turns it.
export function rod(r0, r1, len, at, rot, segments = 10) {
  return part(new THREE.CylinderGeometry(r1, r0, len, segments), 'y', at, rot);
}

// A rounded box part (cushions, mattress, blanket).
export function soft(w, h, d, radius, at, grain = 'z', segments = 3) {
  return part(new RoundedBoxGeometry(w, h, d, segments, radius), grain, at);
}

// Merges parts into one geometry (indexed and non-indexed parts mix).
export function merge(parts) {
  const indexed = parts.every((g) => g.index);
  const list = indexed ? parts : parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(list);
  for (const g of parts) g.dispose();
  return out;
}

/**
 * A closed solid of revolution about the y axis from a profile of [radius, height] points
 * running from the axis at the bottom round to the axis at the top. UVs: u round, v up the
 * profile, so grain strokes run up the object.
 */
export function lathe(profile, segments = 24) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}
