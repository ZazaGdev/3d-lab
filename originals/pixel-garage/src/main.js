// Pixel garage lab: a cute, walkable pixel-art inventor's garage at night, our own design.
// The scene renders at a fraction of the screen's resolution through the pixelation pass,
// whose depth and normal edges draw the pixel outlines.
import * as THREE from 'three';
import { pixelationPass } from './pixelpass.js';
import { buildGarage, walkBounds } from './garage.js';
import { PAL, gradientMap } from './palette.js';
import { pixelTextures } from './pixels.js';
import { createLighting, setShadows, updateLights } from './lighting.js';
import { buildCar } from './car.js';
import { buildBench } from './bench.js';
import { buildMachine } from './machine.js';
import { buildClutter } from './clutter.js';
import { createControls } from './controls.js';

// WebGPU where the browser has it; three falls back to WebGL 2 on its own otherwise.
// `?webgl` in the address forces the WebGL 2 backend (for checking the fallback).
const forceWebGL = new URLSearchParams(window.location.search).has('webgl');
// No antialiasing: the pass's nearest-filtered pixels are the look.
const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL });
// One canvas pixel per CSS pixel on every tier: the pass makes the pixels chunky anyway, and
// `image-rendering: pixelated` keeps them crisp on high-density screens.
renderer.setPixelRatio(1);
// Flat palette colours: no tone mapping squeezing them.
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('app').appendChild(renderer.domElement);
await renderer.init();
const backendName = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.ink);

// A near plane well away from the eye spreads the depth buffer over the room, so the pass
// finds depth edges (its outlines) at room distances, not only right in front of the eye.
const VFOV = 70;
const MIN_HFOV = 62;
const camera = new THREE.PerspectiveCamera(VFOV, window.innerWidth / window.innerHeight, 0.12, 30);

// Let the browser paint (the loading chip) and handle input between the heavy build steps.
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const breathe = nextFrame;

// Chrome compiles a WebGPU render pipeline made the usual way on its GPU process's main
// thread, which every tab and window shares, so a room starting up froze the whole browser.
// Until the first real frame every render pipeline is made with three's async path instead
// (the GPU compiles it off that thread and the renderer skips the object until it is
// ready); `settle()` waits for the ones asked for so far and says whether there were any.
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

// The first render through the pixelation pipeline builds every material's shaders and asks
// for its pipelines. Drawing a few objects at a time, a frame apart, spreads that over short
// tasks: each frame takes objects until it holds as many new materials as fit the budget
// (learnt from the frame before). The full render after it finds everything built. Only
// drawables are hidden, never a light, so the lighting the shaders are built for stays the
// same. The bulb's shadow map is redrawn at most once a frame, so every batch needs a frame
// of its own. Frustum culling is off while it runs, so what the start camera cannot see is
// built too, and the first turn of the head compiles nothing.
async function warmUp(render) {
  const all = [];
  scene.traverseVisible((o) => {
    const drawable = o.isMesh || o.isSprite || o.isPoints || o.isLine;
    if (drawable && !o.getObjectByProperty('isLight', true)) all.push(o);
  });
  const culled = all.map((o) => o.frustumCulled);
  for (const o of all) o.frustumCulled = false;
  // A throwaway lit toon square goes first, alone, so the pass's one-time setup (the shadow
  // material, the light nodes, the pass's own material) takes a frame of its own.
  const primer = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshToonNodeMaterial({ gradientMap }));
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
  all.forEach((o, i) => {
    o.frustumCulled = culled[i];
  });
  scene.remove(primer);
  primer.geometry.dispose();
  primer.material.dispose();
}

// Walk collision: the walls (from the garage's bounds), plus every collider the makers add.
const colliders = [];
buildGarage(scene);
await breathe();
for (const build of [buildCar, buildBench, buildMachine, buildClutter]) {
  colliders.push(...build(scene));
  await breathe();
}

const lights = createLighting(scene);

// Upload the pixel textures one a frame, so the first warm-up frame does not do them all.
for (const t of new Set([gradientMap, ...pixelTextures()])) {
  renderer.initTexture(t);
  await nextFrame();
}

