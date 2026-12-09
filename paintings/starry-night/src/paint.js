// The painted world's textures and materials. The colours and the stroke painter are in
// brush.js (free of three, so a worker can paint with them); everything there is passed on
// from here.
import * as THREE from 'three';

export * from './brush.js';

const made = [];
export function toTexture(canvas, repeat = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  made.push(t);
  return t;
}

// Every texture painted here, for uploading them one at a time before the first render.
export function paintedTextures() {
  return made;
}

/**
 * A texture of an image kept upright (flipY false: its first row is v = 0), as WebGL 2 needs
 * for an ImageBitmap (it cannot flip one on upload); uploaded with the painted ones.
 */
export function imageTexture(image) {
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  made.push(t);
  return t;
}

/** An unlit material showing a painted canvas. */
export function paintedMaterial(map, { side = THREE.FrontSide, alphaTest = 0, vertexColors = false } = {}) {
  return new THREE.MeshBasicNodeMaterial({ map, side, alphaTest, transparent: false, vertexColors });
}
