// The sky, painted smooth at the screen's full resolution behind the pixel-art island: a
// vertical gradient from deep blue to a warm pale haze, three layers of soft white clouds with
// blue-grey undersides, and a billowy cloud sea along the bottom. The island is drawn by the
// pixelation pass with a transparent background and laid over this (see skyOutput), so
// nothing in the sky goes through the pixel look. Each cloud layer is a cloud strip painted
// once at start-up on a canvas and wrapped round the sky, so turning the island slides the
// layers by different amounts (parallax), with no seam after a full turn; time only adds a
// slow drift. Everything is composited in encoded sRGB, the way the clouds are painted.
import * as THREE from 'three';
import { nodeObject, Fn, texture, screenUV, screenCoordinate, uniform, vec2, vec3, vec4, float, mix, smoothstep, fract, sin, dot, sRGBTransferOETF } from 'three/tsl';
import { PAL } from './palette.js';

const W = 2048;
const H = 512;
const TAU = Math.PI * 2;

const rgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const enc = (hex) => vec3(...rgb(hex).map((c) => c / 255));
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

// A soft round puff drawn three times (wrapped) so the strip tiles: a pale blue-grey shade
// disc low down first, then the white body above it, which leaves the shade as an underside.
function puffShade(g, x, y, r, shade, alpha = 0.9) {
  for (const dx of [-W, 0, W]) {
    const px = x + dx;
    if (px + r < 0 || px - r > W) continue;
    const gr = g.createRadialGradient(px, y + r * 0.3, 0, px, y + r * 0.3, r);
    gr.addColorStop(0, rgba(shade, alpha));
    gr.addColorStop(0.6, rgba(shade, alpha * 0.95));
    gr.addColorStop(1, rgba(shade, 0));
    g.fillStyle = gr;
    g.fillRect(px - r, y + r * 0.3 - r, r * 2, r * 2);
  }
}

// The white body of a puff: solid out to most of its radius, then a soft edge.
function puffBody(g, x, y, r, color = PAL.cloud) {
  for (const dx of [-W, 0, W]) {
    const px = x + dx;
    if (px + r < 0 || px - r > W) continue;
    const gr = g.createRadialGradient(px, y - r * 0.1, 0, px, y - r * 0.1, r * 0.96);
    gr.addColorStop(0, rgba(color, 1));
    gr.addColorStop(0.7, rgba(color, 1));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(px - r, y - r * 0.1 - r, r * 2, r * 2);
  }
}

// One cumulus: a dome of puffs with a flattened underside, drawn on its own small canvas and
// then stamped (wrapped) onto the strip.
function paintCloud(strip, cx, cy, w, h, rand) {
  const pad = h * 0.6;
  const cw = Math.ceil(w + pad * 2);
  const ch = Math.ceil(h * 2.2);
  const [c, g] = makeCanvas(cw, ch);
  const baseY = ch * 0.62;
  const n = Math.max(5, Math.round(w / (h * 0.36)));
  const puffs = [];
  for (let k = 0; k < n; k++) {
    const t = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
    const dome = Math.sqrt(Math.max(0, 1 - t * t * 0.92));
    const r = h * (0.2 + 0.4 * dome * (0.6 + 0.6 * rand()));
    puffs.push({ x: pad + w / 2 + (t * w) / 2 + (rand() - 0.5) * h * 0.2, y: baseY - dome * h * 0.3 * (0.4 + rand()), r });
  }
  // A few extra small puffs on top for a lumpy crown.
  for (let k = 0; k < Math.round(n / 2); k++) {
    const p = puffs[1 + Math.floor(rand() * (n - 2))];
    puffs.push({ x: p.x + (rand() - 0.5) * p.r, y: p.y - p.r * (0.5 + rand() * 0.4), r: p.r * (0.45 + rand() * 0.25) });
  }
  for (const p of puffs) puffShade(g, p.x, p.y, p.r, PAL.cloudShade);
  for (const p of puffs) puffBody(g, p.x, p.y, p.r);
  // Flatten the underside: fade everything below the base line away.
  g.globalCompositeOperation = 'destination-out';
  const fade = g.createLinearGradient(0, baseY + h * 0.06, 0, baseY + h * 0.34);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade;
  g.fillRect(0, baseY + h * 0.06, cw, ch);
  g.globalCompositeOperation = 'source-over';
  for (const dx of [-W, 0, W]) strip.drawImage(c, cx - cw / 2 + dx, cy - baseY);
}

