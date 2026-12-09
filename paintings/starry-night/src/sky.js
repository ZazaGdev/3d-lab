// The night sky all round: a cube of six painted faces round the eye (sky-paint.js paints
// them). The painting is done in a worker, off the page's main thread, while the page builds
// the rest of the world; where a worker cannot paint, it is done on the page in short slices
// between frames. Either way the faces look the same.
import * as THREE from 'three';
import { imageTexture, pacer } from './paint.js';
import { FACES, paintSky } from './sky-paint.js';
import { decodeLayer } from './sample.js';
import { layerBlob } from './layers.js';

// Half size of the cube (m): inside the painting's sky dome (9000).
const HALF = 4800;
// How long the worker is kept after it has answered (ms). Ending a worker makes the page's
// main thread wait until its thread has wound down, which waits on the GPU process (the
// worker's canvases have a GPU channel there); right after the sky arrives the GPU is busy
// taking the textures up, so that wait was 100-180 ms. Later, with the GPU idle, it is short.
const LINGER = 10000;

function paintInWorker(blob, coverage) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./sky-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.error) {
        worker.terminate();
        reject(new Error(data.error));
        return;
      }
      setTimeout(() => worker.terminate(), LINGER);
      resolve(data);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage({ blob, coverage });
  });
}

async function paintHere(blob, coverage) {
  const image = await decodeLayer(blob);
  try {
    const { canvases, coverage: share } = await paintSky(image, { coverage, pause: pacer() });
    return { faces: canvases, coverage: share };
  } finally {
    image.close();
  }
}

// The cube: each face a quad HALF out along its axis, its image upright (imageTexture).
function cube(faces) {
  const group = new THREE.Group();
  group.name = 'sky-cube';
  FACES.forEach((face, i) => {
    const corner = (a, b) => [0, 1, 2].map((k) => (face.f[k] + face.r[k] * a + face.u[k] * b) * HALF);
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([...corner(-1, -1), ...corner(1, -1), ...corner(1, 1), ...corner(-1, 1)], 3));
    quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.MeshBasicNodeMaterial({ map: imageTexture(faces[i]), side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(quad, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -100;
    group.add(mesh);
  });
  return group;
}

/**
 * Starts painting the sky at once and resolves to the cube that must follow the eye.
 * coverage: paint a black base and white strokes instead, and put the share of the base still
 * showing on each face in the cube's userData.coverage (a check, not for the page).
 */
export async function buildSky({ coverage = false } = {}) {
  const blob = await layerBlob('sky');
  const painted = await paintInWorker(blob, coverage).catch(() => paintHere(blob, coverage));
  const group = cube(painted.faces);
  if (coverage) group.userData.coverage = painted.coverage;
  return group;
}
