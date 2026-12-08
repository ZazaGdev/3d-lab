// Our own colour maps, painted here on a 2D canvas: wallpaper, quilt, rug, labels, posters.
// The CC0 photo maps for material detail live in materials.js.
import * as THREE from 'three';

// Metres of wall covered by one wallpaper tile. Clouds come out about 30-45 cm across.
export const WALLPAPER_TILE = 1.3;

const made = [];

// Small seeded random generator so the room looks the same on every load.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Shared with the clutter painters (art-paper.js, art-posters.js). Painted on the CPU: on a
// GPU canvas Chrome compiles its own raster shaders for these drawings on the GPU process's
// main thread, which every tab shares, and the browser stalled for 80-150 ms at a time.
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

export function toTexture(canvas, { repeat = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  made.push(t);
  return t;
}

// Raise texture sharpness at grazing angles (floor, walls) once the renderer exists.
export function applyAnisotropy(renderer) {
  const a = Math.min(8, renderer.getMaxAnisotropy());
  for (const t of made) {
    t.anisotropy = a;
    t.needsUpdate = true;
  }
}

// Every texture painted here, for uploading them one at a time before the first render.
export function paintedTextures() {
  return made;
}

// One puffy cloud: a flat-ish base with a row of round puffs on top, built as one path.
// Also returns the path's bounds as [x0, y0, x1, y1].
function cloudPath(cx, cy, w, rand) {
  const p = new Path2D();
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x, y, rx, ry) => {
    box[0] = Math.min(box[0], x - rx);
    box[1] = Math.min(box[1], y - ry);
    box[2] = Math.max(box[2], x + rx);
    box[3] = Math.max(box[3], y + ry);
  };
  const h = w * 0.42;
  const n = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const bell = Math.sin(t * Math.PI);
    const r = (w / n) * (0.62 + bell * 0.55 + rand() * 0.15);
    const px = cx - w / 2 + w * t + (rand() - 0.5) * w * 0.05;
    const py = cy - bell * h * 0.45 - r * 0.15;
    p.moveTo(px + r, py);
    p.arc(px, py, r, 0, Math.PI * 2);
    grow(px, py, r, r);
  }
  const bh = h * 0.42;
  p.moveTo(cx - w / 2 + bh, cy + bh / 2);
  p.ellipse(cx, cy + bh * 0.1, w / 2, bh * 0.75, 0, 0, Math.PI * 2);
  grow(cx, cy + bh * 0.1, w / 2, bh * 0.75);
  return [p, box];
}

export function drawCloud(ctx, cx, cy, w, rand, { shade = '#c3dcf0', white = '#ffffff' } = {}) {
  const seed = Math.floor(rand() * 1e9);
  // Each blurred fill is clipped to its cloud plus four blur radii, where the blur has faded
  // to nothing: the same pixels, but the blur works on that patch instead of the whole
  // canvas, and a wrapped copy that misses the canvas costs nothing.
  const fill = (dy, blur, color) => {
    const [path, box] = cloudPath(cx, cy + dy, w, seeded(seed));
    const m = Math.ceil(blur * 4) + 2;
    const x0 = Math.floor(box[0]) - m;
    const y0 = Math.floor(box[1]) - m;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, Math.ceil(box[2]) + m - x0, Math.ceil(box[3]) + m - y0);
    ctx.clip();
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.restore();
  };
  fill(w * 0.035, Math.max(1, w * 0.012), shade);
  fill(0, Math.max(0.5, w * 0.004), white);
}

// Sky-blue wallpaper with soft white clouds, seamless in both directions.
export function makeWallpaperTexture() {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#8cc4ea';
  ctx.fillRect(0, 0, S, S);
  // Faint paper speckle so the blue does not look flat.
  const rand = seeded(11);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(40,90,140,0.05)';
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
  // Two columns by four rows, every other row shifted half a column, with jitter.
  const cols = 2;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;
  const pxPerM = S / WALLPAPER_TILE;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const x = (k + 0.5 + (r % 2) * 0.5) * cw + (rand() - 0.5) * cw * 0.22;
      const y = (r + 0.55) * rh + (rand() - 0.5) * rh * 0.25;
      const w = (0.3 + rand() * 0.12) * pxPerM;
      const cloudSeed = Math.floor(rand() * 1e9);
      // Draw the wrapped copies too so the tile is seamless.
      for (const dx of [-S, 0, S]) {
        for (const dy of [-S, 0, S]) {
          drawCloud(ctx, x + dx, y + dy, w, seeded(cloudSeed));
        }
      }
    }
  }
  return toTexture(c, { repeat: true });
}

