// Two camera modes: walk (first person, pointer lock) and free (orbit), switched with C or
// the on-screen button. Walk mode keeps inside the room's walls and off the furniture.
// The page opens on the painting's view: the painter's eye by the door, through a lens
// shifted down the way the painting is drawn (upright walls, more floor than ceiling). The
// first step or the first look eases it into an ordinary walking lens.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROOM, keepInside } from './room.js';

const EYE = 1.6; // an adult's eye height
const RADIUS = 0.25; // body radius for collision
const WALK_SPEED = 1.5;
const RUN_SPEED = 3.0;
const WALK_FOV = 70;
// After leaving the painting's view the eye settles a little below level.
const WALK_PITCH = -0.12;
const EASE_SECONDS = 0.9;

// The painting's view, fitted to the reference: eye at the room's origin turned about 10
// degrees right of the room's axis, a vertical field of view of 81 degrees, and the lens
// shifted so the horizon sits about a fifth of the way down the picture.
export const PAINTING_VIEW = { pos: new THREE.Vector3(0, EYE, 0), yaw: -0.179, fov: 81.3, shift: 0.594 };

const ORBIT_TARGET = new THREE.Vector3(0.1, 1.0, -1.5);

// Overlay text per mode: plain strings, and [key] entries shown as key caps.
const HELP = {
  walk: [
    ['b', 'Walk'], ' · click the room to look around · ', ['k', 'W'], ['k', 'A'], ['k', 'S'], ['k', 'D'],
    ' or arrows to move · ', ['k', 'Shift'], ' to run · ', ['k', 'Esc'], ' frees the mouse · ',
    ['k', 'C'], ' free camera · ', ['k', 'F'], ' frame rate',
  ],
  // Once the mouse is locked it already looks around.
  walkLocked: [
    ['b', 'Walk'], ' · ', ['k', 'W'], ['k', 'A'], ['k', 'S'], ['k', 'D'],
    ' or arrows to move · ', ['k', 'Shift'], ' to run · ', ['k', 'Esc'], ' frees the mouse · ',
    ['k', 'C'], ' free camera · ', ['k', 'F'], ' frame rate',
  ],
  free: [
    ['b', 'Free camera'], ' · drag to orbit · right-drag or two fingers to pan · scroll or pinch to zoom · ',
    ['k', 'C'], ' walk mode · ', ['k', 'F'], ' frame rate',
  ],
};

// Touch-only screens (no mouse or pen) cannot lock the pointer or press keys: they get touch
// help, and the first drag on the room switches to the free camera.
const TOUCH_HELP = {
  walk: ['Drag to look around · pinch to zoom'],
  free: [['b', 'Free camera'], ' · drag to orbit · two fingers to pan · pinch to zoom'],
};
const touchOnly = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

const MOVE_KEYS =new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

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

