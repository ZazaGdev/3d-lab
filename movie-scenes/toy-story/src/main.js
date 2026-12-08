// Cloud bedroom: a sunlit 1990s kid's bedroom built entirely in code.
import * as THREE from 'three';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { buildToys } from './toys.js';
import { buildClutter } from './clutter.js';
import { applyAnisotropy, paintedTextures } from './textures.js';
import { applyMaterialAnisotropy, materialTextures } from './materials.js';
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
const breathe = nextFrame;

// Chrome compiles a WebGPU render pipeline made the usual way on its GPU process's main
// thread, which every tab and window shares: about 80 ms each and about 180 for this room,
// so the whole browser froze for seconds while the room started. Until the first real frame
// every render pipeline is made with three's async path instead (r187: the GPU compiles it
// off that thread and the renderer skips the object until it is ready); `settle()` waits
// for the ones asked for so far and says whether there were any.
const pending = [];
const backend = renderer.backend;
if (backend.isWebGPUBackend) {
  const createRenderPipeline = backend.createRenderPipeline.bind(backend);
  backend.createRenderPipeline = (renderObject, promises) => createRenderPipeline(renderObject, promises ?? pending);
}
async function settle() {
  let waited = false;
  while (pending.length > 0) {
    waited = true;
    await Promise.all(pending.splice(0));
  }
  return waited;
}
// Back to the usual pipelines once the room is up (a tier change builds its own as before).
function endStartup() {
  delete backend.createRenderPipeline;
}

// Main-thread time a warm-up frame aims at, the most objects it draws, and the most
// pipelines left compiling at once.
const FRAME_BUDGET_MS = 40;
const MAX_BATCH = 24;
const MAX_COMPILING = 8;

// The first render of the room in a new kind of pass (the environment capture, the
// post-processing scene pass) builds every material's shaders for it and asks for its
// pipelines, about a second of main-thread work. Drawing a few objects at a time, a frame
// apart, spreads that over short tasks: each frame takes objects until it holds as many new
// materials as fit the budget (learnt from the frame before). The full render after it finds
// everything built. Only drawables are hidden, never a light, so the lighting the shaders
// are built for stays the same. The sun's shadow map is redrawn at most once a frame per
// camera, so every batch, and the full render after the last, needs a frame of its own.
async function warmUp(render) {
  const all = [];
  scene.traverseVisible((o) => {
    const drawable = o.isMesh || o.isSprite || o.isPoints || o.isLine;
    if (drawable && !o.getObjectByProperty('isLight', true)) all.push(o);
  });
  // A throwaway lit square goes first, alone, so the pass's one-time setup (the sun's shadow
  // material, the light nodes) takes a frame of its own instead of landing on the first real
  // material: with the floor's it made a 120 ms task.
  const primer = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshStandardNodeMaterial());
  primer.castShadow = true;
  primer.receiveShadow = true;
  for (const o of all) o.visible = false;
  scene.add(primer);
  render();
  primer.visible = false;
  await nextFrame();
  const seen = new Set();
  let fits = 1;
  for (let i = 0; i < all.length; ) {
    const batch = [];
    let fresh = 0;
    while (i < all.length && batch.length < MAX_BATCH) {
      const unseen = [all[i].material].flat().filter((m) => !seen.has(m));
      if (batch.length > 0 && unseen.length > 0 && fresh + unseen.length > fits) break;
      for (const m of unseen) seen.add(m);
      fresh += unseen.length;
      batch.push(all[i++]);
    }
    for (const o of all) o.visible = false;
    // A drawable inside another one needs its parents shown too (they are built already).
    for (const o of batch) for (let p = o; p; p = p.parent) p.visible = true;
    const start = performance.now();
    render();
    const ms = performance.now() - start;
    if (fresh > 0) fits = Math.min(8, Math.max(1, Math.floor((fresh * FRAME_BUDGET_MS) / Math.max(ms, 1))));
    if (pending.length >= MAX_COMPILING) await settle();
    await nextFrame();
  }
  for (const o of all) o.visible = true;
  for (;;) {
    render();
    if (!(await settle())) break;
    await nextFrame();
  }
  scene.remove(primer);
  primer.geometry.dispose();
  primer.material.dispose();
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
// Upload the maps and painted textures (and make their mipmaps) one a frame, so the first
// capture frame below does not upload them all at once.
for (const t of [...materialTextures(), ...paintedTextures()]) {
  renderer.initTexture(t);
  await nextFrame();
}
const { sun } = createLighting(scene);
// The CC0 maps are already loaded (materials.js awaits them before any module that builds
// the room runs), so the capture sees the finished, textured room.
await captureEnvironment(renderer, scene, { warmUp, settle, async: Boolean(backend.isWebGPUBackend) });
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
endStartup();
// The warm-up frames showed only parts of the room; without this the room would fade in
// from them over the first second.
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