const controls = createControls({
  camera,
  canvas: renderer.domElement,
  bounds: walkBounds(),
  colliders,
  ui: {
    help: document.getElementById('help'),
    modeButton: document.getElementById('mode-btn'),
    lockMessage: document.getElementById('lock-msg'),
  },
});

// The pixel look: the scene drawn into a render target `pixelSize` times smaller than the
// canvas, scaled back up with nearest filtering, darkened where depth jumps and lightened
// along creases where the normals turn.
const NORMAL_EDGE = 0.35;
const DEPTH_EDGE = 0.7;
const pass = pixelationPass(scene, camera, 4, NORMAL_EDGE, DEPTH_EDGE);
const pipeline = new THREE.RenderPipeline(renderer);
pipeline.outputNode = pass;

// Quality tiers. High: 4 px pixels and the bulb's shadows. Low: 5 px pixels, no shadows.
// Narrow screens (phones) take one size smaller so the room still has enough pixels.
const TIERS = ['high', 'low'];
const TIER_LABEL = { high: 'High', low: 'Low' };
const PIXEL_SIZE = { high: 4, low: 5 };
let tier = null;
const qualityChip = document.getElementById('quality');
const fpsChip = document.getElementById('fps');
// Why the tier is not the one asked for, shown after its name until the user presses Q.
let tierNote = '';

function pixelSize() {
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 600;
  return PIXEL_SIZE[tier ?? 'high'] - (narrow ? 1 : 0);
}

// The canvas is cut to whole render pixels, so every pixel is the same size on screen (a
// remainder would stretch the last row and column), and centred by the page's layout.
function fitToWindow() {
  const size = pixelSize();
  const w = Math.max(size, Math.floor(window.innerWidth / size) * size);
  const h = Math.max(size, Math.floor(window.innerHeight / size) * size);
  pass.pixelSize = size;
  camera.aspect = w / h;
  // A portrait screen keeps at least MIN_HFOV across, so the walk view shows the room, not
  // mostly ceiling; landscape screens keep the usual vertical field of view.
  const minVertical = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(MIN_HFOV / 2)) / camera.aspect));
  camera.fov = Math.max(VFOV, minVertical);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function setTier(next) {
  if (next === tier) return;
  tier = next;
  setShadows(lights, tier === 'high');
  fitToWindow();
  qualityChip.textContent = `Quality: ${TIER_LABEL[tier]}${tierNote}`;
}
setTier('high');

// Dev server only (stripped from builds): a handle for headless screenshot checks.
if (import.meta.env.DEV) window.__garage = { camera, controls, renderer, scene, setTier, lights, colliders, pass };

// When the first three seconds of frames (after warm-up) average over 20 ms, drop from High
// to Low, once.
const WARMUP_FRAMES = 30;
const probe = { frames: 0, start: 0, sum: 0, count: 0, active: true };

function cycleTier() {
  probe.active = false;
  tierNote = '';
  setTier(TIERS[(TIERS.indexOf(tier) + 1) % TIERS.length]);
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
  if (probe.sum / probe.count > 20 && tier === 'high') {
    tierNote = ' (lowered from High: frames were slow)';
    setTier('low');
  }
}

window.addEventListener('resize', fitToWindow);

await breathe();
// A resize during the build steps above had no listener yet: match the window again.
fitToWindow();

// Build the materials' shaders and pipelines behind the loading chip, a few at a time.
// Those frames show only part of the room, so the canvas stays hidden until the first
// real frame.
renderer.domElement.style.visibility = 'hidden';
await warmUp(() => pipeline.render());
endStartup();

const loadingChip = document.getElementById('loading');
const timer = new THREE.Timer();
timer.connect(document);
let last = 0;
function animate(time) {
  timer.update(time);
  controls.update(Math.min(timer.getDelta(), 0.1));
  updateLights(lights, timer.getElapsed());
  pipeline.render();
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
}
renderer.setAnimationLoop(animate);
