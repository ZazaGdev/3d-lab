// Post-processing per quality tier, wired as in the three.js r187 examples
// webgpu_postprocessing_ssgi, webgpu_postprocessing_ssr and webgpu_postprocessing_godrays.
//   High:   SSGI (bounce light + AO), SSR, full-resolution light shafts, TRAA, bloom, vignette.
//   Medium: GTAO instead of SSGI, no SSR, half-resolution light shafts, TRAA, bloom, vignette.
//   Low:    a plain render with MSAA; tone mapping only.
import * as THREE from 'three';
import {
  pass,
  mrt,
  output,
  normalView,
  diffuseColor,
  velocity,
  metalness,
  roughness,
  clearcoat,
  clearcoatRoughness,
  vec2,
  vec4,
  float,
  int,
  uniform,
  sample,
  packNormalToRGB,
  unpackRGBToNormal,
  convertToTexture,
  screenUV,
  add,
  max,
  mix,
  smoothstep,
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import GodraysNode from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { depthAwareBlend } from 'three/addons/tsl/display/depthAwareBlend.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';

export const TIERS = ['high', 'medium', 'low'];
export const TIER_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

// How strongly a surface shows screen-space reflections, written into the scene pass so
// SSR needs no per-material setup: metals fully, a clear-coated (varnished) surface by its
// coat, and glossy paint or plastic a little. SSR adds its own grazing-angle falloff.
// Unlit materials would read as glossy here, so the scene keeps them out of view.
const reflectWeight = max(metalness, max(clearcoat.mul(0.6), float(1).sub(smoothstep(0.2, 0.65, roughness)).mul(0.2)));
const reflectRoughness = mix(roughness, clearcoatRoughness, clearcoat.clamp());

// MRT outputs other than the colour normally skip blending. Let them follow the material's
// blending instead, so transparent things (window glass, dust) do not overwrite the normals
// and other data of the surfaces behind them; opaque materials are unaffected.
function sceneMRT(outputs) {
  const node = mrt(outputs);
  for (const name of Object.keys(outputs)) {
    if (name !== 'output') node.setBlendMode(name, new THREE.BlendMode(THREE.MaterialBlending));
  }
  return node;
}

// GodraysNode as shipped in three r187, with two fixes that matter at room scale.
// 1. It works out each pixel's world position as a vec4 (w = 1) and then measures it against
//    the light's box with dot(vec4, vec3), which TSL widens to vec4(normal, 1): every
//    distance comes out 1 m too large. Surfaces within a metre of a box face count as
//    outside, and the clip meant to shorten their rays pushes the ray end out to that face,
//    through the wall and the shadow shell into open sun, which lights large false slabs on
//    the sun-side walls and the ceiling. Here the world position is a plain vec3 variable.
// 2. It builds the box planes with the WebGL depth range, which on WebGPU puts the near face
//    a whole box depth further towards the sun. Here they follow the shadow camera.
// Both rely on GodraysNode's private fields; recheck them if three is upgraded past r187.
const _frustum = new THREE.Frustum();
class RoomGodraysNode extends GodraysNode {
  constructor(depthNode, camera, light) {
    super(depthNode, camera, light);
    const matrixWorld = uniform(camera.matrixWorld);
    this._cameraMatrixWorld = { mul: (viewPosition) => matrixWorld.mul(vec4(viewPosition, 1)).xyz.toVar() };
  }

  _updateLightParams() {
    if (!this._light.isDirectionalLight) return super._updateLightParams();
    const cam = this._light.shadow.camera;
    const m = this._premultipliedLightCameraMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(m, cam.coordinateSystem, cam.reversedDepth);
    _frustum.planes.forEach((plane, i) => {
      this._fNormals.array[i].copy(plane.normal).negate();
      this._fConstants.array[i] = -plane.constant;
    });
  }
}

// Volumetric light shafts from the sun's shadow map, softened with a bilateral blur and
// composited with depthAwareBlend so they do not leak over the edges of nearer objects.
function lightShafts(baseTexture, depth, camera, sun, resolutionScale) {
  const rays = new RoomGodraysNode(depth, camera, sun);
  rays.resolutionScale = resolutionScale;
  rays.raymarchSteps.value = 48;
  // The node is tuned for scenes about a hundred times larger; the room is in metres.
  rays.density.value = 22;
  rays.maxDensity.value = 0.3;
  rays.distanceAttenuation.value = 0.25;
  const blurred = bilateralBlur(rays.getTextureNode());
  const blendColor = uniform(new THREE.Color('#ffc387').multiplyScalar(1.35));
  return depthAwareBlend(baseTexture, blurred.getTextureNode(), depth, camera, {
    blendColor,
    edgeRadius: uniform(int(2)),
    edgeStrength: uniform(float(2)),
  });
}

// Bloom on the anti-aliased image (so it does not flicker), then a faint vignette.
function finish(node) {
  const glow = bloom(node, 0.32, 0.45, 1.15);
  const d = screenUV.sub(0.5).mul(vec2(1.2, 1)).length();
  const vignette = float(1).sub(smoothstep(0.42, 0.95, d).mul(0.22));
  return vec4(node.rgb.add(glow.rgb).mul(vignette), 1);
}

function normalSampler(scenePass) {
  const normalTexture = scenePass.getTextureNode('normal');
  scenePass.getTexture('normal').type = THREE.UnsignedByteType;
  return sample((uv) => unpackRGBToNormal(normalTexture.sample(uv).rgb));
}

function buildHigh({ scene, camera, sun }) {
  const scenePass = pass(scene, camera, { samples: 0 });
  // WebGPU allows 32 bytes of colour targets per pixel by default and an 8-bit RGBA target
  // counts as 8, so the SSR inputs ride in the spare alpha channels instead of a fifth
  // target: reflection strength with the normal, reflection roughness with the albedo.
  scenePass.setMRT(sceneMRT({
    output,
    diffuseColor: vec4(diffuseColor.rgb, reflectRoughness),
    normal: vec4(packNormalToRGB(normalView), reflectWeight),
    velocity,
  }));
  const color = scenePass.getTextureNode('output');
  const diffuse = scenePass.getTextureNode('diffuseColor');
  const depth = scenePass.getTextureNode('depth');
  const vel = scenePass.getTextureNode('velocity');
  scenePass.getTexture('diffuseColor').type = THREE.UnsignedByteType;
  const sceneNormal = normalSampler(scenePass);
  const normalData = scenePass.getTextureNode('normal');

  // Bounce light and ambient occlusion (radius and thickness in metres).
  const gi = ssgi(color, depth, sceneNormal, camera);
  gi.sliceCount.value = 2;
  gi.stepCount.value = 8;
  gi.radius.value = 1.6;
  gi.thickness.value = 0.3;
  gi.expFactor.value = 2;
  gi.aoIntensity.value = 1.1;
  gi.giIntensity.value = 4;
  const aoNode = gi.getAONode();
  const giNode = gi.getGINode();
  const lit = vec4(add(color.rgb.mul(aoNode), diffuse.rgb.mul(giNode.rgb)), color.a);

  // Reflections; SSR outputs premultiplied colour, so it is added.
  const reflections = ssr(color, depth, sceneNormal, {
    metalnessNode: normalData.a,
    roughnessNode: diffuse.a,
    camera,
  });
  reflections.maxDistance.value = 1.6;
  reflections.thickness.value = 0.04;
  reflections.quality.value = 0.5;
  const withReflections = lit.add(vec4(reflections.rgb, 0));

  const shafts = lightShafts(convertToTexture(withReflections), depth, camera, sun, 1);
  const aa = traa(shafts, depth, vel, camera);
  return { node: finish(aa), aa };
}

function buildMedium({ scene, camera, sun }) {
  const scenePass = pass(scene, camera, { samples: 0 });
  scenePass.setMRT(sceneMRT({ output, normal: packNormalToRGB(normalView), velocity }));
  const color = scenePass.getTextureNode('output');
  const depth = scenePass.getTextureNode('depth');
  const vel = scenePass.getTextureNode('velocity');
  const sceneNormal = normalSampler(scenePass);

  const occlusion = ao(depth, sceneNormal, camera);
  occlusion.resolutionScale = 0.5;
  occlusion.useTemporalFiltering = true;
  occlusion.radius.value = 0.35;
  occlusion.samples.value = 12;
  const lit = vec4(color.rgb.mul(occlusion.getTextureNode().sample(screenUV).r), color.a);

  const shafts = lightShafts(convertToTexture(lit), depth, camera, sun, 0.5);
  const aa = traa(shafts, depth, vel, camera);
  return { node: finish(aa), aa };
}

const BUILDERS = { high: buildHigh, medium: buildMedium };

// Returns the renderer for every tier. Pipelines are built the first time a tier is used.
export function createPost({ renderer, scene, camera, sun, onTierChange = () => {} }) {
  const pipelines = {};
  const history = {};
  let tier = null;

  function setTier(next) {
    if (next === tier) return;
    tier = next;
    // The post chains are costly per pixel, so they run at one device pixel per CSS pixel.
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(tier === 'low' ? Math.min(dpr, 2) : Math.min(dpr, 1));
    if (tier !== 'low' && !pipelines[tier]) {
      const pipeline = new THREE.RenderPipeline(renderer);
      const { node, aa } = BUILDERS[tier]({ scene, camera, sun });
      pipeline.outputNode = node;
      pipelines[tier] = pipeline;
      history[tier] = aa;
    }
    onTierChange(tier);
  }

  function render() {
    if (tier === 'low') renderer.render(scene, camera);
    else pipelines[tier].render();
  }

  // Drops the anti-aliasing history, so the next frame starts it afresh from its own image
  // (TRAA restarts when the history size differs) instead of blending in older frames.
  function resetHistory() {
    history[tier]?.setSize(1, 1);
  }

  return {
    setTier,
    render,
    resetHistory,
    get tier() {
      return tier;
    },
  };
}
