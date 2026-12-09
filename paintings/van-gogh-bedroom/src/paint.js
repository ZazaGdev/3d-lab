// The painted look: brush-stroke canvas textures painted in code and the flat-tint (unlit)
// materials that show them. Every colour used by the scene is sampled from the reference
// (the painting as it looks today) and
// listed in COLORS with the patch it came from.
import * as THREE from 'three';
import { texture, normalWorld, dot, vec3, vec4, float, uniform } from 'three/tsl';

// Sampled from the 1800 px reference: mean colours of small patches, and for the stroke
// palettes the darkest tenth, the middle fifth and the lightest tenth of a patch's pixels
// (unless a line says otherwise).
export const COLORS = {
  // Walls: the 10-25th, 40-60th and 80-95th percentiles of a patch, so the dabs stay as
  // soft and flat a blue as the painting's.
  // Back wall (window wall), patches beside the window and under the landscape picture.
  backWall: { dark: '#8cb0c6', mid: '#94b7cc', light: '#9ec0d4' },
  // Left wall, above the towel's hook.
  leftWall: { dark: '#afc4cc', mid: '#b6cad3', light: '#bfd2da' },
  // Right wall, below the first portrait.
  rightWall: { dark: '#a7c0cc', mid: '#aec6d1', light: '#b7ccd8' },
  // The small triangle of ceiling at the top, right of the landscape picture.
  ceiling: { dark: '#87a8c1', mid: '#99b6ca', light: '#a8c2d3' },
  // Floor, middle of the painting's floor (x 300-700, y 900-1400).
  floor: { dark: '#947358', mid: '#b58a73', light: '#caa38b' },
  // The green joint lines painted across the floor.
  floorJoint: '#5a7c4e',
  // Blue line where the back wall meets the floor (under the dressing table).
  skirting: '#4b7391',
  // Blue line in the corner between the back wall and the right wall.
  cornerLine: '#7495b5',
  // Blue line where the walls meet the ceiling.
  ceilingLine: '#87a8c1',
  // Window: dark green of the outer frame, the green of the casements, and the yellow-green
  // seen through the panes (the closed shutters) with its lightest strokes.
  windowFrame: '#18403b',
  windowGreen: { dark: '#0d2720', mid: '#1e6344', light: '#245f42' },
  shutters: { dark: '#7c844f', mid: '#a6ac66', light: '#c8c581', highlight: '#e7de91' },
  // Left door leaf, its casing's dark blue strip and light strip.
  leftDoor: { dark: '#8caec9', mid: '#99bbd9', light: '#a7c8e4' },
  leftDoorLine: '#6d9ac3',
  leftCasing: '#c3cacc',
  // Right door leaf (lower half) and the blue lines round its casing.
  rightDoor: { dark: '#739bc4', mid: '#85aaca', light: '#98bada' },
  rightCasingLine: '#6988b6',
  // The doors' panel lines in the painting's dark door blue, strong enough to win over the
  // leaf's strokes (about twice the casing lines' contrast).
  leftDoorPanel: '#4a7fb3',
  rightDoorPanel: '#456fb4',

  // Furniture and objects: palettes are the 10-25th, 40-60th and 80-95th percentiles of a
  // patch; single lines are the darkest twentieth of a patch across the line.
  // Bed: the footboard's face (chrome yellow), the orange lines between its planks and
  // under its top rail.
  bed: { dark: '#ca9613', mid: '#d5a110', light: '#dca915' },
  bedLine: '#b06c10',
  // The bed's sheet and pillows (pale lemon green) and the blood-red blanket. The pillow
  // patch's dark tenth is its brown contour (#9b722f), so its dark is the sheet's.
  sheet: { dark: '#b3a760', mid: '#c7c163', light: '#d2cd68' },
  pillow: { dark: '#b3a760', mid: '#cabe56', light: '#d8d260' },
  blanket: { dark: '#98380f', mid: '#9f3e13', light: '#a9562d' },
  // Chairs: the legs' yellow, the rush seat's green and its red-brown lines.
  chair: { dark: '#aa8d13', mid: '#c2a111', light: '#d1af18' },
  rush: { dark: '#9d9b59', mid: '#a6a860', light: '#aeb16a' },
  rushLine: '#7b5a2c',
  // Dressing table: the orange of its legs and apron; the top is near that orange, with
  // light yellow-brown strokes for the painting's paler patches.
  table: { dark: '#955511', mid: '#ad6312', light: '#b8742f' },
  tableTop: { dark: '#9a5716', mid: '#b06a1e', light: '#c79a52' },
  // On the table: the blue basin, the jug, the glass carafe and bottles, the brown box.
  basin: { dark: '#346791', mid: '#4f88b3', light: '#95adb8' },
  jug: { dark: '#6492bd', mid: '#88afcc', light: '#9abfdc' },
  glass: { dark: '#8ba2b1', mid: '#a3bac8', light: '#bacfdd' },
  box: { dark: '#a26210', mid: '#ab7329', light: '#c5b693' },
  // Mirror: its black frame and the pale green-white of the glass.
  mirrorFrame: '#1b2328',
  mirrorGlass: { dark: '#73a99f', mid: '#adcac6', light: '#d0e0de' },
  // Towel: its yellow-green (the patch's saturated pixels) and the red-brown stripes.
  towel: { dark: '#809078', mid: '#97a989', light: '#aebb89' },
  towelStripe: '#763d16',
  // Peg rail, the blue smock, the teal and the navy clothes, the straw hat. The small
  // clothes' and the hat's patches take in wall, so their percentiles are of the patch's
  // saturated pixels only (the navy cloth's: its dark ones).
  pegRail: { dark: '#855e22', mid: '#986d28', light: '#a17f46' },
  smock: { dark: '#1b6b83', mid: '#2b7b92', light: '#4790a5' },
  tealCloth: { dark: '#39696a', mid: '#69735a', light: '#79928e' },
  navyCloth: { dark: '#101f24', mid: '#153137', light: '#374f4e' },
  hat: { dark: '#7b7c45', mid: '#b39a2e', light: '#c6aa35' },
  // Cords the pictures and the mirror hang from.
  cord: '#1c2a2a',
};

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

