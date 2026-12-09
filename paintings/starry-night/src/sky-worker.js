// The sky's painter off the page's main thread: decodes the sky layer's file, paints the six
// cube faces on OffscreenCanvases (sky-paint.js) and sends them back as ImageBitmaps. Where
// a worker cannot paint (no 2D OffscreenCanvas) it says so, and sky.js paints on the page.
import { paintSky } from './sky-paint.js';
import { decodeLayer } from './sample.js';

self.onmessage = async ({ data }) => {
  try {
    // On the CPU, as every painted canvas (brush.js makeCanvas).
    if (typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })) {
      throw new Error('no 2D OffscreenCanvas in a worker');
    }
    const image = await decodeLayer(data.blob);
    const { canvases, coverage } = await paintSky(image, { coverage: data.coverage });
    image.close();
    const faces = canvases.map((c) => c.transferToImageBitmap());
    self.postMessage({ faces, coverage }, faces);
  } catch (e) {
    self.postMessage({ error: String(e?.message ?? e) });
  }
};
