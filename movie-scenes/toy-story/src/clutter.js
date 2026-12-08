// The lived-in clutter of a child's room on a weekday afternoon, built by area. Returns the
// footprints of floor things big enough to bump into, for the walk-mode colliders.
import { Books } from './clutter-kit.js';
import { buildDeskClutter } from './clutter-desk.js';
import { buildBedClutter } from './clutter-bed.js';
import { buildWallClutter } from './clutter-walls.js';
import { buildTvCorner } from './clutter-tv.js';
import { buildFloorClutter } from './clutter-floor.js';
import { buildToyClutter } from './clutter-toys.js';

// `breathe()` lets the browser paint after the desk, so no single build task runs long.
export async function buildClutter(scene, breathe) {
  // Every book in the clutter is drawn by one shared pair of instanced meshes.
  const books = new Books();
  const footprints = [];
  buildDeskClutter(scene, books);
  await breathe();
  buildBedClutter(scene);
  buildWallClutter(scene, books);
  footprints.push(buildTvCorner(scene));
  footprints.push(...buildFloorClutter(scene, books));
  footprints.push(buildToyClutter(scene));
  books.build(scene);
  return footprints;
}
