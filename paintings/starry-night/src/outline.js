// Dark contour lines round objects, as the painting draws them round the village's houses: an
// inverted hull (the object's own shape drawn again, inside out, pushed outward on screen) in
// one unlit colour. A copy of the bedroom's in the night's
// colour. The push is done in screen space, so a line is about as thick near and far, like a
// brush line on the canvas. One shared material: every outline is the same pipeline.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  cameraProjectionMatrix,
  modelViewMatrix,
  positionLocal,
  normalLocal,
  screenSize,
  vec4,
  max,
  length,
  uniform,
} from 'three/tsl';

// The dark night blue of the painting's contours round the houses and roofs (the eaves the
// layer tool paints in the village's margins).
export const OUTLINE_COLOR = '#18244a';

// Line width as a fraction of the screen height (about 3 px at 1080 lines).
const WIDTH = uniform(0.0028);

let material = null;

function outlineMaterial() {
  if (material) return material;
  material = new THREE.MeshBasicNodeMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  const mvp = cameraProjectionMatrix.mul(modelViewMatrix);
  const clip = mvp.mul(vec4(positionLocal, 1));
  // Where a point a centimetre out along the (smoothed) normal lands on screen gives the
  // direction to push, measured in pixels so it is not squashed by the screen's aspect.
  const ahead = mvp.mul(vec4(positionLocal.add(normalLocal.mul(0.01)), 1));
  const d = ahead.xy.div(ahead.w).sub(clip.xy.div(clip.w)).mul(screenSize);
  const dir = d.div(max(length(d), 1e-6));
  const push = dir.mul(screenSize.y.mul(WIDTH).mul(2)).div(screenSize);
  material.vertexNode = vec4(clip.xy.add(push.mul(clip.w)), clip.z, clip.w);
  return material;
}

// Hulls share their geometry per source geometry. Positions are merged so a box's corner
// has one normal, and the hull does not split at its edges. That normal is the sum of the
// different face directions meeting there, each counted once whatever its size: a door's
// big front face must not outvote its thin edges, or the push would point along the face.
const hulls = new WeakMap();

function hullGeometry(geometry) {
  let hull = hulls.get(geometry);
  if (hull) return hull;
  const bare = new THREE.BufferGeometry();
  bare.setAttribute('position', geometry.getAttribute('position'));
  if (geometry.index) bare.setIndex(geometry.index);
  hull = mergeVertices(bare, 1e-4);
  const pos = hull.getAttribute('position');
  const index = hull.index.array;
  const faces = Array.from({ length: pos.count }, () => new Map());
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(pos, index[i]);
    b.fromBufferAttribute(pos, index[i + 1]);
    c.fromBufferAttribute(pos, index[i + 2]);
    const n = c.sub(b).cross(a.sub(b));
    if (n.lengthSq() < 1e-20) continue;
    n.normalize();
    const key = `${Math.round(n.x * 100)},${Math.round(n.y * 100)},${Math.round(n.z * 100)}`;
    for (let k = 0; k < 3; k++) faces[index[i + k]].set(key, n.clone());
  }
  const normals = new Float32Array(pos.count * 3);
  const sum = new THREE.Vector3();
  faces.forEach((set, v) => {
    sum.set(0, 0, 0);
    for (const n of set.values()) sum.add(n);
    sum.normalize();
    normals.set([sum.x, sum.y, sum.z], v * 3);
  });
  hull.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  hulls.set(geometry, hull);
  return hull;
}

// Gives `mesh` a contour. Returns the outline mesh (a child of `mesh`).
export function addOutline(mesh) {
  const line = new THREE.Mesh(hullGeometry(mesh.geometry), outlineMaterial());
  line.name = `${mesh.name || 'mesh'}-outline`;
  line.userData.outline = true;
  mesh.add(line);
  return line;
}
