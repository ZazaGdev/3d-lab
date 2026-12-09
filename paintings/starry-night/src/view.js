// The painting's view: where the painter's eye is, which way it looks, through what lens, and
// the fixed projection that paints the painting onto the scene from that eye.
//
// World axes: the eye stands on a hillside at EYE; east, the way the painting looks, is -Z;
// south (right of the painting) +X; west (behind) +Z; north -X. Metres.
import * as THREE from 'three';
import { FRAME, TX, HT } from './frame.js';

// The painting's size, horizon, field of view and frame (frame.js, free of three).
export { PAINT_W, PAINT_H, PAINT_ASPECT, HORIZON, H_FOV, FRAME, paintToTangent } from './frame.js';

// The eye: 1.6 m above the hillside under the viewer.
export const EYE = new THREE.Vector3(0, 1.6, 0);

// The picture's middle seen from the start camera: its elevation (radians) above level.
export const MIDDLE_PITCH = Math.atan((FRAME.top + FRAME.bottom) / 2);

/**
 * The fixed projection of the painting: world position (w = 1) or direction (w = 0) to the
 * painting's clip space from the start eye (level, facing east, lens shifted so the horizon
 * sits HORIZON of the way down). x/w and y/w run -1..1 across the painting's frame.
 */
export function paintingMatrix(eye = EYE) {
  const near = 1;
  const proj = new THREE.Matrix4().makePerspective(
    FRAME.left * near,
    FRAME.right * near,
    FRAME.top * near,
    FRAME.bottom * near,
    near,
    10,
  );
  const view = new THREE.Matrix4().makeTranslation(-eye.x, -eye.y, -eye.z);
  return proj.multiply(view);
}

// The same without the eye's position: for directions (the sky at infinity).
export function paintingRotationMatrix() {
  return paintingMatrix(new THREE.Vector3());
}

/**
 * The start view's lens for a window of `aspect`: the painting "contained" (full height on a
 * wide window, full width on a tall one), centred, with a vertical shift so the camera stays
 * level. shift is in half-heights of the picture, as setLens takes it: the picture's middle
 * sits -shift half-heights above the horizon (the painting's middle is above its horizon, so
 * the shift is negative).
 */
export function containLens(aspect) {
  const half = Math.max(HT / 2, TX / aspect);
  const middle = (FRAME.top + FRAME.bottom) / 2;
  return { fov: THREE.MathUtils.radToDeg(2 * Math.atan(half)), shift: -middle / half };
}

// The ordinary lens for looking round: a 60 degree vertical field, or wider on a tall window
// so the horizontal field stays 60 degrees.
export function lookLens(aspect) {
  const t = Math.tan(THREE.MathUtils.degToRad(30));
  return { fov: THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(t, t / aspect))), shift: 0 };
}

/**
 * A vertical lens shift as a view offset: the picture is a window into a taller frame whose
 * middle is level, moved by `shift` half-heights. setViewOffset sets the camera's aspect to
 * fullWidth / fullHeight, so the full width is the current aspect; only ratios count, so a
 * later resize keeps the shift.
 */
export function setLens(camera, fov, shift) {
  camera.fov = fov;
  if (Math.abs(shift) > 1e-5) camera.setViewOffset(camera.aspect, 1, 0, shift / 2, camera.aspect, 1);
  else camera.clearViewOffset();
}
