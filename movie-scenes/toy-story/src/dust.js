// Dust specks drifting in the sunbeam. They are spread through the beam's volume (the window
// opening pushed along the sun direction down to the floor) and each one tests the sun's
// shadow map, so only specks actually in sunlight shine; the rest are nearly invisible.
import * as THREE from 'three';
import {
  float,
  vec3,
  vec4,
  time,
  uv,
  sin,
  fract,
  mix,
  mrt,
  smoothstep,
  varying,
  texture,
  lightShadowMatrix,
  instancedBufferAttribute,
} from 'three/tsl';
import { SUN_DIR, WINDOW_WORLD } from './lighting.js';
import { seeded } from './textures.js';

const COUNT = 420;
// How far past the window edges specks are spread (as a fraction of the window size), so
// they can drift in and out of the beam rather than pop at its edges.
const MARGIN = 0.14;
const SPAN = 1 + 2 * MARGIN;

export function createDust(scene, sun) {
  if (!sun.shadow.map) throw new Error('createDust needs the sun shadow map: render once first.');
  const rand = seeded(4417);
  const a = new Float32Array(COUNT * 4); // across the window, up the window, along the beam, phase
  const b = new Float32Array(COUNT * 4); // size, twinkle rate, drift across, drift up (m/s)
  for (let i = 0; i < COUNT; i++) {
    a.set([rand(), rand(), rand(), rand()], i * 4);
    b.set([
      0.0035 + rand() * 0.004,
      0.6 + rand() * 1.6,
      (rand() - 0.5) * 0.012,
      (rand() - 0.62) * 0.01,
    ], i * 4);
  }
  const seedA = instancedBufferAttribute(new THREE.InstancedBufferAttribute(a, 4));
  const seedB = instancedBufferAttribute(new THREE.InstancedBufferAttribute(b, 4));

  const W = WINDOW_WORLD.z1 - WINDOW_WORLD.z0;
  const H = WINDOW_WORLD.y1 - WINDOW_WORLD.y0;
  const phase = seedA.w.mul(6.2832);
  // Slow wandering plus a steady drift, wrapped round the spread volume.
  const driftU = sin(time.mul(0.11).add(phase)).mul(0.035).add(time.mul(seedB.z)).div(W);
  const driftV = sin(time.mul(0.083).add(phase.mul(1.7))).mul(0.03).add(time.mul(seedB.w)).div(H);
  const u = fract(seedA.x.add(driftU.div(SPAN))).mul(SPAN).sub(MARGIN);
  const v = fract(seedA.y.add(driftV.div(SPAN))).mul(SPAN).sub(MARGIN);
  const f = fract(seedA.z.add(time.mul(0.0035)));
  // Point in the window plane, then along the sun direction down to the floor.
  const y = v.mul(H).add(WINDOW_WORLD.y0);
  const z = u.mul(W).add(WINDOW_WORLD.z0);
  const reach = y.sub(0.02).div(-SUN_DIR.y).sub(0.04);
  const w = f.mul(reach).add(0.04);
  const centre = vec3(
    w.mul(SUN_DIR.x).add(WINDOW_WORLD.x),
    w.mul(SUN_DIR.y).add(y),
    w.mul(SUN_DIR.z).add(z),
  );
  // Fade at both ends of the beam so the wrap is never seen, and let each speck twinkle as
  // it turns in the light.
  const ends = smoothstep(0, 0.06, f).mul(float(1).sub(smoothstep(0.9, 1, f)));
  const twinkle = sin(time.mul(seedB.y).add(phase.mul(3))).mul(0.4).add(0.6);
  const vCentre = varying(centre, 'vDustCentre');
  const vGlow = varying(ends.mul(twinkle), 'vDustGlow');

  // In sunlight or not: the same shadow-map test the light-shaft pass uses, without
  // branching so the comparison sample stays in uniform control flow.
  const shadowPos = lightShadowMatrix(sun).mul(vec4(vCentre, 1));
  const coord = shadowPos.xyz.div(shadowPos.w);
  const sc = vec3(coord.x, coord.y.oneMinus(), coord.z);
  const inside = sc.x.greaterThanEqual(0).and(sc.x.lessThanEqual(1))
    .and(sc.y.greaterThanEqual(0)).and(sc.y.lessThanEqual(1))
    .and(sc.z.greaterThanEqual(0)).and(sc.z.lessThanEqual(1));
  const lit = texture(sun.shadow.map.depthTexture, sc.xy.clamp(0, 1)).compare(sc.z.clamp(0, 1)).r;
  const sunlit = inside.select(lit, float(0));

  const material = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  material.positionNode = centre;
  material.scaleNode = seedB.x;
  material.colorNode = vec4(new THREE.Color('#ffd2a1').multiplyScalar(2.6), 1);
  const disc = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1);
  material.opacityNode = disc.mul(disc).mul(vGlow).mul(mix(0.025, 1, sunlit));
  // In the post-processing pass, write nothing but colour: the other MRT targets (normals,
  // velocity and so on) blend additively with zero, so the surfaces behind keep theirs.
  const mrtOverride = mrt({ diffuseColor: vec4(0), normal: vec4(0), velocity: vec4(0) });

  const dust = new THREE.Sprite(material);
  dust.count = COUNT;
  dust.frustumCulled = false;
  dust.name = 'dust';
  scene.add(dust);

  return {
    object: dust,
    // A material-level MRT needs a multi-target pass; the plain Low-tier render has none.
    usePostTargets(on) {
      material.mrtNode = on ? mrtOverride : null;
      material.needsUpdate = true;
    },
  };
}