// Painted on the CPU: on a GPU canvas Chrome compiles its own raster shaders on the GPU
// process's main thread, which every tab shares (the cloud bedroom's lesson).
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

export function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  made.push(t);
  return t;
}

// Sharper strokes at grazing angles (floor, walls) once the renderer exists.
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

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// A colour near `hex`: the same shift on all channels (lighter or darker) plus a smaller
// shift per channel, so strokes vary the way mixed paint does.
export function jitter(hex, amount, rand) {
  const [r, g, b] = hexToRgb(hex);
  const all = (rand() - 0.5) * 2 * amount * 255;
  const one = () => (rand() - 0.5) * amount * 0.6 * 255;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + all + one())));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

// Pick from a palette { dark, mid, light } with weights: mostly the middle tint.
function pick(palette, rand, weights = [0.25, 0.5, 0.25]) {
  const x = rand();
  if (x < weights[0]) return palette.dark;
  if (x < weights[0] + weights[1]) return palette.mid;
  return palette.light;
}

/**
 * One layer of brush strokes over a rectangle of the canvas (pixels). Each stroke is a
 * short, slightly curved line with round ends.
 * angle: stroke direction in canvas radians (0 = to the right, PI/2 = down); spread: how far
 * a stroke may turn from it; len and width: [min, max] in pixels; count: number of strokes.
 * wrap: a stroke running off one edge comes back in at the opposite one, so the canvas tiles.
 */
