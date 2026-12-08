// Cloud bedroom: a sunlit 1990s kid's bedroom built entirely in code.
import * as THREE from 'three';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { buildToys } from './toys.js';
import { buildClutter } from './clutter.js';
import { applyAnisotropy } from './textures.js';
import { applyMaterialAnisotropy } from './materials.js';
import { createControls } from './controls.js';
import { createLighting, captureEnvironment } from './lighting.js';
import { createDust } from './dust.js';
import { createPost, TIERS, TIER_LABEL } from './post.js';

// WebGPU where the browser has it; three falls back to WebGL 2 on its own otherwise.
const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
// PCF with a blur radius (set on the sun) gives the soft edges.
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('app').appendChild(renderer.domElement);
await renderer.init();
const backendName = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a2420');

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.03, 40);

// Let the browser paint (the loading chip) and handle input between the heavy build steps.
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

// The top-level objects each build step added, one list per step, for warmUp() below.
const parts = [];
let partStart = 0;
// Ends a build step: notes what it added and lets the browser paint.
function breathe() {
  parts.push(scene.children.slice(partStart));
  partStart = scene.children.length;
  return nextFrame();
}

// The first render of the room in a new kind of pass (the environment capture, the
// post-processing scene pass) builds every material's shaders and pipelines for it, about
// a second in one task. Drawing one build step's objects at a time, a frame apart, spreads
// that over short tasks, and the full render after it finds everything built. Only drawables
// are hidden, never a light, so the lighting the shaders are built for stays the same. The
// sun's shadow map is redrawn at most once a frame per camera, so every step, and the full
// render after the last, needs a frame of its own.
async function warmUp(render) {
  const steps = [...parts, scene.children.slice(partStart)].map((objects) => {
    const drawables = [];
    for (const object of objects) {
      object.traverseVisible((o) => {
        const drawable = o.isMesh || o.isSprite || o.isPoints || o.isLine;
        if (drawable && !o.getObjectByProperty('isLight', true)) drawables.push(o);
      });
    }
    return drawables;
  }).filter((drawables) => drawables.length > 0);
  const all = steps.flat();
  for (const step of steps) {
    for (const o of all) o.visible = false;
    for (const o of step) o.visible = true;
    render();
    await nextFrame();
  }
  for (const o of all) o.visible = true;
}

buildRoom(scene);
await breathe();
const colliders = buildFurniture(scene);
await breathe();
buildToys(scene);
await breathe();
// The clutter (and the bedside lamp's glow) must be in place before the environment capture.
colliders.push(...(await buildClutter(scene, breathe)));
await breathe();
applyAnisotropy(renderer);
applyMaterialAnisotropy(renderer);
const { sun } = createLighting(scene);
// The CC0 maps are already loaded (materials.js awaits them before any module that builds
// the room runs), so the capture sees the finished, textured room.
await captureEnvironment(renderer, scene, warmUp);
await breathe();
const dust = createDust(scene, sun);

const controls = createControls({
  camera,
  canvas: renderer.domElement,
  colliders,
  ui: {
    help: document.getElementById('help'),
    modeButton: document.getElementById('mode-btn'),
    lockMessage: document.getElementById('lock-msg'),
  },
});

// Quality tier (Q) and frame-rate readout (F).
const qualityChip = document.getElementById('quality');
const fpsChip = document.getElementById('fps');
// Why the tier is not the one asked for, shown after its name until the user presses Q.
let tierNote = '';

function showTier(tier) {
  qualityChip.textContent = `Quality: ${TIER_LABEL[tier]}${tierNote}`;
}

// High's SSGI, SSR and TRAA render broken on the WebGL 2 fallback (fixed grain over the
// frame, dark halos along edges, over-dense shafts), so browsers without WebGPU start on
// Medium. Q still reaches High.
const startTier = backendName === 'WebGPU' ? 'high' : 'medium';
if (startTier !== 'high') tierNote = ' (High needs WebGPU)';

const post = createPost({
  renderer,
  scene,
  camera,
  sun,
  onTierChange(tier) {
    dust.usePostTargets(tier !== 'low');
    showTier(tier);
  },
});
post.setTier(startTier);

// Dev server only (stripped from builds): a handle for headless screenshot and timing checks.
if (import.meta.env.DEV) window.__bedroom = { camera, post, renderer };

// When the page starts on High and the first three seconds of frames (after the shaders
// have compiled) average over 20 ms, drop one tier, once. Only High is ever dropped.
const WARMUP_FRAMES = 30;
const probe = { frames: 0, start: 0, sum: 0, count: 0, active: true };

function cycleTier() {
  probe.active = false;
  tierNote = '';
  post.setTier(TIERS[(TIERS.indexOf(post.tier) + 1) % TIERS.length]);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyQ') cycleTier();
  else if (e.code === 'KeyF') fpsChip.hidden = !fpsChip.hidden;
});
document.addEventListener('visibilitychange', () => {
  // A hidden tab throttles frames; measure again from scratch when it comes back.
  probe.start = 0;
  probe.sum = 0;
  probe.count = 0;
});

const readout = { frames: 0, ms: 0, since: 0 };
function updateReadout(now, dtMs) {
  readout.frames++;
  readout.ms += dtMs;
  if (now - readout.since < 500) return;
  if (!fpsChip.hidden && readout.frames > 0) {
    const ms = readout.ms / readout.frames;
    fpsChip.textContent = `${Math.round(1000 / ms)} fps · ${ms.toFixed(1)} ms · ${backendName}`;
  }
  readout.frames = 0;
  readout.ms = 0;
  readout.since = now;
}

function measureStart(now, dtMs) {
  if (!probe.active) return;
  probe.frames++;
  if (probe.frames <= WARMUP_FRAMES) return;
  if (!probe.start) {
    probe.start = now;
    return;
  }
  probe.sum += dtMs;
  probe.count++;
  if (now - probe.start < 3000) return;
  probe.active = false;
  if (probe.sum / probe.count > 20 && post.tier === 'high') {
    tierNote = ' (lowered from High: frames were slow)';
    post.setTier('medium');
  }
}

function fitToWindow() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', fitToWindow);

await breathe();
// A resize during the build steps above had no listener yet: match the window if it changed.
const drawn = renderer.getSize(new THREE.Vector2());
if (drawn.x !== window.innerWidth || drawn.y !== window.innerHeight) fitToWindow();

// Build the post chain and the materials' scene-pass shaders behind the loading chip, one
// build step at a time. Those frames show only part of the room, so the canvas stays hidden
// until the first real frame.
renderer.domElement.style.visibility = 'hidden';
await warmUp(() => post.render());
// The last warm-up frame showed only part of the room; without this the room would fade in
// from it over the first second.
post.resetHistory();

const loadingChip = document.getElementById('loading');
const timer = new THREE.Timer();
timer.connect(document);
let last = 0;
renderer.setAnimationLoop((time) => {
  timer.update(time);
  controls.update(Math.min(timer.getDelta(), 0.1));
  post.render();
  if (!loadingChip.hidden) {
    loadingChip.hidden = true;
    renderer.domElement.style.visibility = '';
  }
  if (last) {
    const dtMs = time - last;
    updateReadout(time, dtMs);
    measureStart(time, dtMs);
  }
  last = time;
});
