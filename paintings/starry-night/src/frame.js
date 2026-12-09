// The painting's frame as the start eye sees it, and its painted ridges: plain numbers from
// layers.json, free of three and the page, so the sky's painter can use them in a worker
// (sky-worker.js). view.js and layers.js pass them on.
import layout from '../assets/layers.json';

// The painting's size in the layer images (px) and the fraction of its height that lies above
// the horizon (the foot of the hill ranges, read off the reference by the layer-cutting script).
export const PAINT_W = layout.size[0];
export const PAINT_H = layout.size[1];
export const PAINT_ASPECT = PAINT_W / PAINT_H;
export const HORIZON = layout.horizon;

// Horizontal field of view across the painting's width.
export const H_FOV = 64;

// The painting's frame in tangent units (x right, y up) as seen from the level start camera:
// its half width TX, its height HT.
export const TX = Math.tan((H_FOV / 2) * (Math.PI / 180));
export const HT = (2 * TX) / PAINT_ASPECT;
export const FRAME = { left: -TX, right: TX, top: HORIZON * HT, bottom: -(1 - HORIZON) * HT };

// Painting px (x right, y down from the top) to a direction's tangents from the start eye.
export function paintToTangent(px, py) {
  return [FRAME.left + (px / PAINT_W) * (FRAME.right - FRAME.left), FRAME.top - (py / PAINT_H) * HT];
}

/**
 * The painted ridge of a layer (its top edge, rows from the top) at painting column px, from
 * layers.json (in the frame and its margins), or null where the layer has none.
 */
export function ridgeAt(name, px) {
  const r = layout.ridges[name];
  const step = layout.ridges.step;
  const i = Math.max(0, Math.min(r.length - 1, (px - layout.ridges.x0) / step));
  const i0 = Math.floor(i);
  const i1 = Math.min(r.length - 1, i0 + 1);
  const a = r[i0] ?? r[i1];
  const b = r[i1] ?? r[i0];
  if (a == null) return null;
  return a + (b - a) * (i - i0);
}
