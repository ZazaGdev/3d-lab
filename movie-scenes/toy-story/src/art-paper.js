// Our own small paper art, painted on 2D canvases: handwriting scribbles, notebook pages,
// a child's crayon drawings, sticky notes, a calendar, a comic, labels, the globe's made-up
// map, a felt pennant, a snapshot of a drawn landscape and generic print for covers.
// No real text beyond plain words and numbers, no logos, no characters from anywhere.
import { makeCanvas, toTexture, seeded, drawCloud } from './textures.js';

const INK = '#28346a';

// A line of joined-up "handwriting": arches and loops in words, no real letters.
export function scribble(ctx, x, y, w, size, rand, { color = INK, width = 1.6 } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let px = x;
  while (px < x + w - size) {
    const end = Math.min(px + size * (1.4 + rand() * 3.2), x + w);
    ctx.beginPath();
    ctx.moveTo(px, y);
    let cx = px;
    while (cx < end) {
      const step = size * (0.28 + rand() * 0.26);
      const tall = rand() < 0.18;
      const up = tall ? size * 1.05 : size * (0.32 + rand() * 0.2);
      const down = rand() < 0.08 ? -size * 0.6 : 0;
      ctx.quadraticCurveTo(cx + step * 0.15, y - up * 1.9, cx + step * 0.5, y - up * 0.4);
      ctx.quadraticCurveTo(cx + step * 0.8, y - down * 1.6 + 1, cx + step, y);
      cx += step;
    }
    ctx.stroke();
    px = end + size * (0.45 + rand() * 0.4);
  }
  ctx.restore();
}

// Wax crayon: several thin, slightly offset strokes so the line looks grainy.
function crayon(ctx, pts, color, width, rand) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < 4; k++) {
    ctx.globalAlpha = 0.45 + rand() * 0.35;
    ctx.lineWidth = width * (0.5 + rand() * 0.5);
    const jx = (rand() - 0.5) * width * 0.8;
    const jy = (rand() - 0.5) * width * 0.8;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + jx, y + jy) : ctx.moveTo(x + jx, y + jy)));
    ctx.stroke();
  }
  ctx.restore();
}

// Zigzag crayon shading inside a clip path.
function shade(ctx, path, color, box, rand, { gap = 7, width = 5, angle = 0.5 } = {}) {
  ctx.save();
  ctx.clip(path);
  const [x0, y0, x1, y1] = box;
  const pts = [];
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let t = -len; t < len; t += gap) {
    pts.push([x0 + t + (rand() - 0.5) * 3, y0 - 10], [x0 + t + Math.tan(angle) * (y1 - y0) + (rand() - 0.5) * 3, y1 + 10]);
  }
  crayon(ctx, pts, color, width, rand);
  ctx.restore();
}