function paintClouds({ seed, count, w, h, y }) {
  const [c, g] = makeCanvas(W, H);
  const rand = seeded(seed);
  for (let k = 0; k < count; k++) {
    const cw = w[0] + rand() * (w[1] - w[0]);
    const ch = h[0] + rand() * (h[1] - h[0]);
    const cx = ((k + rand() * 0.8) / count) * W;
    const cy = (y[0] + rand() * (y[1] - y[0])) * H;
    paintCloud(g, cx, cy, cw, ch, rand);
  }
  return c;
}

// A bank of billows seen from above: rows of big puffs from the back (higher up, bluer) to
// the front (lower, whiter), then solid cloud right to the bottom edge.
function paintSea({ seed, top, rows, r }) {
  const [c, g] = makeCanvas(W, H);
  const rand = seeded(seed);
  // Cloud under the first row, so no sky shows between the billows.
  const under = g.createLinearGradient(0, (top + 0.03) * H, 0, (top + 0.2) * H);
  under.addColorStop(0, 'rgba(160,190,226,0)');
  under.addColorStop(1, 'rgba(172,200,232,1)');
  g.fillStyle = under;
  g.fillRect(0, (top + 0.03) * H, W, H);
  const far = rgb('#d3e3f5');
  const near = rgb(PAL.cloud);
  for (let row = 0; row < rows; row++) {
    const f = row / (rows - 1);
    const y = (top + 0.05 + (0.92 - top) * f) * H;
    // Back rows are smaller and bluer (haze), front rows bigger and whiter.
    const body = '#' + far.map((c, k) => Math.round(c + (near[k] - c) * f).toString(16).padStart(2, '0')).join('');
    const puffs = [];
    for (let x = rand() * 40; x < W; ) {
      const pr = (r[0] + rand() * (r[1] - r[0])) * (0.55 + f * 0.7);
      puffs.push({ x, y: y + (rand() - 0.5) * pr * 0.9, r: pr });
      x += pr * (0.8 + rand() * 0.5);
    }
    for (const p of puffs) puffShade(g, p.x, p.y, p.r, '#8fadd6', 0.9);
    for (const p of puffs) puffBody(g, p.x, p.y, p.r, body);
  }
  return c;
}

