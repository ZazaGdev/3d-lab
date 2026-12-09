// Reading the painting's layer images on the CPU, for the painted world to take its colours and
// stroke directions where it meets the painting: a sharp sample (each stroke's own colour), a
// heavily blurred one (the smooth base under the strokes) and the local stroke direction (the
// structure tensor of the sharp sample). Free of three, so the sky's worker can use it too.
import { makeCanvas } from './brush.js';

/**
 * A layer image's file decoded off the main thread: an ImageBitmap, upright, its alpha not
 * premultiplied and its colours as stored (as three's ImageBitmapLoader makes them).
 */
export function decodeLayer(blob) {
  return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/**
 * A sampler over one layer image whose place in the painting is `rect` (px of the painting:
 * x, y, w, h). `step` is how many painting px one sample covers, `blur` the radius of the
 * heavy blur in painting px.
 */
export function layerSampler(image, rect, { step = 4, blur = 0 } = {}) {
  const w = Math.max(2, Math.round(rect[2] / step));
  const h = Math.max(2, Math.round(rect[3] / step));
  const [, g] = makeCanvas(w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  if (image) g.drawImage(image, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  const sx = w / rect[2];
  const sy = h / rect[3];
  const toSample = (px, py) => [(px - rect[0]) * sx - 0.5, (py - rect[1]) * sy - 0.5];

  // The nearest sample: [r, g, b, alpha 0..1], or null outside the image.
  function colour(px, py) {
    const [x, y] = toSample(px, py);
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return null;
    const i = (iy * w + ix) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3] / 255];
  }

  // The heavy blur, alpha-weighted (premultiplied), made on first use.
  let soft = null;
  function makeSoft() {
    const r = Math.max(1, Math.round(blur * sx));
    const n = w * h;
    let p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = data[i * 4 + 3] / 255;
      p[i * 4] = data[i * 4] * a;
      p[i * 4 + 1] = data[i * 4 + 1] * a;
      p[i * 4 + 2] = data[i * 4 + 2] * a;
      p[i * 4 + 3] = a;
    }
    // Three box passes each way: close to a Gaussian.
    for (let pass = 0; pass < 3; pass++) {
      p = boxBlur(p, w, h, r, true);
      p = boxBlur(p, w, h, r, false);
    }
    soft = p;
  }
  function blurred(px, py) {
    if (!soft) makeSoft();
    const [x, y] = toSample(px, py);
    const ix = Math.min(w - 1, Math.max(0, Math.round(x)));
    const iy = Math.min(h - 1, Math.max(0, Math.round(y)));
    const i = (iy * w + ix) * 4;
    const a = soft[i + 3];
    if (a < 1e-3) return null;
    return [soft[i] / a, soft[i + 1] / a, soft[i + 2] / a, a];
  }

  // The structure tensor of the luminance, smoothed over a few samples, made on first use.
  let tensor = null;
  function makeTensor() {
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    const t = new Float32Array(w * h * 4);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = lum[i + 1 - w] + 2 * lum[i + 1] + lum[i + 1 + w] - lum[i - 1 - w] - 2 * lum[i - 1] - lum[i - 1 + w];
        const gy = lum[i - 1 + w] + 2 * lum[i + w] + lum[i + 1 + w] - lum[i - 1 - w] - 2 * lum[i - w] - lum[i + 1 - w];
        t[i * 4] = gx * gx;
        t[i * 4 + 1] = gy * gy;
        t[i * 4 + 2] = gx * gy;
        t[i * 4 + 3] = 1;
      }
    }
    // Smoothed over about half a stroke's length.
    const r = Math.max(1, Math.round(6 / step));
    let s = t;
    for (let pass = 0; pass < 2; pass++) {
      s = boxBlur(s, w, h, r * 3, true);
      s = boxBlur(s, w, h, r * 3, false);
    }
    tensor = s;
  }
  /**
   * The local stroke direction at a painting point: [dx, dy] (painting px, unit) along the
   * strokes, and how clear it is (0..1), or null outside the image.
   */
  function direction(px, py) {
    if (!tensor) makeTensor();
    const [x, y] = toSample(px, py);
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return null;
    const i = (iy * w + ix) * 4;
    // Gradients per painting px: per sample times samples per px.
    const jxx = tensor[i] * sx * sx;
    const jyy = tensor[i + 1] * sy * sy;
    const jxy = tensor[i + 2] * sx * sy;
    const tr = jxx + jyy;
    if (tr < 1e-6) return null;
    // The gradient's main direction; the strokes run across it.
    const theta = 0.5 * Math.atan2(2 * jxy, jxx - jyy) + Math.PI / 2;
    const coherence = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / tr;
    return [Math.cos(theta), Math.sin(theta), coherence];
  }

  return { colour, blurred, direction, rect };
}

// One box-blur pass of radius r over an RGBA float image, along x or y (edges held).
function boxBlur(src, w, h, r, alongX) {
  const out = new Float32Array(src.length);
  const n = alongX ? w : h;
  const lines = alongX ? h : w;
  const k = 1 / (2 * r + 1);
  for (let line = 0; line < lines; line++) {
    const at = (j) => (alongX ? line * w + Math.min(n - 1, Math.max(0, j)) : Math.min(n - 1, Math.max(0, j)) * w + line) * 4;
    const acc = [0, 0, 0, 0];
    for (let j = -r; j <= r; j++) {
      const i = at(j);
      for (let c = 0; c < 4; c++) acc[c] += src[i + c];
    }
    for (let j = 0; j < n; j++) {
      const o = at(j);
      for (let c = 0; c < 4; c++) out[o + c] = acc[c] * k;
      const add = at(j + r + 1);
      const sub = at(j - r);
      for (let c = 0; c < 4; c++) acc[c] += src[add + c] - src[sub + c];
    }
  }
  return out;
}