function ruled(ctx, w, h, { top = 70, gap = 26, margin = 60, holes = false } = {}) {
  ctx.fillStyle = '#fbf8ef';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(90,140,200,0.55)';
  ctx.lineWidth = 1.5;
  for (let y = top; y < h - 10; y += gap) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,80,80,0.6)';
  ctx.beginPath();
  ctx.moveTo(margin, 0);
  ctx.lineTo(margin, h);
  ctx.stroke();
  if (holes) {
    ctx.fillStyle = 'rgba(60,50,40,0.25)';
    for (let y = 30; y < h; y += 70) {
      ctx.beginPath();
      ctx.arc(22, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Open spiral notebook: two lined pages, handwriting, a doodled sailboat and a sum.
// Landscape 2:1.4 (the pages lie side by side, the coil down the middle).
export function makeNotebookTexture() {
  const W = 1024;
  const H = 720;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(31);
  for (const side of [0, 1]) {
    ctx.save();
    ctx.translate(side * W / 2, 0);
    ruled(ctx, W / 2, H, { margin: side ? 50 : 70 });
    ctx.restore();
  }
  // Shadow along the coil.
  const g = ctx.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(60,40,20,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(W / 2 - 40, 0, 80, H);
  for (let y = 18; y < H; y += 26) {
    ctx.fillStyle = 'rgba(50,40,30,0.55)';
    ctx.beginPath();
    ctx.arc(W / 2 - 16, y, 5, 0, Math.PI * 2);
    ctx.arc(W / 2 + 16, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) scribble(ctx, 80, 92 + i * 26, 380 - (i % 5 === 4 ? 160 : rand() * 60), 15, rand);
  // Right page: a few lines, a boat doodle and a sum.
  for (let i = 0; i < 5; i++) scribble(ctx, W / 2 + 62, 92 + i * 26, 360 - rand() * 80, 15, rand);
  ctx.save();
  ctx.translate(W / 2 + 250, 440);
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-110, 40);
  ctx.quadraticCurveTo(0, 95, 110, 40);
  ctx.closePath();
  ctx.moveTo(0, 40);
  ctx.lineTo(0, -110);
  ctx.lineTo(80, 20);
  ctx.lineTo(0, 20);
  ctx.moveTo(-8, -80);
  ctx.lineTo(-70, 20);
  ctx.lineTo(-8, 20);
  for (let x = -150; x < 150; x += 30) {
    ctx.moveTo(x, 105);
    ctx.quadraticCurveTo(x + 8, 95, x + 15, 105);
    ctx.quadraticCurveTo(x + 22, 115, x + 30, 105);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = 'italic 30px "Comic Sans MS", "Segoe Print", cursive';
  ctx.fillText('7 + 5 = 12', W / 2 + 70, 632);
  return toTexture(c);
}

// A loose sheet (A4 portrait, 512 x 724): 'lined' handwriting or 'sums' on squared paper.
export function makeSheetTexture(kind) {
  const W = 512;
  const H = 724;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(kind === 'sums' ? 57 : 43);
  if (kind === 'sums') {
    ctx.fillStyle = '#fbfaf4';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(110,150,200,0.4)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#3b3b3b';
    ctx.font = '26px "Comic Sans MS", "Segoe Print", cursive';
    const sums = ['3 x 4 = 12', '6 x 7 = 42', '9 + 8 = 17', '15 - 6 = 9', '8 x 3 = 24', '20 / 4 = 5', '7 x 7 = 49'];
    sums.forEach((s, i) => {
      ctx.fillText(s, 60 + (i % 2) * 220, 100 + Math.floor(i / 2) * 90);
      ctx.strokeStyle = 'rgba(200,40,40,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const x = 60 + (i % 2) * 220 + 160;
      const y = 92 + Math.floor(i / 2) * 90;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8, y + 10);
      ctx.lineTo(x + 24, y - 14);
      ctx.stroke();
    });
    scribble(ctx, 60, 520, 300, 16, rand, { color: '#3b3b3b' });
  } else {
    ruled(ctx, W, H, { top: 90, gap: 28, margin: 64, holes: true });
    ctx.fillStyle = INK;
    ctx.font = 'bold 30px "Comic Sans MS", "Segoe Print", cursive';
    ctx.fillText('My summer', 90, 70);
    for (let i = 0; i < 20; i++) scribble(ctx, 78, 117 + i * 28, 400 - (i % 6 === 5 ? 200 : rand() * 50), 15, rand);
  }
  return toTexture(c);
}

// A child's crayon drawing on white paper (landscape 724 x 512): 'house', 'rainbow' or 'boat'.
export function makeDrawingTexture(kind) {
  const W = 724;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(kind.length * 17 + 5);
  ctx.fillStyle = '#fdfcf7';
  ctx.fillRect(0, 0, W, H);
  // Grass along the bottom.
  const grass = new Path2D();
  grass.rect(0, H - 90, W, 90);
  if (kind !== 'boat') shade(ctx, grass, '#4f9a3a', [0, H - 90, W, H], rand, { gap: 8, width: 6, angle: 0.15 });
  // Sun in the corner with rays.
  const sun = new Path2D();
  sun.arc(W - 90, 85, 48, 0, Math.PI * 2);
  shade(ctx, sun, '#f2b51c', [W - 140, 35, W - 40, 135], rand, { gap: 6, width: 6 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    crayon(ctx, [[W - 90 + Math.cos(a) * 60, 85 + Math.sin(a) * 60], [W - 90 + Math.cos(a) * 88, 85 + Math.sin(a) * 88]], '#f2a21c', 6, rand);
  }
  if (kind === 'house') {
    const wall = new Path2D();
    wall.rect(180, 220, 220, 190);
    shade(ctx, wall, '#e0533f', [180, 220, 400, 410], rand);
    crayon(ctx, [[180, 220], [400, 220], [400, 410], [180, 410], [180, 220]], '#8a2b20', 5, rand);
    const roof = new Path2D();
    roof.moveTo(160, 225);
    roof.lineTo(290, 120);
    roof.lineTo(420, 225);
    roof.closePath();
    shade(ctx, roof, '#7a4a2a', [160, 120, 420, 225], rand, { angle: -0.4 });
    const door = new Path2D();
    door.rect(265, 320, 50, 90);
    shade(ctx, door, '#3a6fb5', [265, 320, 315, 410], rand, { gap: 5 });
    for (const x of [205, 335]) crayon(ctx, [[x, 260], [x + 45, 260], [x + 45, 300], [x, 300], [x, 260], [x + 22, 260], [x + 22, 300]], '#2f4b7c', 4, rand);
    // Tree and a stick figure.
    crayon(ctx, [[540, 420], [545, 300]], '#6b4423', 14, rand);
    const crown = new Path2D();
    crown.arc(545, 260, 70, 0, Math.PI * 2);
    shade(ctx, crown, '#3f8f3a', [475, 190, 615, 330], rand, { gap: 6 });
    crayon(ctx, [[460, 330], [460, 380], [440, 420], [460, 380], [480, 420]], '#222', 4, rand);
    crayon(ctx, [[440, 350], [480, 350]], '#222', 4, rand);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(460, 315, 15, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'rainbow') {
    ['#e0533f', '#f2a21c', '#f2d21c', '#4f9a3a', '#3a78c2', '#7a4fa0'].forEach((col, i) => {
      const r = 250 - i * 26;
      const pts = [];
      for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.08) pts.push([W / 2 - 40 + Math.cos(a) * r, H - 90 + Math.sin(a) * r * 0.95]);
      crayon(ctx, pts, col, 22, rand);
    });
    for (const [x, y] of [[120, 110], [430, 70]]) {
      const cl = new Path2D();
      cl.ellipse(x, y, 70, 32, 0, 0, Math.PI * 2);
      shade(ctx, cl, '#9cc8ec', [x - 70, y - 32, x + 70, y + 32], rand, { gap: 6, width: 4 });
    }
  } else {
    // Boat on waves.
    const sea = new Path2D();
    sea.rect(0, H - 150, W, 150);
    shade(ctx, sea, '#3a78c2', [0, H - 150, W, H], rand, { gap: 7, width: 6, angle: 0.1 });
    const hull = new Path2D();
    hull.moveTo(200, 330);
    hull.lineTo(500, 330);
    hull.lineTo(450, 390);
    hull.lineTo(250, 390);
    hull.closePath();
    shade(ctx, hull, '#c8463c', [200, 330, 500, 390], rand, { gap: 5 });
    crayon(ctx, [[350, 330], [350, 130]], '#5a3a20', 8, rand);
    const sail = new Path2D();
    sail.moveTo(358, 140);
    sail.lineTo(470, 310);
    sail.lineTo(358, 310);
    sail.closePath();
    shade(ctx, sail, '#f2d21c', [358, 140, 470, 310], rand, { gap: 6 });
    for (let x = 0; x < W; x += 60) crayon(ctx, [[x, H - 150], [x + 30, H - 165], [x + 60, H - 150]], '#1d4f8a', 5, rand);
  }
  // A name scribbled in the corner.
  scribble(ctx, 30, H - 22, 120, 18, rand, { color: '#222', width: 3 });
  return toTexture(c);
}

// Square sticky note with a couple of scribbled lines.
export function makeNoteTexture(color, seed) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const rand = seeded(seed);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, 'rgba(0,0,0,0.08)');
  g.addColorStop(0.2, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 3 + Math.floor(rand() * 2); i++) scribble(ctx, 26, 80 + i * 46, 200 - rand() * 60, 22, rand, { color: '#2b2b2b', width: 3 });
  return toTexture(c);
}

// A wall calendar (portrait 512 x 724): a drawn picture on top, the month grid below with
// past days crossed out and one day circled.
export function makeCalendarTexture() {
  const W = 512;
  const H = 724;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(64);
  ctx.fillStyle = '#fbf7ee';
  ctx.fillRect(0, 0, W, H);
  // Picture: hills, a lake and a cloud.
  const sky = ctx.createLinearGradient(0, 20, 0, 300);
  sky.addColorStop(0, '#7fb6e6');
  sky.addColorStop(1, '#d7ecf7');
  ctx.fillStyle = sky;
  ctx.fillRect(20, 20, W - 40, 290);
  drawCloud(ctx, 160, 110, 130, rand);
  ctx.fillStyle = '#6f9a55';
  ctx.beginPath();
  ctx.moveTo(20, 230);
  ctx.quadraticCurveTo(150, 150, 300, 220);
  ctx.quadraticCurveTo(400, 180, W - 20, 210);
  ctx.lineTo(W - 20, 310);
  ctx.lineTo(20, 310);
  ctx.fill();
  ctx.fillStyle = '#4b8fc4';
  ctx.beginPath();
  ctx.ellipse(W / 2, 290, 170, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8463c';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OCTOBER', W / 2, 365);
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const cw = (W - 40) / 7;
  const top = 390;
  const rh = 62;
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillStyle = '#555';
  days.forEach((d, i) => ctx.fillText(d, 20 + cw * (i + 0.5), top + 16));
  ctx.strokeStyle = 'rgba(80,70,60,0.45)';
  ctx.lineWidth = 1.5;
  for (let r = 0; r <= 5; r++) {
    ctx.beginPath();
    ctx.moveTo(20, top + 26 + r * rh);
    ctx.lineTo(W - 20, top + 26 + r * rh);
    ctx.stroke();
  }
  for (let k = 0; k <= 7; k++) {
    ctx.beginPath();
    ctx.moveTo(20 + k * cw, top + 26);
    ctx.lineTo(20 + k * cw, top + 26 + 5 * rh);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.font = '17px Arial, sans-serif';
  const start = 2; // the 1st falls on a Wednesday
  for (let d = 1; d <= 31; d++) {
    const i = d - 1 + start;
    const r = Math.floor(i / 7) % 5;
    const k = i % 7;
    const x = 20 + k * cw;
    const y = top + 26 + r * rh;
    ctx.fillStyle = k >= 5 ? '#c8463c' : '#333';
    ctx.fillText(String(d), x + 5, y + 19);
    if (d < 17) {
      ctx.strokeStyle = 'rgba(200,50,50,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 22);
      ctx.lineTo(x + cw - 10, y + rh - 8);
      ctx.moveTo(x + cw - 10, y + 22);
      ctx.lineTo(x + 14, y + rh - 8);
      ctx.stroke();
    }
    if (d === 24) {
      ctx.strokeStyle = '#2f6db5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x + cw / 2, y + rh / 2, cw / 2 - 4, rh / 2 - 6, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (d === 20) scribble(ctx, x + 8, y + 48, cw - 14, 9, rand, { width: 1.4 });
  }
  return toTexture(c);
}

// An open comic (landscape 1024 x 680): two pages of panels with simple invented scenes and
// speech balloons full of squiggles.
export function makeComicTexture() {
  const W = 1024;
  const H = 680;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(88);
  ctx.fillStyle = '#f6f1e2';
  ctx.fillRect(0, 0, W, H);
  const scenes = [
    ['#ffd166', (x, y, w, h) => { // sun over hills
      ctx.fillStyle = '#ef8a3c'; ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.35, h * 0.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#5f9a4a'; ctx.beginPath(); ctx.ellipse(x + w * 0.3, y + h, w * 0.6, h * 0.4, 0, 0, 7); ctx.fill();
    }],
    ['#9cd3f0', (x, y, w, h) => { // a paper plane
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.6); ctx.lineTo(x + w * 0.8, y + h * 0.3); ctx.lineTo(x + w * 0.45, y + h * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    }],
    ['#f28b82', (x, y, w, h) => { // a burst with a sound word
      ctx.fillStyle = '#ffe14d'; ctx.beginPath();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const r = (i % 2 ? 0.22 : 0.4) * h; ctx.lineTo(x + w / 2 + Math.cos(a) * r * 1.3, y + h / 2 + Math.sin(a) * r); }
      ctx.fill(); ctx.fillStyle = '#c8243c'; ctx.font = `bold ${Math.round(h * 0.2)}px Arial Black, Arial`; ctx.textAlign = 'center'; ctx.fillText('BONK!', x + w / 2, y + h * 0.57); ctx.textAlign = 'left';
    }],
    ['#3a4a7a', (x, y, w, h) => { // a cat on a fence under the moon
      ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(x + w * 0.75, y + h * 0.3, h * 0.15, 0, 7); ctx.fill();
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x, y + h * 0.7, w, h * 0.08);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(x + w * 0.35, y + h * 0.6, w * 0.08, h * 0.12, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w * 0.35, y + h * 0.43, h * 0.07, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w * 0.31, y + h * 0.4); ctx.lineTo(x + w * 0.32, y + h * 0.32); ctx.lineTo(x + w * 0.35, y + h * 0.38);
      ctx.lineTo(x + w * 0.38, y + h * 0.32); ctx.lineTo(x + w * 0.39, y + h * 0.4); ctx.fill();
    }],
    ['#bfe3b4', (x, y, w, h) => { // a boat on waves
      ctx.fillStyle = '#3a78c2'; ctx.fillRect(x, y + h * 0.65, w, h * 0.35);
      ctx.fillStyle = '#c8463c'; ctx.beginPath(); ctx.moveTo(x + w * 0.3, y + h * 0.62); ctx.lineTo(x + w * 0.7, y + h * 0.62); ctx.lineTo(x + w * 0.62, y + h * 0.75); ctx.lineTo(x + w * 0.38, y + h * 0.75); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + w * 0.5, y + h * 0.2); ctx.lineTo(x + w * 0.66, y + h * 0.58); ctx.lineTo(x + w * 0.5, y + h * 0.58); ctx.fill();
    }],
    ['#f5c6e0', (x, y, w, h) => { // a kite in the wind
      ctx.fillStyle = '#e0533f'; ctx.beginPath(); ctx.moveTo(x + w * 0.5, y + h * 0.15); ctx.lineTo(x + w * 0.65, y + h * 0.4); ctx.lineTo(x + w * 0.5, y + h * 0.7); ctx.lineTo(x + w * 0.35, y + h * 0.4); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w * 0.5, y + h * 0.7); ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.85, x + w * 0.2, y + h); ctx.stroke();
    }],
  ];
  const pad = 26;
  const gut = 14;
  let n = 0;
  for (const side of [0, 1]) {
    const x0 = side * W / 2 + pad;
    const pw = W / 2 - pad * 2;
    const ph = H - pad * 2;
    const rows = [[0.55, 0.45], [1], [0.4, 0.6]];
    let y = pad;
    rows.forEach((row) => {
      const rh = (ph - gut * 2) / 3;
      let x = x0;
      row.forEach((f) => {
        const w = pw * f - (row.length > 1 ? gut / 2 : 0);
        const [bg, draw] = scenes[n++ % scenes.length];
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, rh);
        ctx.clip();
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, rh);
        draw(x, y, w, rh);
        if (rand() < 0.6) {
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#222';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(x + w * 0.3, y + rh * 0.2, w * 0.24, rh * 0.13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          scribble(ctx, x + w * 0.12, y + rh * 0.22, w * 0.36, 8, rand, { color: '#222', width: 1.4 });
        }
        ctx.restore();
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, rh);
        x += w + gut;
      });
      y += rh + gut;
    });
  }
  const g = ctx.createLinearGradient(W / 2 - 30, 0, W / 2 + 30, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(60,40,20,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(W / 2 - 30, 0, 60, H);
  return toTexture(c);
}

// White print detail for covers, sleeves and game boxes, tinted per copy: a title band,
// a picture block and lines of small type.
export function makePrintTexture() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, S, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(16, 12, 150, 22);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(150, 140, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(130, 120, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (let i = 0; i < 4; i++) ctx.fillRect(16, 200 + i * 12, 90 + (i % 2) * 40, 5);
  return toTexture(c);
}

// Book cover in white for tinting: a plain band on the left (the boards sample it) and the
// spine's bands and label.
export function makeSpineBandTexture() {
  const [c, ctx] = makeCanvas(64, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 256);
  const g = ctx.createLinearGradient(8, 0, 64, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.25)');
  g.addColorStop(0.35, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(8, 0, 56, 256);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(8, 18, 56, 8);
  ctx.fillRect(8, 230, 56, 8);
  ctx.fillStyle = 'rgba(255,250,235,0.95)';
  ctx.fillRect(16, 80, 40, 80);
  ctx.fillStyle = 'rgba(40,30,20,0.6)';
  ctx.fillRect(24, 96, 24, 5);
  ctx.fillRect(24, 108, 18, 5);
  return toTexture(c);
}

// The crayon box: red card with a blue band, the word CRAYONS and a row of tips.
export function makeCrayonBoxTexture() {
  const W = 256;
  const H = 192;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#d23b33';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2c5aa0';
  ctx.fillRect(0, 60, W, 70);
  ctx.fillStyle = '#fff4d8';
  ctx.font = 'bold 40px Arial Black, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CRAYONS', W / 2, 110);
  ['#e0533f', '#f2a21c', '#f2d21c', '#4f9a3a', '#3a78c2', '#7a4fa0', '#6b4423', '#222'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    const x = 20 + i * 30;
    ctx.moveTo(x, 50);
    ctx.lineTo(x + 10, 22);
    ctx.lineTo(x + 20, 50);
    ctx.fill();
  });
  ctx.fillStyle = '#fff4d8';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('16', W / 2, 170);
  return toTexture(c);
}

// Globe map (equirectangular): blue sea with made-up land shapes and a grid of lines.
export function makeGlobeTexture() {
  const W = 512;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  // The sea, #3f7fc0, written straight into new pixels: reading them back from the canvas
  // waits on the GPU at start-up.
  const img = ctx.createImageData(W, H);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 0x3f; data[i + 1] = 0x7f; data[i + 2] = 0xc0; data[i + 3] = 255;
  }
  const rand = seeded(19);
  const waves = Array.from({ length: 7 }, () => [1 + Math.floor(rand() * 4), 1 + rand() * 3, rand() * 6.28, rand() * 6.28]);
  // Each wave's longitude factor per column and latitude factor per row, worked out once
  // instead of per pixel (the same numbers, summed in the same order, as a nested loop).
  const n = waves.length;
  const across = new Float64Array(W * n);
  const down = new Float64Array(H * n);
  waves.forEach(([k, l, p, q], w) => {
    for (let x = 0; x < W; x++) across[x * n + w] = Math.sin(((x / W) * Math.PI * 2) * k + p);
    for (let y = 0; y < H; y++) down[y * n + w] = Math.cos(((y / H - 0.5) * Math.PI) * l + q);
  });
  for (let y = 0; y < H; y++) {
    const lat = (y / H - 0.5) * Math.PI;
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let w = 0; w < n; w++) v += across[x * n + w] * down[y * n + w];
      const i = (y * W + x) * 4;
      if (Math.abs(lat) > 1.3) {
        data[i] = 240; data[i + 1] = 244; data[i + 2] = 246;
      } else if (v > 1.1) {
        const hi = v > 2.2;
        data[i] = hi ? 196 : 122;
        data[i + 1] = hi ? 170 : 170;
        data[i + 2] = hi ? 110 : 88;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += W / 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = H / 6; y < H; y += H / 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  return toTexture(c, { repeat: true });
}

// Felt pennant for an invented school team, drawn over the triangle's bounding box (u along
// the pennant, v across it).
export function makePennantTexture() {
  const W = 768;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#1f5a45';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f3e7c8';
  ctx.fillRect(0, 0, 46, H);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e7c8';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('PINE HOLLOW', 80, H / 2 - 44);
  ctx.font = 'bold 74px Georgia, serif';
  ctx.fillText('OTTERS', 76, H / 2 + 22);
  // A simple wave motif.
  ctx.strokeStyle = '#f2b51c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 80; x < 420; x += 40) {
    ctx.moveTo(x, H / 2 + 80);
    ctx.quadraticCurveTo(x + 10, H / 2 + 66, x + 20, H / 2 + 80);
    ctx.quadraticCurveTo(x + 30, H / 2 + 94, x + 40, H / 2 + 80);
  }
  ctx.stroke();
  return toTexture(c);
}

