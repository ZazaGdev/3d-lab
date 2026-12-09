// Night in the garage: two warm bare bulbs (the first casts shadows on High), a green glow
// from the workbench's beakers and screens, a cyan glow from the big machine's portholes, a
// dim blue night coming in through the door windows and a low fill so the corners never go
// black. The glows pulse gently. Toon shading cuts each light into flat bands.
import * as THREE from 'three';
import { float, step } from 'three/tsl';
import { GARAGE, BULBS } from './garage.js';
import { PAL, glow, gradientMap } from './palette.js';

// Where the bench's and the machine's glows leave them; bench.js and machine.js place their
// glowing parts around these.
export const GREEN_GLOW = new THREE.Vector3(-0.15, 1.15, -2.7);
export const CYAN_GLOW = new THREE.Vector3(1.55, 1.05, -0.55);

const GREEN_BASE = 0.7;
const CYAN_BASE = 0.8;

// The glow materials every glowing part shares, so one pulse drives them all.
export const greenGlow = () => glow(PAL.green, PAL.green, 1);
export const cyanGlow = () => glow(PAL.cyan, PAL.cyan, 1);

// A point light that falls off in two hard rings instead of a smooth fade: full strength
// out to 55% of its reach, half strength out to its reach, nothing past it. Toon steps on a
// soft fade would leave a blurred disc on the walls; this keeps the glows pixel-flat.
class SteppedPointLightNode extends THREE.PointLightNode {
  setupDirect(builder) {
    const v = this.getLightVector(builder);
    const k = v.length().div(this.cutoffDistanceNode);
    const a = float(1).sub(step(0.55, k).mul(0.5)).sub(step(1, k).mul(0.5));
    return { lightDirection: v.normalize(), lightColor: this.colorNode.mul(a) };
  }
}
class SteppedPointLight extends THREE.PointLight {}
SteppedPointLight.registerNode(SteppedPointLightNode);

export function createLighting(scene) {
  const bulbs = BULBS.map((p, i) => {
    // No distance falloff (decay 0): the light on a surface then depends only on its angle
    // to the bulb, which the gradient map cuts into flat bands instead of a smooth fade.
    const light = new THREE.PointLight('#ffd9a0', i === 0 ? 1.15 : 0.8, 0, 0);
    light.position.copy(p);
    if (i === 0) {
      light.castShadow = true;
      light.shadow.intensity = 0.7;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.002;
      light.shadow.normalBias = 0.02;
      light.shadow.camera.near = 0.1;
      light.shadow.camera.far = 9;
    }
    scene.add(light);
    return light;
  });

  // The coloured glows: short reach, so they tint only what is near the bench and machine.
  // Stepped falloff: two flat rings of tint, then nothing.
  const green = new SteppedPointLight(PAL.green, GREEN_BASE, 2.4, 0);
  green.position.copy(GREEN_GLOW);
  const cyan = new SteppedPointLight(PAL.cyan, CYAN_BASE, 2.6, 0);
  cyan.position.copy(CYAN_GLOW);
  scene.add(green, cyan);

  // Night blue from outside the door, slanting in and down across the floor.
  const night = new THREE.DirectionalLight('#6a78c8', 0.45);
  night.position.set(-0.8, 2.6, GARAGE.max.z + 3);
  night.target.position.set(0, 0, -1);
  scene.add(night, night.target);

  // Low fill: cool from above, warm from the floor.
  const fill = new THREE.HemisphereLight('#7b86c0', '#8a6a52', 0.55);
  scene.add(fill);

  return { bulbs, green, cyan, night, fill };
}

// Blinking parts (the machine's LEDs, the screen cursor): each has its own glowing material,
// switched on and off through `emissiveIntensity` only, so blinking never builds a shader.
const blinkers = [];
export function blinker(color, period, phase = 0, duty = 0.5) {
  const m = new THREE.MeshToonNodeMaterial({ color, emissive: color, gradientMap });
  m.name = `blink-${blinkers.length}`;
  blinkers.push({ m, period, phase, duty });
  return m;
}

// Things that turn on their own (the fan's blades): [object, radians per second].
const spinners = [];
export function spin(object, speed) {
  spinners.push([object, speed]);
}

let lastT = 0;

// The glows breathe slowly, a little out of step with each other; LEDs blink; the fan turns.
export function updateLights(lights, t) {
  const g = 1 + 0.12 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 4.3 + 0.7);
  const c = 1 + 0.14 * Math.sin(t * 1.1 + 2.0) + 0.05 * Math.sin(t * 3.1);
  lights.green.intensity = GREEN_BASE * g;
  lights.cyan.intensity = CYAN_BASE * c;
  greenGlow().emissiveIntensity = 0.85 + 0.15 * g;
  cyanGlow().emissiveIntensity = 0.85 + 0.15 * c;
  for (const b of blinkers) b.m.emissiveIntensity = (t / b.period + b.phase) % 1 < b.duty ? 1.1 : 0.05;
  const dt = Math.min(Math.max(t - lastT, 0), 0.1);
  lastT = t;
  for (const [o, speed] of spinners) o.rotation.z += speed * dt;
}

// Only High draws the bulb's shadows.
export function setShadows(lights, on) {
  lights.bulbs[0].castShadow = on;
}
