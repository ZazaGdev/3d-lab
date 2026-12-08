// Late-afternoon light: a warm low sun through the window (the only shadow caster), a dim
// cool sky fill sized to the window, a low hemisphere fill, and an environment map captured
// once from the middle of the lit room for reflections and soft bounce light.
import * as THREE from 'three';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';
import { ROOM, WINDOW, SHADOW_LAYER } from './room.js';

// Sun angles. Elevation is above the horizon; azimuth is measured from the window's inward
// normal (+x) towards the front wall (+z), so the patch slants from in front of the desk
// towards the rug.
const SUN_ELEVATION = THREE.MathUtils.degToRad(38);
const SUN_AZIMUTH = THREE.MathUtils.degToRad(14);
const SUN_COLOR = '#ffc387';
const SUN_INTENSITY = 9;

// The window opening in world space (it sits in the left wall, x = -ROOM.w / 2).
export const WINDOW_WORLD = {
  x: -ROOM.w / 2,
  z0: ROOM.d / 2 - WINDOW.s1,
  z1: ROOM.d / 2 - WINDOW.s0,
  y0: WINDOW.y0,
  y1: WINDOW.y1,
};

// Unit vector the sunlight travels along (from the sun into the room).
export const SUN_DIR = new THREE.Vector3(
  Math.cos(SUN_ELEVATION) * Math.cos(SUN_AZIMUTH),
  -Math.sin(SUN_ELEVATION),
  Math.cos(SUN_ELEVATION) * Math.sin(SUN_AZIMUTH),
).normalize();

// Fits the sun's orthographic shadow camera tightly around the room plus the shadow-only
// shell, seen from the light. Anything outside the shadow camera counts as lit, so the box
// must cover the whole room or the sun would leak in.
function fitShadowCamera(sun) {
  const cam = sun.shadow.camera;
  const probe = new THREE.OrthographicCamera();
  probe.position.copy(sun.position);
  probe.lookAt(sun.target.position);
  probe.updateMatrixWorld(true);
  const toLight = probe.matrixWorldInverse;
  const m = 0.55; // the shell reaches 0.31 m past the walls and 0.5 m past the corners
  const box = new THREE.Box3(
    new THREE.Vector3(-ROOM.w / 2 - m, -0.25, -ROOM.d / 2 - m),
    new THREE.Vector3(ROOM.w / 2 + m, ROOM.h + 0.45, ROOM.d / 2 + m),
  );
  const inner = new THREE.Box3(
    new THREE.Vector3(-ROOM.w / 2, 0, -ROOM.d / 2),
    new THREE.Vector3(ROOM.w / 2, ROOM.h, ROOM.d / 2),
  );
  const xy = new THREE.Box2();
  const zRange = [Infinity, -Infinity];
  const p = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    // Sideways bounds from the room itself (a little margin for filtering), depth bounds
    // from the room plus the shell so every caster between the sun and the room is drawn.
    p.set(i & 1 ? inner.max.x : inner.min.x, i & 2 ? inner.max.y : inner.min.y, i & 4 ? inner.max.z : inner.min.z);
    p.applyMatrix4(toLight);
    xy.expandByPoint(new THREE.Vector2(p.x, p.y));
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    p.applyMatrix4(toLight);
    zRange[0] = Math.min(zRange[0], -p.z);
    zRange[1] = Math.max(zRange[1], -p.z);
  }
  const pad = 0.08;
  cam.left = xy.min.x - pad;
  cam.right = xy.max.x + pad;
  cam.bottom = xy.min.y - pad;
  cam.top = xy.max.y + pad;
  cam.near = Math.max(0.05, zRange[0] - 0.05);
  cam.far = zRange[1] + 0.05;
  cam.updateProjectionMatrix();
}

export function createLighting(scene) {
  // Sun: aimed at the middle of the window, placed a few metres outside along the beam.
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  const aim = new THREE.Vector3(WINDOW_WORLD.x, (WINDOW_WORLD.y0 + WINDOW_WORLD.y1) / 2, (WINDOW_WORLD.z0 + WINDOW_WORLD.z1) / 2);
  sun.target.position.copy(aim);
  sun.position.copy(aim).addScaledVector(SUN_DIR, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.012;
  // PCF radius in shadow-map texels: softens the edge like the sun's real penumbra.
  sun.shadow.radius = 6;
  // The shadow camera also sees the room's shadow-only shell (see room.js).
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  scene.add(sun, sun.target);
  sun.updateMatrixWorld(true);
  sun.target.updateMatrixWorld(true);
  fitShadowCamera(sun);

  // Cool, dim sky light coming in through the whole window.
  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());
  const sky = new THREE.RectAreaLight('#bcd4f2', 2.4, WINDOW_WORLD.z1 - WINDOW_WORLD.z0, WINDOW_WORLD.y1 - WINDOW_WORLD.y0);
  sky.position.set(WINDOW_WORLD.x + 0.01, (WINDOW_WORLD.y0 + WINDOW_WORLD.y1) / 2, (WINDOW_WORLD.z0 + WINDOW_WORLD.z1) / 2);
  sky.lookAt(sky.position.x + 1, sky.position.y, sky.position.z);
  scene.add(sky);

  // Low fill: cool from above, warm from the sunlit floor.
  const hemi = new THREE.HemisphereLight('#c9d8ec', '#c79a6a', 0.45);
  scene.add(hemi);

  return { sun, sky, hemi };
}

// Renders the lit room once into a cube map from the middle of the room and uses it as the
// environment: the floor and glossy things reflect the real window and walls, and every
// material picks up a soft, room-coloured bounce. `startup`, when given, holds main.js's
// `warmUp(render)`, run first with the capture's render so the capture's shaders and
// pipelines are built in small steps before the one real capture, and `settle()`, which
// waits for the pipelines compiling in the background.
export async function captureEnvironment(renderer, scene, startup = null, intensity = 0.55) {
  const target = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cubeCamera = new THREE.CubeCamera(0.05, 20, target);
  cubeCamera.position.set(0, 1.3, 0.3);
  scene.add(cubeCamera);
  const render = () => cubeCamera.update(renderer, scene);
  if (startup) await startup.warmUp(render);
  render();
  scene.remove(cubeCamera);
  const pmrem = new THREE.PMREMGenerator(renderer);
  if (startup?.async) {
    // While pipelines compile in the background a first prefilter only asks for its own
    // (on WebGPU it draws nothing); it is thrown away once they are ready. WebGL 2 builds
    // its programs as it draws, so it skips this.
    pmrem.fromCubemap(target.texture).dispose();
    await startup.settle();
  }
  const env = pmrem.fromCubemap(target.texture);
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = intensity;
  return env;
}
