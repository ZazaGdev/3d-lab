// Our own art for clothes, painted on 2D canvases: the slotted sides of the plastic laundry
// basket (an alpha map), the jumble of clothes filling it and the hoodie on the desk chair.
import * as THREE from 'three';
import { makeCanvas, toTexture, seeded } from './textures.js';

// One side of the laundry basket, `w` x `h` metres at 2 mm a pixel: white where the plastic
// is, black for the three rows of rounded slots, and a hand-hole near the top on the ends.
export function makeBasketSideTexture(w, h, { handle = false } = {}) {
  const S = 500; // pixels a metre
  const W = Math.round(w * S);
  const H = Math.round(h * S);
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000000';
  const mm = (v) => (v / 1000) * S;
  // Slot rows, as heights above the base in millimetres.
  const rows = [[40, 92], [108, 160], [176, 228]];
  const slot = 52;
  const gap = 14;
  const cols = Math.floor((w * 1000 - 40 + gap) / (slot + gap));
  const left = (w * 1000 - (cols * slot + (cols - 1) * gap)) / 2;
  for (const [y0, y1] of rows) {
    for (let k = 0; k < cols; k++) {
      ctx.beginPath();
      ctx.roundRect(mm(left + k * (slot + gap)), H - mm(y1), mm(slot), mm(y1 - y0), mm(8));
      ctx.fill();
    }
  }
  if (handle) {
    ctx.beginPath();
    ctx.roundRect(W / 2 - mm(55), H - mm(266), mm(110), mm(24), mm(12));
    ctx.fill();
  }
  const t = toTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// The clothes filling the basket seen through its slots and between the folded things on
// top: soft overlapping patches of garment colours with darker fold lines.
export function makeLaundryTexture() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const rand = seeded(77);
  ctx.fillStyle = '#7d8b9c';
  ctx.fillRect(0, 0, S, S);
  const colors = ['#4a6283', '#f4f1ea', '#c8463c', '#d9a040', '#5f8a6a', '#8a8f99', '#e8a3b0', '#2f3a4f'];
  for (let i = 0; i < 26; i++) {
    ctx.save();
    ctx.translate(rand() * S, rand() * S);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 30 + rand() * 40, 14 + rand() * 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const a = rand() * Math.PI;
    const l = 12 + rand() * 30;
    ctx.lineWidth = 1.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5 - 6, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  return toTexture(c);
}

// The hoodie's body as one sheet: u across it, v from the front hem (0) over the chair rail
// to the back hem (1). Knit streaks, a ribbed band at each hem, and a kangaroo pocket with
// stitched edges and slanted hand openings low on the back panel, which hangs upside down
// in v (its hem is at v = 1).
export function makeHoodieTexture(base = '#4a6b52') {
  const W = 256;
  const H = 448;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(19);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 2) {
    ctx.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.05})`;
    ctx.fillRect(x, 0, 1, H);
  }
  // Ribbed hems, 7 % of the length at each end.
  const rib = (y0, y1) => {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y0, W, y1 - y0);
    for (let x = 0; x < W; x += 5) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y0, 2, y1 - y0);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(0, y0 < H / 2 ? y1 : y0 - 2, W, 2);
  };
  rib(0, Math.round(H * 0.07));
  rib(Math.round(H * 0.93), H);
  // The pocket: its bottom seam towards the hem (smaller canvas y), its opening at the top.
  const top = Math.round(H * (1 - 0.79));
  const bottom = Math.round(H * (1 - 0.93)) + 4;
  const l = 66;
  const r = 190;
  const slant = 26;
  const pocket = new Path2D();
  pocket.moveTo(l, bottom);
  pocket.lineTo(r, bottom);
  pocket.lineTo(r, top - slant);
  pocket.lineTo(r - slant, top);
  pocket.lineTo(l + slant, top);
  pocket.lineTo(l, top - slant);
  pocket.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  ctx.fill(pocket);
  // A soft shadow under the opening edge and the hand openings.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(r, top - slant);
  ctx.lineTo(r - slant, top);
  ctx.lineTo(l + slant, top);
  ctx.lineTo(l, top - slant);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(225,235,220,0.55)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.save();
  ctx.translate(W / 2, (top + bottom) / 2);
  ctx.scale(0.95, 0.88);
  ctx.translate(-W / 2, -(top + bottom) / 2);
  ctx.stroke(pocket);
  ctx.restore();
  ctx.setLineDash([]);
  return toTexture(c);
}
