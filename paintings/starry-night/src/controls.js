// Looking round from one spot on the hillside: drag (mouse or touch) or the arrow keys turn
// the view all the way round and up and down; there is no walking. The page opens on the
// painting's view through a shifted lens (level camera, the painting's frame filling the
// window); the first look eases it into an ordinary lens, and "Back to the painting" (R)
// eases back. A slow head sway moves the eye a little all the while (never its turn).
import * as THREE from 'three';
import { EYE, MIDDLE_PITCH, containLens, lookLens, setLens } from './view.js';

const PITCH_MIN = THREE.MathUtils.degToRad(-50);
const PITCH_MAX = THREE.MathUtils.degToRad(80);
const KEY_SPEED = 1.1; // radians a second with an arrow key held
const EASE_SECONDS = 0.9; // the painting's lens into the ordinary lens
const BACK_SECONDS = 1.4; // back to the painting

const HELP = [
  ['b', 'Drag'], ' to look around (arrow keys too) · ', ['k', 'R'], ' back to the painting · ',
  ['k', 'F'], ' frame rate',
];

const TURN_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// The head sway: a slow drift of the eye (never its turn) so the cypress, village and hills
// slide against each other. Metres either way and seconds per swing; sideways is to the
// viewer's own right, whichever way they look. Eased in so the first frames are exactly the
// painting; off for ?sway=0 and for prefers-reduced-motion. Turning reduced motion on (or off)
// during a visit eases the sway out (or in) over `fade` seconds, so the eye glides back to the
// start eye instead of jumping.
const SWAY = { side: 0.3, up: 0.13, sidePeriod: 13, upPeriod: 8, easeIn: 2.5, fade: 1.5 };
const SWAY_OFF = new URLSearchParams(window.location.search).get('sway') === '0';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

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

const smooth = (t) => t * t * (3 - 2 * t);

// The nearest equal angle to 0: (-PI, PI].
function wrap(a) {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
}

export function createControls({ camera, canvas, ui }) {
  // yaw: turned left of east (radians); pitch: the viewer's own look up or down. The lens
  // state t runs 0 (the painting's lens) to 1 (the ordinary lens); while it changes the eye
  // tilts by MIDDLE_PITCH * smooth(t) so the middle of the picture stays where it was.
  const state = { yaw: 0, pitch: 0, t: 0, easing: false };
  let back = null; // { from: {yaw, pitch, t}, time } while easing back to the painting
  const keys = new Set();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  // The sway's clock (seconds), or the time it is held at (for checks: freezeSway), and its
  // strength (0 with reduced motion, 1 without; eased between them by update).
  const sway = { time: 0, frozen: null, level: REDUCED_MOTION.matches ? 0 : 1, offset: new THREE.Vector3() };

  function swayOffset() {
    if (SWAY_OFF || sway.level === 0) return sway.offset.set(0, 0, 0);
    const t = sway.frozen ?? sway.time;
    const amp = (sway.frozen !== null ? 1 : smooth(Math.min(1, t / SWAY.easeIn))) * smooth(sway.level);
    const side = Math.sin((2 * Math.PI * t) / SWAY.sidePeriod) * SWAY.side * amp;
    const up = Math.sin((2 * Math.PI * t) / SWAY.upPeriod) * SWAY.up * amp;
    return sway.offset.set(Math.cos(state.yaw) * side, up, -Math.sin(state.yaw) * side);
  }

  function lensPitch(t) {
    return MIDDLE_PITCH * smooth(t);
  }

  function clampPitch() {
    const lp = lensPitch(state.t);
    state.pitch = THREE.MathUtils.clamp(state.pitch, PITCH_MIN - lp, PITCH_MAX - lp);
  }

  function leavePainting() {
    back = null;
    if (state.t < 1) state.easing = true;
  }

  function goBack() {
    keys.clear();
    state.easing = false;
    back = { from: { yaw: wrap(state.yaw), pitch: state.pitch, t: state.t }, time: 0 };
  }

  // Drag to look: the picture follows the pointer (mouse, pen or one finger).
  const drag = { id: null, x: 0, y: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    if (drag.id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.id = e.pointerId;
    drag.x = e.clientX;
    drag.y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!dx && !dy) return;
    leavePainting();
    const perPx = THREE.MathUtils.degToRad(camera.fov) / Math.max(1, canvas.clientHeight);
    state.yaw += dx * perPx;
    state.pitch += dy * perPx;
    clampPitch();
  });
  const endDrag = (e) => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyR') {
      if (!e.repeat) goBack();
      return;
    }
    if (TURN_KEYS.has(e.code)) {
      e.preventDefault();
      leavePainting();
      keys.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  ui.backButton.addEventListener('click', () => {
    goBack();
    ui.backButton.blur();
  });

  function applyCamera() {
    const aspect = camera.aspect;
    const a = containLens(aspect);
    const b = lookLens(aspect);
    const s = smooth(state.t);
    setLens(camera, THREE.MathUtils.lerp(a.fov, b.fov, s), a.shift * (1 - s));
    camera.position.copy(EYE).add(swayOffset());
    camera.quaternion.setFromEuler(euler.set(state.pitch + lensPitch(state.t), state.yaw, 0));
  }

  function update(dt) {
    sway.time += dt;
    const level = REDUCED_MOTION.matches ? 0 : 1;
    sway.level += THREE.MathUtils.clamp(level - sway.level, -dt / SWAY.fade, dt / SWAY.fade);
    if (back) {
      back.time = Math.min(1, back.time + dt / BACK_SECONDS);
      const k = 1 - smooth(back.time);
      state.yaw = back.from.yaw * k;
      state.pitch = back.from.pitch * k;
      state.t = back.from.t * k;
      if (back.time >= 1) back = null;
    } else {
      if (state.easing) {
        state.t = Math.min(1, state.t + dt / EASE_SECONDS);
        if (state.t >= 1) state.easing = false;
      }
      let turnX = 0;
      let turnY = 0;
      if (keys.has('ArrowLeft')) turnX += 1;
      if (keys.has('ArrowRight')) turnX -= 1;
      if (keys.has('ArrowUp')) turnY += 1;
      if (keys.has('ArrowDown')) turnY -= 1;
      state.yaw += turnX * KEY_SPEED * dt;
      state.pitch += turnY * KEY_SPEED * dt;
      clampPitch();
    }
    applyCamera();
  }

  renderHelp(ui.help, HELP);
  applyCamera();

  return {
    update,
    goBack,
    state,
    /** For checks: hold the sway at `seconds` of its clock at full swing (null lets it run). */
    freezeSway(seconds) {
      sway.frozen = seconds;
      applyCamera();
    },
    get atPainting() {
      return state.t === 0 && state.yaw === 0 && state.pitch === 0 && !back;
    },
  };
}