export function strokes(ctx, rand, { rect, count, palette, weights, len, width, angle, spread, curve = 0.25, alpha = [0.75, 1], amount = 0.05, wrap = false }) {
  const [x0, y0, w, h] = rect;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const cx = x0 + rand() * w;
    const cy = y0 + rand() * h;
    const a = angle + (rand() - 0.5) * 2 * spread;
    const L = len[0] + rand() * (len[1] - len[0]);
    const dx = (Math.cos(a) * L) / 2;
    const dy = (Math.sin(a) * L) / 2;
    const bend = (rand() - 0.5) * 2 * curve * L;
    ctx.globalAlpha = alpha[0] + rand() * (alpha[1] - alpha[0]);
    ctx.strokeStyle = jitter(typeof palette === 'string' ? palette : pick(palette, rand, weights), amount, rand);
    ctx.lineWidth = width[0] + rand() * (width[1] - width[0]);
    const reach = L / 2 + ctx.lineWidth;
    const xs = wrap ? [0, cx - reach < 0 ? cw : 0, cx + reach > cw ? -cw : 0] : [0];
    const ys = wrap ? [0, cy - reach < 0 ? ch : 0, cy + reach > ch ? -ch : 0] : [0];
    for (const ox of new Set(xs)) {
      for (const oy of new Set(ys)) {
        ctx.beginPath();
        ctx.moveTo(cx - dx + ox, cy - dy + oy);
        ctx.quadraticCurveTo(cx - Math.sin(a) * bend + ox, cy + Math.cos(a) * bend + oy, cx + dx + ox, cy + dy + oy);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * A hand-painted line through `points` (pixels): overlapping short strokes with a little
 * wobble and width change, the way the painting draws its contours.
 */
export function paintLine(ctx, rand, points, { width, color, amount = 0.04, wobble = 0.25, alpha = 0.95 }) {
  ctx.lineCap = 'round';
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 0.5) continue;
    const nx = -(by - ay) / segLen;
    const ny = (bx - ax) / segLen;
    // Pieces of a few line widths each, overlapping by a third.
    const piece = Math.max(width * 4, 12);
    const n = Math.max(1, Math.ceil(segLen / piece));
    for (let k = 0; k < n; k++) {
      const t0 = Math.max(0, (k - 0.33) / n);
      const t1 = Math.min(1, (k + 1) / n);
      const o0 = (rand() - 0.5) * 2 * wobble * width;
      const o1 = (rand() - 0.5) * 2 * wobble * width;
      ctx.globalAlpha = alpha * (0.85 + rand() * 0.15);
      ctx.strokeStyle = jitter(color, amount, rand);
      ctx.lineWidth = width * (0.8 + rand() * 0.4);
      ctx.beginPath();
      ctx.moveTo(ax + (bx - ax) * t0 + nx * o0, ay + (by - ay) * t0 + ny * o0);
      ctx.lineTo(ax + (bx - ax) * t1 + nx * o1, ay + (by - ay) * t1 + ny * o1);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * A canvas for a surface of w x h metres at pxPerM, filled with the palette's middle tint.
 * Returns the canvas, its context, a seeded random and `m(v)`, which turns metres into pixels.
 */
export function surface(w, h, pxPerM, base, seed) {
  const cw = Math.max(16, Math.min(2048, Math.round(w * pxPerM)));
  const ch = Math.max(16, Math.min(2048, Math.round(h * pxPerM)));
  const [canvas, ctx] = makeCanvas(cw, ch);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, cw, ch);
  const sx = cw / w;
  const sy = ch / h;
  const m = (v) => v * Math.min(sx, sy);
  return { canvas, ctx, rand: seeded(seed), m, sx, sy, cw, ch };
}

/**
 * Short, broad dabs in every direction, mostly upright, as the painting's walls and
 * ceiling: the whole canvas covered about `cover` times, mostly in the middle tint and
 * half see-through, so neighbouring dabs blend as wet paint does.
 */
export function dabs(s, palette, { cover = 1.3, len = [0.07, 0.16], width = [0.025, 0.05], angle = Math.PI / 2, spread = 0.9, amount = 0.03, wrap = false } = {}) {
  const { ctx, rand, m, cw, ch } = s;
  const area = (cw / m(1)) * (ch / m(1));
  const meanArea = ((len[0] + len[1]) / 2) * ((width[0] + width[1]) / 2);
  strokes(ctx, rand, {
    rect: [0, 0, cw, ch],
    count: Math.round((area * cover) / meanArea),
    palette,
    weights: [0.18, 0.62, 0.2],
    len: [m(len[0]), m(len[1])],
    width: [m(width[0]), m(width[1])],
    angle,
    spread,
    curve: 0.15,
    alpha: [0.55, 0.85],
    amount,
    wrap,
  });
}

// Metres one repeat of a grain texture covers: shapes.js gives grained geometry UVs of
// metres divided by this.
export const GRAIN_SIZE = 0.5;

/**
 * A tiling texture for wood, cloth and the like, GRAIN_SIZE metres square: strokes along
 * the canvas's v direction (up the texture) all over, so geometry whose UVs run along its
 * grain (see shapes.js) shows strokes that follow the grain. The texture repeats.
 */
export function grainTexture(palette, { seed, px = 256, len = [0.06, 0.2], width = [0.008, 0.02], spread = 0.08, curve = 0.08, cover = 1.6, amount = 0.04, highlight } = {}) {
  const size = GRAIN_SIZE;
  const [canvas, ctx] = makeCanvas(px, px);
  ctx.fillStyle = palette.mid;
  ctx.fillRect(0, 0, px, px);
  const rand = seeded(seed);
  const m = (v) => (v / size) * px;
  const meanArea = ((len[0] + len[1]) / 2) * ((width[0] + width[1]) / 2);
  strokes(ctx, rand, {
    rect: [0, 0, px, px],
    count: Math.round((size * size * cover) / meanArea),
    palette,
    weights: [0.22, 0.56, 0.22],
    len: [m(len[0]), m(len[1])],
    width: [m(width[0]), m(width[1])],
    angle: Math.PI / 2,
    spread,
    curve,
    alpha: [0.6, 0.95],
    amount,
    wrap: true,
  });
  if (highlight) {
    strokes(ctx, rand, {
      rect: [0, 0, px, px],
      count: Math.round(size * size * 60),
      palette: highlight,
      len: [m(len[0] * 0.6), m(len[1] * 0.8)],
      width: [m(width[0] * 0.4), m(width[1] * 0.5)],
      angle: Math.PI / 2,
      spread,
      curve: 0.08,
      alpha: [0.5, 0.85],
      amount: 0.05,
      wrap: true,
    });
  }
  const t = toTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// A one-colour texture, for the plain sides of things.
export function solidTexture(color) {
  const [canvas, ctx] = makeCanvas(16, 16);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 16, 16);
  return toTexture(canvas);
}

// A texture from a loaded image (the wall pictures' crops), uploaded with the painted ones.
export function imageTexture(image) {
  const t = new THREE.Texture(image);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  made.push(t);
  return t;
}

// Unlit materials: the painting has no cast shadows and almost no shading. `tone` gives a
// face a gentle fixed lightness by its direction (faces toward TONE_DIR lighter), so the
// sides of a box still read apart; 0 leaves the texture's colour exactly as painted.
// The tone is a uniform, not a constant in the shader, so every flat material builds the
// same shader code and they all share one pipeline per side.
const TONE_DIR = new THREE.Vector3(-0.35, 0.8, 0.5).normalize();
const materialCache = new Map();

export function flatMaterial(map, { tone = 0, side = THREE.FrontSide } = {}) {
  const key = `${map.uuid}|${tone}|${side}`;
  if (materialCache.has(key)) return materialCache.get(key);
  const mat = new THREE.MeshBasicNodeMaterial({ side });
  const t = uniform(tone);
  const facing = dot(normalWorld, vec3(TONE_DIR.x, TONE_DIR.y, TONE_DIR.z)).mul(0.5).add(0.5);
  const k = float(1).sub(t).add(facing.mul(t).mul(2));
  mat.colorNode = texture(map).mul(vec4(k, k, k, 1));
  materialCache.set(key, mat);
  return mat;
}