// Patchwork quilt: a grid of warm squares, each with a small pattern and stitching.
export function makeQuiltTexture() {
  const S = 512;
  const n = 4;
  const q = S / n;
  const [c, ctx] = makeCanvas(S, S);
  const rand = seeded(42);
  const palette = ['#c8553d', '#e2a33b', '#3f8f8b', '#f2e2c0', '#2f4b7c', '#93a86a', '#d9786a'];
  let last = -1;
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      let ci;
      do ci = Math.floor(rand() * palette.length); while (ci === last);
      last = ci;
      const x = k * q;
      const y = r * q;
      const col = palette[ci];
      const light = col === '#f2e2c0';
      ctx.fillStyle = col;
      ctx.fillRect(x, y, q, q);
      const ink = light ? 'rgba(200,85,61,0.55)' : 'rgba(255,248,230,0.45)';
      const kind = (r * 3 + k * 2) % 4;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, q, q);
      ctx.clip();
      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;
      if (kind === 0) {
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
          ctx.beginPath();
          ctx.arc(x + (i + 0.5 + (j % 2) * 0.5) * (q / 6), y + (j + 0.5) * (q / 6), 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 1) {
        ctx.lineWidth = 6;
        for (let i = -q; i < q * 2; i += 18) {
          ctx.beginPath();
          ctx.moveTo(x + i, y);
          ctx.lineTo(x + i + q, y + q);
          ctx.stroke();
        }
      } else if (kind === 2) {
        for (let i = 0; i < q; i += 16) {
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x + i, y, 8, q);
          ctx.fillRect(x, y + i, q, 8);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      // Stitching just inside each square and a soft seam shadow.
      ctx.strokeStyle = 'rgba(60,30,20,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, q - 2, q - 2);
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(255,250,235,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 9, y + 9, q - 18, q - 18);
      ctx.setLineDash([]);
    }
  }
  return toTexture(c, { repeat: true });
}

// Oval braided rug: concentric bands with braid marks, drawn on a disc.
// The rug mesh is a circle scaled into an oval, so circles here become ovals.
export function makeRugTexture() {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const bands = ['#9c3d2a', '#d99a3e', '#efe0c2', '#b5552f', '#6f7b3a', '#d9b26a', '#7d4a2c', '#c46a3c'];
  const bw = 26;
  let r = S / 2 - 2;
  let i = 0;
  const rand = seeded(7);
  while (r > bw) {
    const col = bands[i % bands.length];
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    // Braid marks: short slanted strokes around the band, alternating light and dark.
    const mid = r - bw / 2;
    const steps = Math.max(12, Math.floor((2 * Math.PI * mid) / 9));
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const dir = s % 2 === 0 ? 1 : -1;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x1 = cx + ca * (mid - bw * 0.38) - sa * dir * 3;
      const y1 = cx + sa * (mid - bw * 0.38) + ca * dir * 3;
      const x2 = cx + ca * (mid + bw * 0.38) + sa * dir * 3;
      const y2 = cx + sa * (mid + bw * 0.38) - ca * dir * 3;
      ctx.strokeStyle = dir > 0 ? 'rgba(255,240,215,0.22)' : 'rgba(40,20,10,0.25)';
      ctx.lineWidth = 3 + rand();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Dark line between bands.
    ctx.beginPath();
    ctx.arc(cx, cx, r - bw, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(40,20,10,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    r -= bw;
    i++;
  }
  return toTexture(c);
}

// Book spine: coloured cloth with bands and a label. Cached per colour and style.
const spineCache = new Map();
export function makeSpineTexture(color, style) {
  const key = `${color}|${style}`;
  if (spineCache.has(key)) return spineCache.get(key);
  const [c, ctx] = makeCanvas(64, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 64, 256);
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.28)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const accent = style % 2 === 0 ? 'rgba(245,215,130,0.9)' : 'rgba(255,250,240,0.85)';
  ctx.fillStyle = accent;
  if (style < 2) {
    ctx.fillRect(0, 16, 64, 6);
    ctx.fillRect(0, 234, 64, 6);
  } else {
    ctx.fillRect(0, 10, 64, 14);
  }
  // Label block with a couple of "title" strokes (no real text).
  ctx.fillStyle = style === 3 ? 'rgba(20,20,30,0.35)' : 'rgba(255,248,230,0.9)';
  ctx.fillRect(10, 70, 44, 90);
  ctx.fillStyle = 'rgba(40,30,20,0.6)';
  ctx.fillRect(18, 84, 28, 5);
  ctx.fillRect(18, 96, 22, 5);
  ctx.fillRect(18, 140, 16, 4);
  const t = toTexture(c);
  spineCache.set(key, t);
  return t;
}

// Alphabet block face: coloured face, inset border and a big letter.
const blockCache = new Map();
export function makeBlockFaceTexture(letter, bg, fg) {
  const key = `${letter}|${bg}|${fg}`;
  if (blockCache.has(key)) return blockCache.get(key);
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 108, 108);
  ctx.fillStyle = fg;
  ctx.font = 'bold 82px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 70);
  const t = toTexture(c);
  blockCache.set(key, t);
  return t;
}

