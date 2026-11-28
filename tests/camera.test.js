import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCamera, setFrame, toScreen, toWorld, viewFrame, zoneRadii } from '../src/render/camera.js';

// The views of the map are data since 2.9.
const VIEWS = JSON.parse(readFileSync(new URL('../data/campaign.json', import.meta.url), 'utf8')).views;
import { project } from '../src/sim/geo.js';

function cornersOnScreen(cam, view) {
  const [x0, y0] = project(view.lon[0], view.lat[0]);
  const [x1, y1] = project(view.lon[1], view.lat[1]);
  return [toScreen(cam, x0, y0), toScreen(cam, x1, y1)];
}

// I8 of the audit: with a unit sheet open, the « Angleterre » view put Dover, Manston,
// Hawkinge and Calais under the sheet.
test('a view is framed in the part of the map that the unit sheet leaves free', () => {
  const cam = createCamera();
  cam.width = 1100;
  cam.height = 800;
  const dover = project(1.31, 51.13);
  const calais = project(1.85, 50.95);

  setFrame(cam, viewFrame(cam, VIEWS.england));
  assert.ok(toScreen(cam, ...calais)[0] > 700, 'without the inset, Calais is where a sheet on the right would be');

  for (const [inset, free] of [
    [{ right: 400 }, { x0: 0, x1: 700, y0: 0, y1: 800 }],
    [{ left: 400 }, { x0: 400, x1: 1100, y0: 0, y1: 800 }],
    [{ bottom: 300 }, { x0: 0, x1: 1100, y0: 0, y1: 500 }],
  ]) {
    setFrame(cam, viewFrame(cam, VIEWS.england, 30, inset));
    const [[ax, ay], [bx, by]] = cornersOnScreen(cam, VIEWS.england);
    for (const [x, y] of [[ax, ay], [bx, by], toScreen(cam, ...dover), toScreen(cam, ...calais)]) {
      assert.ok(x >= free.x0 + 29 && x <= free.x1 - 29, `x ${x.toFixed(0)} inside the free part ${JSON.stringify(inset)}`);
      assert.ok(y >= free.y0 + 29 && y <= free.y1 - 29, `y ${y.toFixed(0)} inside the free part ${JSON.stringify(inset)}`);
    }
  }
});

test('the circle of an aerodrome is drawn where its zone ends: an ellipse, wider than tall away from 50° N (2.12.3)', async () => {
  // The zone of an aerodrome (a route that ends in it can end in a landing) is measured in real
  // distance; the map's east-west kilometres are shorter than real ones in the north. Drawn
  // as a round circle, the zone was up to a sixth wider than its drawing, east and west.
  const { distance } = await import('../src/sim/geo.js');
  const { makeWorld } = await import('./helpers.js');
  const { airfieldsAround } = await import('../src/sim/squadron.js');
  const w = makeWorld('standard', {}, 'hiver-atlantique');
  const km = w.rules.squadron.landBubbleKm;
  const cam = createCamera();
  Object.assign(cam, { width: 1280, height: 720, scale: 4 });
  let widest = 1;
  for (const f of w.airfields) {
    Object.assign(cam, { cx: f.x, cy: f.y });
    const { rx, ry } = zoneRadii(cam, km, f.y);
    const [sx, sy] = toScreen(cam, f.x, f.y);
    // The edge of the drawing, east and north, is the edge of the zone.
    const east = toWorld(cam, sx + rx, sy);
    const north = toWorld(cam, sx, sy - ry);
    assert.ok(Math.abs(distance(f.x, f.y, east[0], east[1]) - km) < 0.01, `${f.id}: east`);
    assert.ok(Math.abs(distance(f.x, f.y, north[0], north[1]) - km) < 0.01, `${f.id}: north`);
    // Just inside the drawing a route can end in a landing there, just outside it cannot.
    const inside = toWorld(cam, sx + rx - 1, sy);
    const outside = toWorld(cam, sx + rx + 1, sy);
    assert.ok(airfieldsAround(w, inside[0], inside[1]).includes(f), `${f.id}: inside`);
    assert.ok(!airfieldsAround(w, outside[0], outside[1]).includes(f), `${f.id}: outside`);
    widest = Math.max(widest, rx / ry);
  }
  // In the north of the Atlantic map the difference is plain to see.
  assert.ok(widest > 1.1, `the widest ellipse is ${widest.toFixed(2)} times wider than tall`);
});
