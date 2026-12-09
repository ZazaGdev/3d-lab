// The pictures on the walls: the framed landscape above the bed's head on the back wall,
// and on the right wall the two small portraits (Eugene Boch and Paul-Eugene Milliet) with
// the two light prints below them. Their faces are crops of the painting itself (see
// assets/SOURCES.md), straightened; frames and cords are painted in code. They are flat,
// so their contours are the painted ones in the crops, not outlines.
import * as THREE from 'three';
import { COLORS, flatMaterial, imageTexture, solidTexture } from './paint.js';
import { wallGroup } from './room.js';

const GAP = 0.006;

// Wall metres (s along the wall from its left end seen from inside, y up, centres), size
// and tilt (radians, the top leaning back toward the wall's start as painted).
// The frame colours of their sides are sampled from the reference: the landscape's yellow
// frame, the portraits' orange frames and the prints' pale yellow paper.
export const PICTURES = [
  { name: 'landscape', wall: 'back', s: 2.16, y: 1.89, w: 0.8, h: 0.575, tilt: 0, side: '#c0a940', url: new URL('../assets/landscape.jpg', import.meta.url).href },
  { name: 'portrait-boch', wall: 'right', s: 0.74, y: 2.27, w: 0.46, h: 0.613, tilt: 0.08, side: '#bc6d0f', url: new URL('../assets/portrait-boch.jpg', import.meta.url).href },
  { name: 'portrait-milliet', wall: 'right', s: 1.48, y: 2.24, w: 0.4, h: 0.467, tilt: 0.12, side: '#bc6d0f', url: new URL('../assets/portrait-milliet.jpg', import.meta.url).href },
  { name: 'print-left', wall: 'right', s: 0.97, y: 1.565, w: 0.26, h: 0.477, tilt: 0.15, side: '#c5ce84', url: new URL('../assets/print-left.jpg', import.meta.url).href },
  { name: 'print-right', wall: 'right', s: 1.58, y: 1.59, w: 0.42, h: 0.343, tilt: 0.12, side: '#c5ce84', url: new URL('../assets/print-right.jpg', import.meta.url).href },
];
// The landscape hangs from a nail by a cord, as painted.
const LANDSCAPE_NAIL = 2.49;

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export async function buildPictures(scene) {
  const images = await Promise.all(PICTURES.map((p) => loadImage(p.url)));
  const groups = {};
  PICTURES.forEach((p, i) => {
    if (!groups[p.wall]) {
      groups[p.wall] = wallGroup(p.wall);
      scene.add(groups[p.wall]);
    }
    const side = flatMaterial(solidTexture(p.side));
    const d = 0.018;
    // BoxGeometry faces: +x, -x, +y, -y, +z (the picture, into the room), -z.
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, d), [side, side, side, side, flatMaterial(imageTexture(images[i])), side]);
    m.position.set(p.s, p.y, GAP + d / 2);
    m.rotation.z = p.tilt;
    m.name = p.name;
    groups[p.wall].add(m);
  });
}

// Painted on the back wall: the landscape's cord from its nail to the frame's top.
export const PICTURE_DECOR = {
  back(line) {
    const p = PICTURES[0];
    line([[p.s - p.w * 0.36, p.y + p.h / 2], [p.s - 0.02, LANDSCAPE_NAIL], [p.s + p.w * 0.36, p.y + p.h / 2]], 0.008, COLORS.cord);
  },
};