// Straight canvas pixels to a premultiplied texture (so the linear filter does not leave a
// dark fringe round the soft edges), wrapped sideways, clamped up and down.
function stripTexture(canvas) {
  const src = canvas.getContext('2d').getImageData(0, 0, W, H).data;
  const data = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    data[i] = Math.round((src[i] * a) / 255);
    data[i + 1] = Math.round((src[i + 1] * a) / 255);
    data[i + 2] = Math.round((src[i + 2] * a) / 255);
    data[i + 3] = a;
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

// Where each strip sits: `bottom` and `height` are fractions of the screen's height (the
// strip's 512 rows span `height`), `turns` is how many strip widths it slides in one full
// turn of the island (a whole number, so it meets itself), `drift` the strip widths per
// second, `alpha` its opacity.
const LAYERS = [
  { name: 'far', bottom: 0.32, height: 0.44, turns: 1, drift: 0.0012, alpha: 0.85, paint: () => paintClouds({ seed: 3, count: 12, w: [150, 280], h: [24, 40], y: [0.25, 0.8] }) },
  { name: 'mid', bottom: 0.14, height: 0.8, turns: 2, drift: 0.0022, alpha: 0.95, paint: () => paintClouds({ seed: 7, count: 7, w: [240, 420], h: [46, 78], y: [0.3, 0.88] }) },
  { name: 'near', bottom: 0.08, height: 0.92, turns: 3, drift: 0.0035, alpha: 1, paint: () => paintClouds({ seed: 11, count: 4, w: [380, 600], h: [80, 120], y: [0.5, 0.88] }) },
  { name: 'seaBack', bottom: -0.04, height: 0.36, turns: 3, drift: 0.0016, alpha: 1, paint: () => paintSea({ seed: 21, top: 0.3, rows: 6, r: [46, 78] }) },
  { name: 'seaFront', bottom: -0.06, height: 0.3, turns: 4, drift: 0.0026, alpha: 1, paint: () => paintSea({ seed: 31, top: 0.5, rows: 3, r: [56, 92] }) },
];
// A soft wisp laid over the island's lowest tip. The clouds are tall enough for a soft
// underside, and the shader fades the whole layer out from the screen's bottom edge upward
// (see skyOutput), so it has no hard line across the hanging rock in any view.
const WISP = { name: 'wisp', bottom: -0.04, height: 0.3, turns: 5, drift: 0.004, alpha: 0.45, paint: () => paintClouds({ seed: 41, count: 6, w: [420, 700], h: [60, 90], y: [0.56, 0.76] }) };
// The wisp is fully there under this height on the screen (0 is the bottom edge) and gone
// above the second.
const WISP_FADE = [0.035, 0.13];

export function buildSky() {
  // `wisp` is the bottom wisp's strength: 1 at the start zoom, fading out as the camera zooms
  // in so it never lies over the castle in a close view (see updateSky).
  const uniforms = { az: uniform(0), time: uniform(0), aspect: uniform(1.78), wisp: uniform(1) };
  const layers = [...LAYERS, WISP].map((l) => ({ ...l, tex: stripTexture(l.paint()) }));
  const textures = layers.map((l) => l.tex);
  return { uniforms, layers, textures };
}

// One layer's premultiplied colour at this pixel: yUp is 0 at the bottom of the screen, 1 at
// the top.
function sampleLayer(sky, l, yUp) {
  const { az, time, aspect } = sky.uniforms;
  const u = screenUV.x.mul(aspect.div(4 * l.height)).add(az.mul(l.turns)).add(time.mul(l.drift));
  const v = float(l.bottom + l.height).sub(yUp).div(l.height);
  const s = texture(l.tex, vec2(u, v));
  return vec4(s.rgb.mul(l.alpha), s.a.mul(l.alpha));
}

// The pipeline's output: the pixelated scene (transparent where nothing is) over the painted
// sky, with the wisp over both, written as encoded sRGB (the pipeline's own output transform
// is off, see main.js).
export function skyOutput(sky, scenePass) {
  return Fn(() => {
    const yUp = float(1).sub(screenUV.y);
    // The gradient, with a hair of noise (under one 8-bit step) so it never bands.
    const noise = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).div(255);
    let col = mix(enc(PAL.skyLow), enc(PAL.skyMid), smoothstep(0.28, 0.6, yUp));
    col = mix(col, enc(PAL.skyTop), smoothstep(0.55, 1.0, yUp)).add(noise);
    const place = (l, mask = float(1)) => {
      const s = sampleLayer(sky, l, yUp).mul(mask);
      col = s.rgb.add(col.mul(float(1).sub(s.a)));
    };
    for (const l of sky.layers.slice(0, -1)) place(l);
    const scene = nodeObject(scenePass).toVar();
    col = mix(col, sRGBTransferOETF(scene.rgb), scene.a);
    place(sky.layers[sky.layers.length - 1], float(1).sub(smoothstep(WISP_FADE[0], WISP_FADE[1], yUp)).mul(sky.uniforms.wisp));
    return vec4(col, 1);
  })();
}

const _t = new THREE.Vector2();

// Per frame: the camera's azimuth (in turns) and the time, as uniforms.
export function updateSky(sky, t, camera, target) {
  _t.set(camera.position.x - target.x, camera.position.z - target.z);
  sky.uniforms.az.value = Math.atan2(_t.x, _t.y) / TAU;
  sky.uniforms.time.value = t;
  sky.uniforms.wisp.value = THREE.MathUtils.clamp((1.3 - camera.zoom) / 0.3, 0, 1);
  sky.uniforms.aspect.value = (camera.right - camera.left) / (camera.top - camera.bottom);
}
