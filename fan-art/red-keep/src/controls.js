// Orbit only, diorama view: an orthographic camera looking down at the island from the front
// right. Left-drag or one finger turns the island (a full 360), scroll or pinch zooms toward
// the pointer so you can zoom right onto the castle, right-drag or two fingers pan within a
// small range. It never turns by itself: a turning pixel-art view always shimmers, so the
// picture holds still until the user moves it. Zooming back out eases the view home so the
// island stays centred.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const HOME = new THREE.Vector3(0, 4.6, 0);
const DISTANCE = 60;
const START = { azimuth: 45, elevation: 30 };
// The target stays inside this box (the island and the castle's height).
const TARGET_MIN = new THREE.Vector3(-9, -4, -9);
const TARGET_MAX = new THREE.Vector3(9, 12, 9);
export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 5;

const HELP = [
  ['b', 'Red Keep'], ' · drag to turn the island · scroll or pinch to zoom in on the castle · right-drag or two fingers to pan · ',
  ['k', 'Q'], ' quality · ', ['k', 'F'], ' frame rate',
];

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

export function createControls({ camera, canvas, ui }) {
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.rotateSpeed = 0.9;
  // About 13 wheel notches from the lowest zoom to the highest.
  orbit.zoomSpeed = 2;
  orbit.zoomToCursor = true;
  orbit.minZoom = MIN_ZOOM;
  orbit.maxZoom = MAX_ZOOM;
  orbit.minPolarAngle = 0.3;
  // Stays above the horizon so the underside of the island is never seen.
  orbit.maxPolarAngle = 1.5;

  function setView({ azimuth = START.azimuth, elevation = START.elevation, zoom = 1, target = HOME } = {}) {
    const az = (azimuth * Math.PI) / 180;
    const el = (elevation * Math.PI) / 180;
    orbit.target.copy(target);
    camera.position.set(
      target.x + DISTANCE * Math.cos(el) * Math.sin(az),
      target.y + DISTANCE * Math.sin(el),
      target.z + DISTANCE * Math.cos(el) * Math.cos(az),
    );
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.lookAt(orbit.target);
    orbit.update();
  }
  setView();

  const shift = new THREE.Vector3();
  function update(dt) {
    orbit.update(dt);
    // Keep the target in its box (the camera moves with it), and ease it home when zoomed out.
    shift.copy(orbit.target).clamp(TARGET_MIN, TARGET_MAX).sub(orbit.target);
    const home = THREE.MathUtils.clamp((1 - camera.zoom) / 0.3, 0, 1) * (1 - Math.exp(-6 * dt));
    shift.addScaledVector(HOME.clone().sub(orbit.target), home);
    if (shift.lengthSq() > 1e-10) {
      orbit.target.add(shift);
      camera.position.add(shift);
    }
  }

  renderHelp(ui.help, HELP);
  return { orbit, update, setView };
}