// Poster: a cartoon rocket flying over a big moon, with an invented title.
export function makePosterTexture() {
  const W = 512;
  const H = 720;
  const [c, ctx] = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b2350');
  g.addColorStop(0.6, '#3a2f6b');
  g.addColorStop(1, '#6b3f74');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rand = seeded(99);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255,255,235,${0.4 + rand() * 0.6})`;
    const s = rand() < 0.1 ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(rand() * W, 140 + rand() * (H - 140), s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon with craters.
  const mx = 330;
  const my = 520;
  const mr = 210;
  const mg = ctx.createRadialGradient(mx - 60, my - 70, 20, mx, my, mr);
  mg.addColorStop(0, '#fff6d8');
  mg.addColorStop(1, '#e3c98c');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(170,140,90,0.35)';
  for (const [x, y, r] of [[260, 440, 34], [380, 520, 46], [300, 610, 26], [420, 420, 22], [220, 560, 18]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rocket, tilted, with flame.
  ctx.save();
  ctx.translate(170, 380);
  ctx.rotate(0.5);
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(-22, 80);
  ctx.quadraticCurveTo(0, 190, 22, 80);
  ctx.fill();
  ctx.fillStyle = '#fff1a8';
  ctx.beginPath();
  ctx.moveTo(-12, 80);
  ctx.quadraticCurveTo(0, 140, 12, 80);
  ctx.fill();
  ctx.fillStyle = '#d8403a';
  ctx.beginPath();
  ctx.moveTo(-38, 40);
  ctx.lineTo(-70, 95);
  ctx.lineTo(-30, 80);
  ctx.closePath();
  ctx.moveTo(38, 40);
  ctx.lineTo(70, 95);
  ctx.lineTo(30, 80);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.moveTo(0, -120);
  ctx.bezierCurveTo(48, -70, 44, 40, 34, 85);
  ctx.lineTo(-34, 85);
  ctx.bezierCurveTo(-44, 40, -48, -70, 0, -120);
  ctx.fill();
  ctx.fillStyle = '#d8403a';
  ctx.beginPath();
  ctx.moveTo(0, -120);
  ctx.bezierCurveTo(22, -100, 32, -80, 36, -62);
  ctx.lineTo(-36, -62);
  ctx.bezierCurveTo(-32, -80, -22, -100, 0, -120);
  ctx.fill();
  ctx.fillStyle = '#2f4b7c';
  ctx.beginPath();
  ctx.arc(0, -12, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(180,220,255,0.7)';
  ctx.beginPath();
  ctx.arc(-6, -18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Title.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = '#c8553d';
  ctx.lineWidth = 8;
  ctx.font = 'bold 78px "Arial Black", Arial, sans-serif';
  ctx.strokeText('LUNA LEAP', W / 2, 100);
  ctx.fillText('LUNA LEAP', W / 2, 100);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#f2e2c0';
  ctx.fillText('NEXT STOP: THE BIG ROUND MOON', W / 2, 140);
  return toTexture(c);
}

// Alarm clock dial showing ten past seven.
export function makeClockFaceTexture() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#fbf3df';
  ctx.fillRect(0, 0, S, S);
  ctx.translate(S / 2, S / 2);
  ctx.fillStyle = '#2b2b2b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-3, -112, 6, i % 3 === 0 ? 22 : 12);
    ctx.restore();
  }
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [n, x, y] of [['12', 0, -68], ['3', 70, 0], ['6', 0, 70], ['9', -70, 0]]) ctx.fillText(n, x, y);
  const hand = (angle, len, width) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillRect(-width / 2, -len, width, len + 10);
    ctx.restore();
  };
  hand(((7 + 10 / 60) / 12) * Math.PI * 2, 55, 8);
  hand((10 / 60) * Math.PI * 2, 85, 5);
  ctx.fillStyle = '#c8553d';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  return toTexture(c);
}

// The view out of the window: a soft sky gradient, a few clouds and low green hills.
export function makeSkyTexture() {
  const W = 1024;
  const H = 768;
  const [c, ctx] = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5ea8e6');
  g.addColorStop(0.55, '#a9d6f5');
  g.addColorStop(0.78, '#e6f4fc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const rand = seeded(3);
  for (const [x, y, w] of [[260, 250, 300], [700, 180, 240], [560, 420, 200], [120, 470, 160]]) {
    drawCloud(ctx, x, y, w, rand, { shade: '#d6e8f6' });
  }
  ctx.fillStyle = '#8fbf6a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.8);
  ctx.quadraticCurveTo(W * 0.25, H * 0.72, W * 0.5, H * 0.8);
  ctx.quadraticCurveTo(W * 0.75, H * 0.86, W, H * 0.76);
  ctx.lineTo(W, H);
  ctx.fill();
  ctx.fillStyle = '#6fa553';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.9);
  ctx.quadraticCurveTo(W * 0.4, H * 0.82, W, H * 0.92);
  ctx.lineTo(W, H);
  ctx.fill();
  return toTexture(c);
}

// Horizontal colour stripes for the spinning top (applied along the lathe profile).
export function makeStripeTexture(colors) {
  const [c, ctx] = makeCanvas(16, 256);
  const h = 256 / colors.length;
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, i * h, 16, h + 1);
  });
  return toTexture(c);
}