// A vertical lens shift as a view offset: the picture is the lower part of a taller frame,
// so the horizon sits `shift` (in half-heights) above the middle and verticals stay upright.
// setViewOffset sets the camera's aspect to fullWidth / fullHeight, so the full width is
// the current aspect; only the ratios count, so a later resize keeps the shift.
function setLens(camera, fov, shift) {
  camera.fov = fov;
  if (shift > 1e-4) camera.setViewOffset(camera.aspect, 1, 0, shift / 2, camera.aspect, 1);
  else camera.clearViewOffset();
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
  orbit.maxPolarAngle = 1.45;
  orbit.target.copy(ORBIT_TARGET);
  orbit.enabled = false;

  const keys = new Set();
  let mode = null;
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Lens state: 0 is the painting's lens, 1 the walking lens; `easing` once the first step
  // or look has started the change.
  const lens = { t: 0, easing: false };
  const lensPitch = (t) => WALK_PITCH * t;
  function applyLens(t) {
    const s = t * t * (3 - 2 * t);
    setLens(camera, THREE.MathUtils.lerp(PAINTING_VIEW.fov, WALK_FOV, s), PAINTING_VIEW.shift * (1 - s));
    return s;
  }
  function leavePaintingView() {
    if (lens.t === 0 && !lens.easing) lens.easing = true;
  }
  function endLens() {
    lens.t = 1;
    lens.easing = false;
    applyLens(1);
  }

  // Inside limits: the walker keeps RADIUS from the walls; the free camera and its target
  // keep further in, and between the floor and the ceiling.
  const FREE_Y = [0.15, ROOM.height - 0.15];
  const TARGET_Y = [0.6, ROOM.height - 0.4];

  function blocked(x, z) {
    for (const b of colliders) {
      if (x > b.min.x - RADIUS && x < b.max.x + RADIUS && z > b.min.z - RADIUS && z < b.max.z + RADIUS) return true;
    }
    return false;
  }

  // Move one axis at a time so the walker slides along walls and furniture.
  function tryMove(dx, dz) {
    const p = camera.position;
    let [nx, nz] = keepInside(p.x + dx, p.z, RADIUS);
    if (!blocked(nx, nz)) {
      p.x = nx;
      p.z = nz;
    }
    [nx, nz] = keepInside(p.x, p.z + dz, RADIUS);
    if (!blocked(nx, nz)) {
      p.x = nx;
      p.z = nz;
    }
  }

  // Find a free spot near (x, z) for the walker, spiralling outwards if needed.
  function freeSpot(x, z) {
    const [cx, cz] = keepInside(x, z, RADIUS);
    if (!blocked(cx, cz)) return [cx, cz];
    for (let r = 0.1; r < 3; r += 0.1) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const [tx, tz] = keepInside(cx + Math.cos(a) * r, cz + Math.sin(a) * r, RADIUS);
        if (!blocked(tx, tz)) return [tx, tz];
      }
    }
    return [PAINTING_VIEW.pos.x, PAINTING_VIEW.pos.z];
  }

  function clampFree(v, margin, [y0, y1]) {
    const [x, z] = keepInside(v.x, v.z, margin);
    v.set(x, THREE.MathUtils.clamp(v.y, y0, y1), z);
  }

  function updateUi() {
    // The lock event fires before PointerLockControls sets isLocked, so ask the document.
    const locked = canvas.ownerDocument.pointerLockElement === canvas;
    const key = mode === 'walk' && locked ? 'walkLocked' : mode;
    renderHelp(ui.help, touchOnly() ? TOUCH_HELP[mode] : HELP[key]);
    ui.modeButton.textContent = mode === 'walk' ? 'Free camera (C)' : 'Walk (C)';
  }

  function setMode(next, first = false) {
    if (next === mode) return;
    if (next === 'free') {
      if (walk.isLocked) walk.unlock();
      endLens();
      orbit.target.copy(ORBIT_TARGET);
      orbit.enabled = true;
      orbit.update();
    } else {
      orbit.enabled = false;
      if (first) {
        camera.position.copy(PAINTING_VIEW.pos);
        camera.quaternion.setFromEuler(euler.set(0, PAINTING_VIEW.yaw, 0));
        applyLens(0);
      } else {
        // Keep where the free camera was, dropped to eye height, looking the same way.
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        const [x, z] = freeSpot(camera.position.x, camera.position.z);
        camera.position.set(x, EYE, z);
        camera.quaternion.setFromEuler(euler.set(WALK_PITCH, Math.atan2(-dir.x, -dir.z), 0));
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
    if (mode !== 'walk' || walk.isLocked || touchOnly()) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(showLockRefused);
    } catch {
      showLockRefused();
    }
  }

  walk.addEventListener('lock', () => {
    ui.lockMessage.hidden = true;
    leavePaintingView();
    updateUi();
  });
  walk.addEventListener('unlock', updateUi);
  canvas.ownerDocument.addEventListener('pointerlockerror', showLockRefused);
  canvas.addEventListener('click', requestLock);
  // A touch on the room in walk mode switches to the free camera before the orbit controls
  // see the touch (capture runs first), so that same drag already orbits.
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (mode === 'walk' && e.pointerType === 'touch' && touchOnly()) setMode('free');
    },
    { capture: true },
  );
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
    if (mode === 'walk' && MOVE_KEYS.has(e.code)) leavePaintingView();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // Eases the painting's lens into the walking lens and tilts the eye a little below level
  // (added to any mouse look). The shift going away moves the picture's middle from about
  // 27 degrees below level to about 7, so the view swings about 20 degrees up over the ease.
  function updateLens(dt) {
    if (!lens.easing) return;
    const before = lensPitch(lens.t);
    lens.t = Math.min(1, lens.t + dt / EASE_SECONDS);
    applyLens(lens.t);
    euler.setFromQuaternion(camera.quaternion);
    euler.x = THREE.MathUtils.clamp(euler.x + lensPitch(lens.t) - before, -1.5, 1.5);
    camera.quaternion.setFromEuler(euler);
    if (lens.t >= 1) lens.easing = false;
  }

  function update(dt) {
    if (mode === 'free') {
      clampFree(orbit.target, 0.4, TARGET_Y);
      orbit.update(dt);
      clampFree(camera.position, 0.12, FREE_Y);
      camera.lookAt(orbit.target);
      return;
    }
    updateLens(dt);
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

  // Every device opens on the painting's view; touch screens reach the free camera with
  // the button or the first drag.
  setMode('walk', true);

  return {
    update,
    setMode,
    get mode() {
      return mode;
    },
    // True while the start view still shows the painting's lens (no step, look or drag yet).
    get paintingView() {
      return mode === 'walk' && lens.t === 0 && !lens.easing;
    },
  };
}
