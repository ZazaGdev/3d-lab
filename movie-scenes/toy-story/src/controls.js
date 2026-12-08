// Two camera modes: walk (first person, pointer lock) and free (orbit), switched with C
// or the on-screen button. Walk mode collides with the room walls and the furniture.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROOM } from './room.js';

const EYE = 1.2; // a child's eye height
const RADIUS = 0.25; // body radius for collision
const WALK_SPEED = 1.5;
const RUN_SPEED = 3.0;
const ORBIT_TARGET = new THREE.Vector3(0, 0.9, 0);
const WALK_START = { pos: new THREE.Vector3(0.25, EYE, 1.95), look: new THREE.Vector3(-0.1, 1.0, -1.0) };
const FREE_START = { pos: new THREE.Vector3(1.75, 2.05, 2.1) };

// Overlay text per mode: plain strings, and [key] entries shown as key caps.
const HELP = {
  walk: [
    ['b', 'Walk'], ' · click the room to look around · ', ['k', 'W'], ['k', 'A'], ['k', 'S'], ['k', 'D'],
    ' or arrows to move · ', ['k', 'Shift'], ' to run · ', ['k', 'Esc'], ' frees the mouse · ',
    ['k', 'C'], ' free camera · ', ['k', 'Q'], ' quality · ', ['k', 'F'], ' frame rate',
  ],
  free: [
    ['b', 'Free camera'], ' · drag to orbit · right-drag or two fingers to pan · scroll or pinch to zoom · ',
    ['k', 'C'], ' walk mode · ', ['k', 'Q'], ' quality · ', ['k', 'F'], ' frame rate',
  ],
};

function renderHelp(el, parts) {
  el.replaceChildren(
    ...parts.map((p) => {
      if (typeof p === 'string') return document.createTextNode(p);
      const node = document.createElement(p[0] === 'k' ? 'kbd' : 'b');
      node.textContent = p[1];
      return node;
    }),
  );
}

export function createControls({ camera, canvas, colliders, ui }) {
  const walk = new PointerLockControls(camera, canvas);
  // Report a refused pointer lock in the panel instead of the console (headless browsers,
  // embedded frames and some touch devices refuse it).
  if (walk._onPointerlockError) {
    canvas.ownerDocument.removeEventListener('pointerlockerror', walk._onPointerlockError);
  }
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.minDistance = 0.4;
  orbit.maxDistance = 3.0;
  orbit.minPolarAngle = 0.35;
  // Stay above about bed height so a low orbit does not end up inside the furniture.
  orbit.maxPolarAngle = 1.45;
  orbit.target.copy(ORBIT_TARGET);
  orbit.enabled = false;

  const keys = new Set();
  let mode = null;
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  // Inside limits for the walker and for the free camera.
  const walkMin = new THREE.Vector2(-ROOM.w / 2 + RADIUS, -ROOM.d / 2 + RADIUS);
  const walkMax = new THREE.Vector2(ROOM.w / 2 - RADIUS, ROOM.d / 2 - RADIUS);
  const camMin = new THREE.Vector3(-ROOM.w / 2 + 0.12, 0.15, -ROOM.d / 2 + 0.12);
  const camMax = new THREE.Vector3(ROOM.w / 2 - 0.12, ROOM.h - 0.15, ROOM.d / 2 - 0.12);
  const targetMin = new THREE.Vector3(-ROOM.w / 2 + 0.4, 0.6, -ROOM.d / 2 + 0.4);
  const targetMax = new THREE.Vector3(ROOM.w / 2 - 0.4, ROOM.h - 0.4, ROOM.d / 2 - 0.4);

  function blocked(x, z) {
    for (const b of colliders) {
      if (x > b.min.x - RADIUS && x < b.max.x + RADIUS && z > b.min.z - RADIUS && z < b.max.z + RADIUS) return true;
    }
    return false;
  }

  // Move one axis at a time so the walker slides along walls and furniture.
  function tryMove(dx, dz) {
    const p = camera.position;
    const nx = THREE.MathUtils.clamp(p.x + dx, walkMin.x, walkMax.x);
    if (!blocked(nx, p.z)) p.x = nx;
    const nz = THREE.MathUtils.clamp(p.z + dz, walkMin.y, walkMax.y);
    if (!blocked(p.x, nz)) p.z = nz;
  }

  // Find a free spot near (x, z) for the walker, spiralling outwards if needed.
  function freeSpot(x, z) {
    const cx = THREE.MathUtils.clamp(x, walkMin.x, walkMax.x);
    const cz = THREE.MathUtils.clamp(z, walkMin.y, walkMax.y);
    if (!blocked(cx, cz)) return [cx, cz];
    for (let r = 0.1; r < 3; r += 0.1) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const tx = THREE.MathUtils.clamp(cx + Math.cos(a) * r, walkMin.x, walkMax.x);
        const tz = THREE.MathUtils.clamp(cz + Math.sin(a) * r, walkMin.y, walkMax.y);
        if (!blocked(tx, tz)) return [tx, tz];
      }
    }
    return [0, 1.5];
  }

  function updateUi() {
    renderHelp(ui.help, HELP[mode]);
    ui.modeButton.textContent = mode === 'walk' ? 'Free camera (C)' : 'Walk (C)';
  }

  function setMode(next, first = false) {
    if (next === mode) return;
    if (next === 'free') {
      if (walk.isLocked) walk.unlock();
      if (first) camera.position.copy(FREE_START.pos);
      orbit.target.copy(ORBIT_TARGET);
      orbit.enabled = true;
      orbit.update();
    } else {
      orbit.enabled = false;
      if (first) {
        camera.position.copy(WALK_START.pos);
        camera.lookAt(WALK_START.look);
      } else {
        // Keep where the free camera was, dropped to eye height, looking the same way.
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        const [x, z] = freeSpot(camera.position.x, camera.position.z);
        camera.position.set(x, EYE, z);
        const yaw = Math.atan2(dir.x, dir.z);
        camera.lookAt(x + Math.sin(yaw), EYE - 0.1, z + Math.cos(yaw));
      }
    }
    mode = next;
    ui.lockMessage.hidden = true;
    updateUi();
  }

  function toggle() {
    setMode(mode === 'walk' ? 'free' : 'walk');
  }

  function showLockRefused() {
    ui.lockMessage.hidden = false;
  }

  function requestLock() {
    if (mode !== 'walk' || walk.isLocked) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(showLockRefused);
    } catch {
      showLockRefused();
    }
  }

  walk.addEventListener('lock', () => {
    ui.lockMessage.hidden = true;
    updateUi();
  });
  walk.addEventListener('unlock', updateUi);
  canvas.ownerDocument.addEventListener('pointerlockerror', showLockRefused);
  canvas.addEventListener('click', requestLock);
  ui.modeButton.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle();
    ui.modeButton.blur();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyC' && !e.repeat) {
      toggle();
      return;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function update(dt) {
    if (mode === 'free') {
      orbit.target.clamp(targetMin, targetMax);
      orbit.update(dt);
      camera.position.clamp(camMin, camMax);
      camera.lookAt(orbit.target);
      return;
    }
    let f = 0;
    let s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    if (!f && !s) return;
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    right.crossVectors(forward, camera.up).normalize();
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
    move.set(0, 0, 0).addScaledVector(forward, f).addScaledVector(right, s).normalize().multiplyScalar(speed * dt);
    tryMove(move.x, move.z);
  }

  const touchFirst = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;
  setMode(touchFirst ? 'free' : 'walk', true);

  return { update, setMode, get mode() { return mode; } };
}
