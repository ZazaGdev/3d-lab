// The Starry Night: Van Gogh's June 1889 painting as a place seen from one spot on the
// hillside. The painting is cut into layers at real depths; the page opens on the painting's
// own view and lets the viewer look all round.
import * as THREE from 'three';
import * as view from './view.js';
import { buildLayers, layerTextures, layerImage } from './layers.js';
import { buildSky } from './sky.js';
import { buildWorld } from './land.js';
import { paintedTextures, nextFrame } from './paint.js';
import { createControls } from './controls.js';

// The sky all round is painted in a worker (sky.js) while the page builds everything else.
// Dev only: ?coverage=1 paints the sky as a black base under white strokes and measures how
// much of the base still shows (__starry.skyCoverage, a share per cube face).
const coverage = import.meta.env.DEV && new URLSearchParams(window.location.search).has('coverage');
const skyPainted = buildSky({ coverage });

// WebGPU where the browser has it; three falls back to WebGL 2 on its own otherwise.
const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
// The painted colours reach the screen as sampled: no tone mapping, lights or shadows.
renderer.toneMapping = THREE.NoToneMapping;
document.getElementById('app').appendChild(renderer.domElement);
await renderer.init();
const backendName = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

const scene = new THREE.Scene();
// Behind everything (only ever seen if a painted part is missing): the painting's night blue.
scene.background = new THREE.Color('#1f3170');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 20000);

// The start-up as the bedroom's (from the cloud bedroom's
// start-up). Chrome compiles a WebGPU render pipeline made the usual way on its GPU process's
// main thread, which every tab and window shares, so a scene starting can stall the whole
// browser. Until the first real frame every render pipeline is made with three's async path
// instead (the GPU compiles it off that thread and the renderer skips the object until it is
// ready); `settle()` waits for the ones asked for so far and says whether there were any.
// WebGL 2 takes the same path where the browser has KHR_parallel_shader_compile: there a
// program's link otherwise blocks the page for 50-110 ms each.
const pending = [];
const backend = renderer.backend;
if (backend.isWebGPUBackend || backend.parallel) {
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
// Back to the usual pipelines once the scene is up.
function endStartup() {
  delete backend.createRenderPipeline;
}

// Main-thread time a warm-up frame aims at, the most objects it draws, and the most
// pipelines left compiling at once.
const FRAME_BUDGET_MS = 40;
const MAX_BATCH = 24;
const MAX_COMPILING = 8;

// The first render of the scene builds every material's shaders and asks for its pipelines,
// one long main-thread task. Drawing a few objects at a time, a frame apart, spreads it over
// short tasks: each frame takes objects until it holds as many new materials as fit the
// budget (learnt from the frame before). The full render after it finds everything built.
// The scene has no lights, so hiding drawables changes no shader. Culling is off while it
// runs: three builds nothing for an object outside the view, and the places all round would
// otherwise compile on the first turn toward them.
async function warmUp(render) {
  const all = [];
  scene.traverseVisible((o) => {
    if (o.isMesh || o.isSprite || o.isPoints || o.isLine) all.push(o);
  });
  const culled = all.filter((o) => o.frustumCulled);
  for (const o of culled) o.frustumCulled = false;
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
    // An outline is a child of its mesh: show the parents too (they are built already).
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
  for (const o of culled) o.frustumCulled = true;
}

const dome = await buildLayers(scene);
await nextFrame();
const images = {};
for (const name of ['hills', 'far', 'village', 'bushes']) images[name] = layerImage(name);
await buildWorld(scene, images);
const skyCube = await skyPainted;
scene.add(skyCube);
// Upload the layer images and the painted canvases (and make their mipmaps) one a frame.
for (const t of [...layerTextures(), ...paintedTextures()]) {
  renderer.initTexture(t);
  await nextFrame();
}

const controls = createControls({
  camera,
  canvas: renderer.domElement,
  ui: {
    help: document.getElementById('help'),
    backButton: document.getElementById('back-btn'),
  },
});

// Frame-rate readout (F).
const fpsChip = document.getElementById('fps');
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyF') fpsChip.hidden = !fpsChip.hidden;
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

// The lens follows the window's shape (controls set it every frame from camera.aspect).
function fitToWindow() {
  camera.aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
  controls.update(0);
}
window.addEventListener('resize', fitToWindow);

await nextFrame();
// A resize during the build steps above had no listener yet: match the window if it changed.
const drawn = renderer.getSize(new THREE.Vector2());
if (drawn.x !== window.innerWidth || drawn.y !== window.innerHeight) fitToWindow();

// Dev server only (stripped from builds): a handle for headless screenshot checks.
if (import.meta.env.DEV) window.__starry = { camera, renderer, scene, controls, view, skyCoverage: skyCube.userData.coverage };

// The sky is at infinity: its dome and cube go wherever the head sways.
function followEye() {
  dome.position.copy(camera.position);
  skyCube.position.copy(camera.position);
}

// Build the shaders and pipelines behind the loading chip, a few objects a frame. Those
// frames show only part of the scene, so the canvas stays hidden until the first full frame.
renderer.domElement.style.visibility = 'hidden';
controls.update(0);
followEye();
await warmUp(() => renderer.render(scene, camera));
endStartup();

const loadingChip = document.getElementById('loading');
const timer = new THREE.Timer();
timer.connect(document);
let last = 0;
function animate(time) {
  timer.update(time);
  controls.update(Math.min(timer.getDelta(), 0.1));
  followEye();
  renderer.render(scene, camera);
  if (!loadingChip.hidden) {
    loadingChip.hidden = true;
    renderer.domElement.style.visibility = '';
  }
  if (last) updateReadout(time, time - last);
  last = time;
}
renderer.setAnimationLoop(animate);
