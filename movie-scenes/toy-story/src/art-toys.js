// Our own toy art, painted on 2D canvases: the letter blocks' faces, the beach ball's gores
// and the marker label on the toy box. Plain block letters and numbers only.
import { makeCanvas, toTexture } from './textures.js';

// The six faces of a letter block in a 3 x 2 atlas (128 px cells). Cell i sits at column
// i % 3 and row floor(i / 3), with row 0 at the bottom of the texture (v from 0 to 0.5).
export const BLOCK_FACES = [
  ['A', '#d94b3d', '#fff4dc'],
  ['B', '#3a6fb5', '#fff4dc'],
  ['C', '#f0c23b', '#7a3b1d'],
  ['4', '#4f9a4a', '#fff4dc'],
  ['5', '#f6ead0', '#d94b3d'],
  ['6', '#ef8a3c', '#fff4dc'],
];

export function makeBlockAtlasTexture() {
  const C = 128;
  const [c, ctx] = makeCanvas(C * 3, C * 2);
  BLOCK_FACES.forEach(([ch, bg, fg], i) => {
    const x = (i % 3) * C;
    // Canvas rows run down, texture rows up: row 0 is the canvas's lower half.
    const y = (1 - Math.floor(i / 3)) * C;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, C, C);
    // A raised border line and the letter, both in the face's ink.
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 12, y + 12, C - 24, C - 24);
    ctx.fillStyle = fg;
    ctx.font = 'bold 78px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + C / 2, y + C / 2 + 5);
    // Worn paint along the edges.
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let k = 0; k < 14; k++) ctx.fillRect(x + ((k * 37) % C), y + (k % 2 ? 2 : C - 5), 6 + (k % 3) * 4, 3);
  });
  return toTexture(c);
}

// An inflatable beach ball: six gores round the sphere's u, white caps at both poles and a
// faint seam between the gores.
export function makeBallTexture() {
  const W = 512;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  const gores = ['#d94b3d', '#f4f1ea', '#2f8f9d', '#f4f1ea', '#ef8a3c', '#f4f1ea'];
  gores.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect((i * W) / 6, 0, W / 6 + 1, H);
  });
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 6; i++) ctx.fillRect((i * W) / 6 - 1, 0, 2, H);
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, W, 20);
  ctx.fillRect(0, H - 20, W, 20);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 19, W, 2);
  ctx.fillRect(0, H - 21, W, 2);
  return toTexture(c);
}

// The word TOYS in thick black marker, a little crooked and underlined, on a clear
// background (the label is an alpha-tested cut-out on the box's side).
export function makeBoxLabelTexture() {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.save();
  ctx.translate(128, 64);
  ctx.rotate(-0.06);
  ctx.font = 'bold 66px "Comic Sans MS", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1d1d22';
  ctx.lineWidth = 5;
  ctx.fillStyle = '#1d1d22';
  ctx.strokeText('TOYS', 0, -6);
  ctx.fillText('TOYS', 0, -6);
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-92, 38);
  ctx.quadraticCurveTo(0, 30, 96, 40);
  ctx.stroke();
  ctx.restore();
  return toTexture(c);
}
