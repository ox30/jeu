// Camera over the world plane: centre (km), scale (pixels per km), smooth animated moves.

import { project, scaleX } from '../sim/geo.js';

// (The views of the map — the Atlantic, Great Britain, England — are data: data/campaign.json.)

export function createCamera() {
  return { cx: 0, cy: 0, scale: 0.2, width: 800, height: 600, anim: null, minScale: 0.05, maxScale: 14 };
}

/**
 * The radii on screen of a zone of `km` real kilometres round a place at latitude `y` of the
 * plane. The plane's east-west kilometres are real ones only at its middle latitude: farther
 * north the zone is drawn wider than tall, so that its edge is `km` away all round.
 */
export function zoneRadii(cam, km, y) {
  const ry = km * cam.scale;
  return { rx: ry / scaleX(y), ry };
}

export function toScreen(cam, x, y) {
  return [cam.width / 2 + (x - cam.cx) * cam.scale, cam.height / 2 - (y - cam.cy) * cam.scale];
}

export function toWorld(cam, sx, sy) {
  return [cam.cx + (sx - cam.width / 2) / cam.scale, cam.cy - (sy - cam.height / 2) / cam.scale];
}

/** World box [x0, y0, x1, y1] currently visible. */
export function visibleBox(cam) {
  const [x0, y1] = toWorld(cam, 0, 0);
  const [x1, y0] = toWorld(cam, cam.width, cam.height);
  return [x0, y0, x1, y1];
}

/**
 * Centre and scale that fit a lon/lat view in the screen, leaving `margin` pixels. `inset`
 * is what an open unit sheet hides on each side, in pixels ({ left, right, top, bottom }):
 * the view is then fitted in the part of the map left free.
 */
export function viewFrame(cam, view, margin = 30, inset = null) {
  const [x0, y0] = project(view.lon[0], view.lat[0]);
  const [x1, y1] = project(view.lon[1], view.lat[1]);
  const left = (inset && inset.left) || 0;
  const right = (inset && inset.right) || 0;
  const top = (inset && inset.top) || 0;
  const bottom = (inset && inset.bottom) || 0;
  const w = Math.max(60, cam.width - left - right - 2 * margin);
  const h = Math.max(60, cam.height - top - bottom - 2 * margin);
  const scale = clampScale(cam, Math.min(w / (x1 - x0), h / (y1 - y0)));
  return {
    cx: (x0 + x1) / 2 + (right - left) / 2 / scale,
    cy: (y0 + y1) / 2 - (bottom - top) / 2 / scale,
    scale,
  };
}

function clampScale(cam, s) {
  return Math.max(cam.minScale, Math.min(cam.maxScale, s));
}

export function setFrame(cam, frame) {
  cam.anim = null;
  cam.cx = frame.cx;
  cam.cy = frame.cy;
  cam.scale = frame.scale;
}

export function animateTo(cam, frame, duration = 0.9) {
  cam.anim = { from: { cx: cam.cx, cy: cam.cy, scale: cam.scale }, to: frame, t: 0, duration };
}

/** Zooms by `factor` keeping the world point under the screen point (sx, sy) in place. */
export function zoomAt(cam, sx, sy, factor) {
  cam.anim = null;
  const [wx, wy] = toWorld(cam, sx, sy);
  cam.scale = clampScale(cam, cam.scale * factor);
  const [wx2, wy2] = toWorld(cam, sx, sy);
  cam.cx += wx - wx2;
  cam.cy += wy - wy2;
}

export function panBy(cam, dxPixels, dyPixels) {
  cam.anim = null;
  cam.cx -= dxPixels / cam.scale;
  cam.cy += dyPixels / cam.scale;
}

/** Keeps the centre inside the world box. */
export function clampCentre(cam, box) {
  cam.cx = Math.max(box[0], Math.min(box[2], cam.cx));
  cam.cy = Math.max(box[1], Math.min(box[3], cam.cy));
}

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function updateCamera(cam, dt) {
  const a = cam.anim;
  if (!a) return;
  a.t += dt;
  const k = ease(Math.min(1, a.t / a.duration));
  // Zoom on a log scale, and move the centre so that the motion looks steady on screen.
  const ls = Math.log(a.from.scale) + (Math.log(a.to.scale) - Math.log(a.from.scale)) * k;
  cam.scale = Math.exp(ls);
  cam.cx = a.from.cx + (a.to.cx - a.from.cx) * k;
  cam.cy = a.from.cy + (a.to.cy - a.from.cy) * k;
  if (a.t >= a.duration) cam.anim = null;
}
