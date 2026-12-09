// Bedroom in Arles: Van Gogh's 1888 painting of his bedroom as a room to walk in, built in
// code in the painting's look (flat tints, brush strokes, dark contours, no cast shadows).
import * as THREE from 'three';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { buildObjects, OBJECT_DECOR } from './objects.js';
import { buildPictures, PICTURE_DECOR } from './pictures.js';
import { applyAnisotropy, paintedTextures } from './paint.js';
import { createControls } from './controls.js';

// WebGPU where the browser has it; three falls back to WebGL 2 on its own otherwise.
const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
// The painted colours reach the screen as sampled: no tone mapping, lights or shadows.
renderer.toneMapping = THREE.NoToneMapping;
document.getElementById('app').appendChild(renderer.domElement);
await renderer.init();
const backendName = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1d2733');

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.03, 40);

// Let the browser paint (the loading chip) and handle input between the build steps.
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

// The cloud bedroom's start-up. Chrome compiles a WebGPU render pipeline made the
// usual way on its GPU process's main thread, which every tab and window shares, so a room
// starting can stall the whole browser. Until the first real frame every render pipeline is
// made with three's async path instead (r187: the GPU compiles it off that thread and the
// renderer skips the object until it is ready); `settle()` waits for the ones asked for so
// far and says whether there were any.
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
// Back to the usual pipelines once the room is up.
function endStartup() {
  delete backend.createRenderPipeline;
}

// Main-thread time a warm-up frame aims at, the most objects it draws, and the most
// pipelines left compiling at once.
const FRAME_BUDGET_MS = 40;
const MAX_BATCH = 24;
const MAX_COMPILING = 8;

// The first render of the room builds every material's shaders and asks for its pipelines,
// one long main-thread task. Drawing a few objects at a time, a frame apart, spreads it over
// short tasks: each frame takes objects until it holds as many new materials as fit the
// budget (learnt from the frame before). The full render after it finds everything built.
// The room has no lights, so hiding drawables changes no shader.
async function warmUp(render) {
  const all = [];
  scene.traverseVisible((o) => {
    if (o.isMesh || o.isSprite || o.isPoints || o.isLine) all.push(o);
  });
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
}

const colliders = await buildRoom(scene, nextFrame, [OBJECT_DECOR, PICTURE_DECOR]);
await nextFrame();
colliders.push(...buildFurniture(scene));
await nextFrame();
buildObjects(scene);
await nextFrame();
await buildPictures(scene);
await nextFrame();
applyAnisotropy(renderer);
// Upload the painted textures (and make their mipmaps) one a frame.
for (const t of paintedTextures()) {
  renderer.initTexture(t);
  await nextFrame();
}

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

// On a window narrower than the painting (a phone held upright) the painting's view is drawn
// letterboxed: a centred band of the painting's shape, the page colour above and below, so
// the whole picture shows. The first look, step or drag leaves the painting's view and the
// room fills the screen again.
const PAINTING_ASPECT = 91.3 / 72.4;
let layoutKey = null;
function frameLayout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const letterbox = controls.paintingView && w / h < PAINTING_ASPECT;
  const key = letterbox ? 'band' : 'full';
  if (key === layoutKey) return;
  layoutKey = key;
  if (letterbox) {
    const bh = Math.round(w / PAINTING_ASPECT);
    const y = Math.floor((h - bh) / 2);
    renderer.setViewport(0, y, w, bh);
    renderer.setScissor(0, y, w, bh);
    renderer.setScissorTest(true);
    camera.aspect = PAINTING_ASPECT;
  } else {
    renderer.setViewport(0, 0, w, h);
    renderer.setScissorTest(false);
    camera.aspect = w / h;
  }
  camera.updateProjectionMatrix();
}

function fitToWindow() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutKey = null;
  frameLayout();
}
window.addEventListener('resize', fitToWindow);

await nextFrame();
// A resize during the build steps above had no listener yet: match the window if it changed.
const drawn = renderer.getSize(new THREE.Vector2());
if (drawn.x !== window.innerWidth || drawn.y !== window.innerHeight) fitToWindow();
else frameLayout();

// Dev server only (stripped from builds): a handle for headless screenshot checks.
if (import.meta.env.DEV) window.__arles = { camera, renderer, scene, controls };

// Build the shaders and pipelines behind the loading chip, a few objects a frame. Those
// frames show only part of the room, so the canvas stays hidden until the first full frame.
renderer.domElement.style.visibility = 'hidden';
await warmUp(() => renderer.render(scene, camera));
endStartup();

const loadingChip = document.getElementById('loading');
const timer = new THREE.Timer();
timer.connect(document);
let last = 0;
function animate(time) {
  timer.update(time);
  controls.update(Math.min(timer.getDelta(), 0.1));
  frameLayout();
  renderer.render(scene, camera);
  if (!loadingChip.hidden) {
    loadingChip.hidden = true;
    renderer.domElement.style.visibility = '';
  }
  if (last) updateReadout(time, time - last);
  last = time;
}
renderer.setAnimationLoop(animate);
