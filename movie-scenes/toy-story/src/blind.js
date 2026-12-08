// Horizontal venetian blind inside the window recess, half raised: the top half hangs with
// its slats tilted part open, and the raised slats sit stacked on the bottom rail. The sun
// throws striped light through the open slats. Built in the window wall's frame (x along
// the wall, y up, z into the room); the recess runs from z = -0.12 to the wall face at 0.
import * as THREE from 'three';
import { paint } from './materials.js';
import { boxFor, metresUV } from './shapes.js';

const SLAT_DEPTH = 0.025; // front to back
const SLAT_T = 0.0012;
const PITCH = 0.021; // spacing of the hanging slats
const STACK = 0.0017; // spacing of the raised slats on the bottom rail
const TILT = 0.42; // radians, room-side edge down: part open to the sun's rays
const CORD = 0.0012;

function part(parent, geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildBlind(g, { s0, s1, y0, y1 }) {
  const w = s1 - s0 - 0.012;
  const blind = new THREE.Group();
  // Between the sash frame (front face at z = -0.045) and the room face of the wall.
  blind.position.set((s0 + s1) / 2, 0, -0.022);
  g.add(blind);
  const enamel = paint('#f3efe6', { metalness: 0.2, roughness: 1.0 });
  const cord = paint('#ece6da', { roughness: 2.2 });

  // Head rail at the top of the opening, bottom rail at half height.
  const headY = y1 - 0.013;
  const bottomY = (y0 + y1) / 2 + 0.03;
  part(blind, boxFor(w, 0.026, 0.03, enamel, 0.003), enamel, 0, headY, 0);
  part(blind, boxFor(w, 0.012, 0.028, enamel, 0.003), enamel, 0, bottomY, 0);

  // Slats: the lifted ones stacked flat on the bottom rail, the rest hanging and tilted.
  const raised = Math.round((bottomY - y0) / PITCH);
  const stackBase = bottomY + 0.006;
  const stackTop = stackBase + raised * STACK;
  const hanging = Math.floor((headY - 0.02 - stackTop) / PITCH);
  const slats = new THREE.InstancedMesh(metresUV(new THREE.BoxGeometry(w, SLAT_T, SLAT_DEPTH)), enamel, raised + hanging);
  const m = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const flat = new THREE.Quaternion();
  const tilted = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), TILT);
  for (let i = 0; i < raised; i++) {
    slats.setMatrixAt(i, m.compose(new THREE.Vector3(0, stackBase + (i + 0.5) * STACK, 0), flat, one));
  }
  for (let i = 0; i < hanging; i++) {
    slats.setMatrixAt(raised + i, m.compose(new THREE.Vector3(0, headY - 0.02 - (i + 0.5) * PITCH, 0), tilted, one));
  }
  slats.castShadow = true;
  slats.receiveShadow = true;
  blind.add(slats);

  // Ladder strings at the slats' front and back edges, and a lift cord through the middle,
  // at three points along the blind.
  const ladderTop = headY - 0.013;
  const ladderLen = ladderTop - bottomY;
  const ladder = new THREE.BoxGeometry(CORD, ladderLen, CORD);
  const reach = (SLAT_DEPTH / 2) * Math.cos(TILT) + CORD;
  for (const x of [-w / 2 + 0.11, 0, w / 2 - 0.11]) {
    for (const z of [-reach, 0, reach]) part(blind, ladder, cord, x, bottomY + ladderLen / 2, z, false);
  }

  // Pull cord down the right-hand side with a small acorn weight, and a tilt wand on the left.
  // Both hang just in front of the slat edges (which reach z = 0.0125).
  const pullLen = headY - 1.12;
  part(blind, new THREE.BoxGeometry(CORD * 1.5, pullLen, CORD * 1.5), cord, w / 2 - 0.035, headY - pullLen / 2, 0.016, false);
  const acorn = part(blind, new THREE.CylinderGeometry(0.004, 0.007, 0.03, 12), enamel, w / 2 - 0.035, headY - pullLen - 0.012, 0.016);
  acorn.castShadow = false;
  const wandLen = 0.5;
  part(blind, new THREE.CylinderGeometry(0.0035, 0.0035, wandLen, 10), enamel, -w / 2 + 0.035, headY - 0.015 - wandLen / 2, 0.018);
}