// Snapshot of a drawn landscape (4:3) in a thin white border, for the photo frame.
export function makePhotoTexture() {
  const W = 400;
  const H = 300;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(12);
  ctx.fillStyle = '#f7f4ec';
  ctx.fillRect(0, 0, W, H);
  const sky = ctx.createLinearGradient(0, 14, 0, 200);
  sky.addColorStop(0, '#5ea8e6');
  sky.addColorStop(1, '#f6d7a8');
  ctx.fillStyle = sky;
  ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(290, 120, 26, 0, Math.PI * 2);
  ctx.fill();
  drawCloud(ctx, 110, 70, 90, rand);
  ctx.fillStyle = '#5f8a5a';
  ctx.beginPath();
  ctx.moveTo(14, 190);
  ctx.quadraticCurveTo(120, 120, 230, 180);
  ctx.quadraticCurveTo(320, 140, W - 14, 175);
  ctx.lineTo(W - 14, H - 14);
  ctx.lineTo(14, H - 14);
  ctx.fill();
  ctx.fillStyle = '#4e86b8';
  ctx.beginPath();
  ctx.ellipse(220, 236, 150, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3e6a3a';
  for (const [x, h] of [[60, 70], [80, 50], [340, 60]]) {
    ctx.beginPath();
    ctx.moveTo(x - 16, 200);
    ctx.lineTo(x, 200 - h);
    ctx.lineTo(x + 16, 200);
    ctx.fill();
  }
  return toTexture(c);
}

// A 20 cm wooden ruler's face: millimetre ticks and centimetre numbers along its length.
export function makeRulerTexture() {
  const [c, ctx] = makeCanvas(64, 1024);
  ctx.fillStyle = '#e9cf98';
  ctx.fillRect(0, 0, 64, 1024);
  ctx.fillStyle = '#2b2218';
  ctx.font = 'bold 14px Arial, sans-serif';
  for (let mm = 0; mm <= 200; mm++) {
    const y = 1012 - mm * 5;
    const len = mm % 10 === 0 ? 22 : mm % 5 === 0 ? 15 : 9;
    ctx.fillRect(0, y, len, 1.5);
    if (mm % 10 === 0 && mm > 0) {
      ctx.save();
      ctx.translate(36, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(String(mm / 10), -6, 6);
      ctx.restore();
    }
  }
  return toTexture(c);
}

// Cork: warm tan with darker and lighter granules.
export function makeCorkTexture() {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const rand = seeded(23);
  ctx.fillStyle = '#b98a57';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const v = rand();
    ctx.fillStyle = v < 0.5 ? `rgba(90,55,25,${0.15 + rand() * 0.3})` : `rgba(230,195,140,${0.15 + rand() * 0.3})`;
    ctx.fillRect(rand() * S, rand() * S, 1 + rand() * 3, 1 + rand() * 3);
  }
  return toTexture(c, { repeat: true });
}
