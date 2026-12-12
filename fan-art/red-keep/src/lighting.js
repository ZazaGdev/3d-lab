// Late-afternoon light: a warm low sun from the front right that casts shadows on High (its
// shadow frustum is fitted to the island), a cool blue fill from the opposite side and a
// sky and ground hemisphere light, so the sunlit sandstone glows and the left and front
// cliffs fall into shadow. Toon shading cuts each light into flat bands.
import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(0.78, 0.55, 0.32).normalize();

export function createLighting(scene) {
  const sun = new THREE.DirectionalLight('#ffd9a6', 1.05);
  sun.position.copy(SUN_DIR).multiplyScalar(52).add(new THREE.Vector3(0, 1, 0));
  sun.target.position.set(0, 1, 0);
  sun.castShadow = true;
  sun.shadow.intensity = 0.8;
  sun.shadow.mapSize.set(2048, 2048);
  // The island, its castle and the hanging rock fit a sphere of about 21 units.
  const cam = sun.shadow.camera;
  cam.left = -21;
  cam.right = 21;
  cam.top = 21;
  cam.bottom = -21;
  cam.near = 14;
  cam.far = 98;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight('#9db8ff', 0.4);
  fill.position.set(-0.7, 0.35, -0.5).multiplyScalar(30);
  fill.target.position.set(0, 1, 0);
  scene.add(fill, fill.target);

  const hemi = new THREE.HemisphereLight('#bcd9ff', '#8a6a52', 0.6);
  scene.add(hemi);
  return { sun, fill, hemi };
}

// Only High draws the sun's shadows.
export function setShadows(lights, on) {
  lights.sun.castShadow = on;
}
