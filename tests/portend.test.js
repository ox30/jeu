// A line that ends in the circle of a port (2.12.3, Florian's rule of 28 November 2026): the
// end of the route becomes « enter that port », whatever the ship was told before; told
// otherwise afterwards (another port, a convoy to meet, a stop), it does that instead. The
// same for a convoy and for an escort group, with direct orders and by radio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, makeKanalkampf, makeWorld, run, runTo } from './helpers.js';
import { setDictionary } from '../src/core/i18n.js';
import { distance, project } from '../src/sim/geo.js';
import { endsInPort, routeConvoy } from '../src/sim/convoy.js';
import { escortHome, joinConvoy } from '../src/sim/orders.js';
import { endHunt, startHunt } from '../src/sim/asw.js';
import { ownLineIntoPort, setShipEndAction, shipEndNow, shipEndOpen } from '../src/sim/naval.js';
import { orderChannel, pendingOrders, sendOrder } from '../src/sim/comms.js';
import { seaPart, seaPath } from '../src/sim/searoute.js';
import { fillMissingFields } from '../src/sim/entities.js';
import { restore, snapshot } from '../src/save/game.js';

setDictionary(data.fr);

const H = 3600;
const at = (lon, lat) => project(lon, lat);
const names = (w, u) => pendingOrders(w, u).map((s) => s.name);
const toRelief = (w) => run(w, 4 * H, (e) => e.type === 'orderDelivered' || e.type === 'orderFailed');

/** HX 102 at sea at (lon, lat), nothing to follow; no U-boat. Orders reach it at once unless told otherwise. */
function convoyAt(lon, lat, overrides = {}) {
  const w = makeWorld('standard', { seaComms: 'direct', ...overrides }, 'hiver-atlantique');
  runTo(w, 6 * H + 60);
  const c = w.convoys.find((x) => x.type === 'ocean');
  const [x, y] = at(lon, lat);
  Object.assign(c, { x, y, px: x, py: y, route: [], routeLocked: 0, destination: null, plan: [], legState: null, heading: 90, course: 90, est: null, fix: null });
  for (const u of w.uboats) Object.assign(u, { state: 'gone', goneAt: w.t });
  return { w, c };
}

/** A convoy on the high seas under radio silence, under way: its orders wait for the relief. */
function silentConvoy() {
  const g = convoyAt(-25, 55, { seaComms: 'silence' });
  g.c.route = [[g.c.x + 4000, g.c.y]];
  run(g.w, 600);
  assert.equal(orderChannel(g.w, g.c), 'radio');
  return g;
}

/** A line past the entrance of the North Channel that ends 5 km from the Clyde, inside its circle. */
function intoTheClyde(w) {
  const clyde = w.byId.port.get('clyde');
  return [at(-12, 56.2), at(-8.6, 56.05), [clyde.x - 5, clyde.y]];
}

/** A group of Kanalkampf at sea at (lon, lat), nothing to follow. */
function groupAt(w, id, lon, lat) {
  const e = w.escorts.find((x) => x.id === id);
  const [x, y] = at(lon, lat);
  Object.assign(e, { state: 'atSea', berthed: false, x, y, px: x, py: y, route: [], routeLocked: 0, routeHead: 0, plan: [], legState: null, destination: null, homeward: false, joinTarget: null, escorting: null });
  return e;
}

/** EG 1 in the Firth of Clyde, and a line of two points that ends in the circle of the Clyde. */
function groupOffTheClyde() {
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.0, 55.6);
  const clyde = w.byId.port.get('clyde');
  const line = [[(e.x + clyde.x + 4) / 2, (e.y + clyde.y + 6) / 2], [clyde.x + 4, clyde.y + 6]];
  const hx = w.convoys.find((c) => c.id === 'hx55');
  return { w, e, clyde, line, hx };
}

test('a line is known to end in the circle of a port, for the ports that take the ship', () => {
  const { w, c } = convoyAt(-25, 55);
  const clyde = w.byId.port.get('clyde');
  const km = w.rules.navigation.portBubbleKm;
  // (North-south: a kilometre of the plane is a real one. East-west it is shorter up there.)
  assert.equal(endsInPort(w, c, [at(-12, 56.2), [clyde.x, clyde.y + (km - 1)]]), true);
  assert.equal(endsInPort(w, c, [at(-12, 56.2), [clyde.x, clyde.y + (km + 1)]]), false);
  assert.equal(endsInPort(w, c, []), false);
  // Southampton takes the coastal convoy, not this one.
  const soton = w.byId.port.get('southampton');
  if (soton) assert.equal(endsInPort(w, c, [[soton.x, soton.y]]), false);
});

test('a convoy, direct orders: the line into the port wins over an order given before, and yields to one given after', () => {
  // The order, then the line: into the Clyde, and the order is gone.
  const a = convoyAt(-25, 55);
  assert.ok(sendOrder(a.w, a.c, 'endAction', { kind: 'stop' }).ok);
  assert.ok(sendOrder(a.w, a.c, 'route', intoTheClyde(a.w)).ok);
  assert.equal(a.c.destination, 'clyde');
  assert.equal(a.c.endAction, null);
  // The line, then the order: the order stands, and the convoy no longer goes in.
  const b = convoyAt(-25, 55);
  sendOrder(b.w, b.c, 'route', intoTheClyde(b.w));
  assert.equal(b.c.destination, 'clyde');
  assert.ok(sendOrder(b.w, b.c, 'endAction', { kind: 'stop' }).ok);
  assert.equal(b.c.destination, null);
  assert.deepEqual(b.c.endAction, { kind: 'stop' });
});

test('a convoy, by radio in the same watch: the one sent last wins, as with direct orders', () => {
  // Told nothing: the line goes in.
  const plain = silentConvoy();
  sendOrder(plain.w, plain.c, 'route', intoTheClyde(plain.w));
  toRelief(plain.w);
  assert.equal(plain.c.destination, 'clyde');
  // The order, then the line: the line has its own end, and the order waiting is given up.
  const a = silentConvoy();
  assert.equal(sendOrder(a.w, a.c, 'endAction', { kind: 'stop' }).via, 'radio');
  assert.deepEqual(names(a.w, a.c), ['endAction']);
  assert.equal(sendOrder(a.w, a.c, 'route', intoTheClyde(a.w)).via, 'radio');
  assert.deepEqual(names(a.w, a.c), ['route'], 'the end order sent before the line is given up with it');
  const gotA = toRelief(a.w);
  assert.equal(gotA.filter((e) => e.type === 'orderDelivered').length, 1);
  run(a.w, 5);
  assert.equal(a.c.destination, 'clyde');
  assert.equal(a.c.endAction, null);
  // The line, then the order: both go out, and the order stands.
  const b = silentConvoy();
  sendOrder(b.w, b.c, 'route', intoTheClyde(b.w));
  sendOrder(b.w, b.c, 'endAction', { kind: 'stop' });
  assert.deepEqual(names(b.w, b.c), ['route', 'endAction']);
  const gotB = toRelief(b.w);
  assert.equal(gotB.filter((e) => e.type === 'orderDelivered').length, 2);
  run(b.w, 5);
  assert.equal(b.c.destination, null);
  assert.deepEqual(b.c.endAction, { kind: 'stop' });
});

test('a convoy, by radio: a line that ends at sea keeps the end order sent before it (as since 2.10.5)', () => {
  const g = silentConvoy();
  sendOrder(g.w, g.c, 'endAction', { kind: 'stop' });
  sendOrder(g.w, g.c, 'route', [at(-12, 56.2), at(-8.6, 56.05), at(-7.0, 55.6)]);
  assert.deepEqual(names(g.w, g.c), ['route', 'endAction']);
});

test('a group: a line into the circle of a port ends in that port, whatever it was told before', () => {
  const { w, e, line, hx } = groupOffTheClyde();
  assert.ok(setShipEndAction(w, e, { kind: 'escort', id: hx.id }));
  assert.equal(shipEndOpen(e), false, 'nothing to end yet');
  const r = routeConvoy(w, e, line);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(e.destination, 'clyde');
  assert.equal(e.homeward, true);
  assert.equal(e.lineIntoPort, true);
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'clyde' }, 'the end its sheet shows');
  assert.equal(shipEndOpen(e), true, 'its end can still be told otherwise');
  // Told nothing else, it goes in.
  run(w, 3 * H, (ev) => ev.type === 'escortRefit' || ev.type === 'convoyArrived');
  assert.ok(e.state === 'refit' || e.state === 'inPort', e.state);
  assert.equal(e.portId, 'clyde');
});

test('a group: the port of one line is not the end of the next', () => {
  // What the group was told before is kept under the line's own end, and is its end again
  // once that line is over: the game does not send it back into the port by itself.
  const { w, e, line } = groupOffTheClyde();
  assert.ok(setShipEndAction(w, e, { kind: 'hold' }));
  routeConvoy(w, e, line);
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'clyde' });
  assert.deepEqual(e.endAction, { kind: 'hold' }, 'kept for its later routes');
  // Another line, that ends at sea: a third of the way along the other, 27 km from the port.
  const [tx, ty] = line[line.length - 1];
  const sea = [e.x + (tx - e.x) * 0.3, e.y + (ty - e.y) * 0.3];
  assert.equal(w.terrain.isLand(sea[0], sea[1]), false);
  const r = routeConvoy(w, e, [sea]);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(e.lineIntoPort, false);
  assert.equal(e.destination, null);
  assert.deepEqual(shipEndNow(e), { kind: 'hold' }, 'as it was told, again');
  run(w, 2 * H, (ev) => ev.type === 'escortRefit');
  assert.ok(e.state === 'atSea' || e.state === 'waiting', `at sea past the end of its line, not gone into the Clyde: ${e.state}`);
  assert.equal(e.destination, null);
  // And once in port by a line: the same.
  const g = groupOffTheClyde();
  routeConvoy(g.w, g.e, g.line);
  run(g.w, 3 * H, (ev) => ev.type === 'escortRefit' || ev.type === 'convoyArrived');
  assert.equal(g.e.portId, 'clyde');
  assert.equal(g.e.lineIntoPort, false, 'the line is over');
  assert.deepEqual(shipEndNow(g.e), { kind: 'stop' }, 'in port, told nothing: a stop at the end of its next route, not the Clyde again');
});

test('a group: told otherwise after the line, it follows the line as far as the chart has sea, and does that there', () => {
  // « Rejoindre HX 55 »: the step into the port goes; the line stays, as far up the Firth of
  // Clyde as the chart has sea (it knows the head of the firth only by its channel).
  const a = groupOffTheClyde();
  routeConvoy(a.w, a.e, a.line);
  const before = a.e.routeVersion;
  const open = seaPart(a.w, [a.e.x, a.e.y], a.line);
  assert.ok(open.length > 0, 'the line starts in the open sea');
  assert.ok(setShipEndAction(a.w, a.e, { kind: 'escort', id: a.hx.id }));
  assert.equal(a.e.destination, null);
  assert.equal(a.e.homeward, false);
  assert.equal(a.e.lineIntoPort, false);
  assert.equal(a.e.routeLocked, 0);
  assert.deepEqual(a.e.route, open, 'the line as it was drawn, as far as it keeps to the open sea');
  assert.ok(!a.w.terrain.findLandOnRoute([[a.e.x, a.e.y], ...a.e.route], 0, 0, 1), 'never over the land of the chart');
  assert.ok(a.e.routeVersion > before, 'a new routing');
  assert.deepEqual(a.e.endAction, { kind: 'escort', id: a.hx.id });
  run(a.w, 3 * H, () => a.e.joinTarget === a.hx.id);
  assert.equal(a.e.joinTarget, a.hx.id, 'off to meet the convoy from the end of its line');
  assert.notEqual(a.e.state, 'refit');
  // « S'arrêter »: it stops where the open sea ends, and does not go in.
  const b = groupOffTheClyde();
  routeConvoy(b.w, b.e, b.line);
  assert.ok(setShipEndAction(b.w, b.e, { kind: 'stop' }));
  const end = b.e.route[b.e.route.length - 1];
  run(b.w, 3 * H, (ev) => ev.type === 'convoyWaiting');
  assert.equal(b.e.state, 'waiting');
  assert.ok(distance(b.e.x, b.e.y, end[0], end[1]) < 1, 'at the end of what is left of its line');
  assert.equal(b.w.terrain.isLand(b.e.x, b.e.y), false, 'in the open sea');
  // Another port: into that one, from there. (From the head of the firth there is no way to
  // Liverpool by sea on the chart: the group would have gone into the Clyde all the same.)
  const d = groupOffTheClyde();
  routeConvoy(d.w, d.e, d.line);
  assert.ok(setShipEndAction(d.w, d.e, { kind: 'port', id: 'liverpool' }));
  assert.equal(d.e.destination, null);
  run(d.w, 4 * H, () => d.e.destination === 'liverpool');
  assert.equal(d.e.destination, 'liverpool');
  assert.equal(d.e.homeward, true);
  assert.equal(d.e.lineIntoPort, false, 'on its way by the end order now, not by a line');
  assert.notEqual(d.e.state, 'refit', 'not in the Clyde');
});

test('a group: off a port on the open sea, told otherwise, it goes to the end of the line it drew', () => {
  // Liverpool Bay: the line ends 8 km from the port, in its circle, on the sea of the chart.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -3.75, 53.6);
  const liverpool = w.byId.port.get('liverpool');
  let end = null;
  for (let i = 0; i < 48 && !end; i++) {
    const a = (i / 48) * Math.PI * 2;
    const p = [liverpool.x + Math.cos(a) * 8, liverpool.y + Math.sin(a) * 8];
    if (!w.terrain.isLand(p[0], p[1]) && !w.terrain.findLandOnRoute([[e.x, e.y], p], 0, 0, 1)) end = p;
  }
  assert.ok(end, 'a point of the circle of Liverpool in sight of the group by sea');
  const line = [[(e.x + end[0]) / 2, (e.y + end[1]) / 2], end];
  assert.ok(routeConvoy(w, e, line).ok);
  assert.equal(e.destination, 'liverpool');
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'liverpool' });
  assert.ok(setShipEndAction(w, e, { kind: 'stop' }));
  assert.deepEqual(e.route, line, 'the whole line, without the step into port');
  assert.equal(e.destination, null);
  run(w, 4 * H, (ev) => ev.type === 'convoyWaiting');
  assert.equal(e.state, 'waiting');
  assert.ok(distance(e.x, e.y, end[0], end[1]) < 1, 'at the end of the line as drawn');
  assert.ok(distance(e.x, e.y, liverpool.x, liverpool.y) < w.rules.navigation.portBubbleKm, 'in the circle of the port, and not in the port');
});

test('a group: the same port chosen again changes nothing; with only the step into port left, it is too late', () => {
  const { w, e, line } = groupOffTheClyde();
  routeConvoy(w, e, line);
  const route = e.route.map((p) => [...p]);
  const told = { ...e.endAction };
  assert.ok(setShipEndAction(w, e, { kind: 'port', id: 'clyde' }));
  assert.deepEqual(e.route, route);
  assert.equal(e.homeward, true);
  assert.equal(e.destination, 'clyde');
  assert.deepEqual(e.endAction, told, 'the port of the line is not kept as an order for later');
  // Where the chart has no sea (the end of its line, 7 km from the port, up the firth): too late.
  const [x, y] = line[line.length - 1];
  assert.equal(w.terrain.isLand(x, y), true, 'the chart has no open sea there');
  Object.assign(e, { x, y, px: x, py: y, route: e.route.slice(-1) });
  assert.equal(shipEndOpen(e), false, 'only the step into the port is left');
  assert.equal(setShipEndAction(w, e, { kind: 'stop' }), false);
  assert.equal(e.homeward, true);
  assert.equal(e.destination, 'clyde');
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'clyde' });
  // The same with a point of its line still ahead: the order is refused, nothing changes.
  const g = groupOffTheClyde();
  routeConvoy(g.w, g.e, g.line);
  Object.assign(g.e, { x, y, px: x, py: y });
  const kept = g.e.route.map((p) => [...p]);
  assert.equal(setShipEndAction(g.w, g.e, { kind: 'stop' }), false);
  assert.deepEqual(g.e.route, kept);
  assert.equal(g.e.homeward, true);
});

test('a group ordered home is not on a line of its own: its end order is not offered, and changes nothing of its way', () => {
  const { w, e } = groupOffTheClyde();
  assert.ok(escortHome(w, e, 'clyde'));
  assert.equal(e.homeward, true);
  assert.equal(e.lineIntoPort, false);
  assert.equal(shipEndOpen(e), false);
  const route = e.route.map((p) => [...p]);
  assert.ok(setShipEndAction(w, e, { kind: 'stop' }), 'kept for its next route, as before');
  assert.deepEqual(e.route, route);
  assert.equal(e.homeward, true);
  assert.equal(e.destination, 'clyde');
  // A line drawn, then the order home: the line is no longer what takes it in.
  const g = groupOffTheClyde();
  routeConvoy(g.w, g.e, g.line);
  assert.equal(g.e.lineIntoPort, true);
  escortHome(g.w, g.e, 'clyde');
  assert.equal(g.e.lineIntoPort, false);
});

test('a group on its line into port, away on a hunt: what it is told is kept for later, and it goes on into port', () => {
  const { w, e, line } = groupOffTheClyde();
  routeConvoy(w, e, line);
  startHunt(w, e, e.x - 5, e.y, { quiet: true });
  assert.equal(e.route.length, 0, 'a hunt has no line');
  assert.equal(shipEndOpen(e), false);
  assert.ok(setShipEndAction(w, e, { kind: 'hold' }), 'not refused: there is no line to change');
  assert.deepEqual(e.endAction, { kind: 'hold' });
  assert.equal(e.destination, 'clyde');
  assert.equal(e.homeward, true);
  endHunt(w, e, false, 'time');
  assert.equal(e.destination, 'clyde', 'on into the Clyde after the hunt');
  assert.equal(e.homeward, true);
  assert.equal(ownLineIntoPort(e), false, 'by the way home of the chart now, not by its line');
  assert.equal(shipEndOpen(e), false);
});

test('a line prepared in port into the circle of another goes when the group is sent to a convoy', () => {
  const w = makeKanalkampf();
  const e = w.escorts.find((x) => x.id === 'eg1');
  const hx = w.convoys.find((c) => c.id === 'hx55');
  assert.equal(e.state, 'inPort');
  Object.assign(e, { homeward: true, lineIntoPort: true, destination: 'clyde' });
  assert.ok(joinConvoy(w, e, hx.id));
  assert.equal(e.lineIntoPort, false);
  assert.equal(ownLineIntoPort(e), false);
  assert.deepEqual(shipEndNow(e), e.endAction);
});

test('a group, by radio in the same watch: the one sent last wins', () => {
  const silent = () => {
    const w = makeWorld('standard', { seaComms: 'silence' }, 'kanalkampf');
    runTo(w, 6 * H + 60);
    const e = groupAt(w, 'eg1', -14, 56.5);
    assert.equal(orderChannel(w, e), 'radio');
    // By sea round the north of Ireland to the last turn of Liverpool's channel, 4 km from the port.
    const liverpool = w.byId.port.get('liverpool');
    const turn = liverpool.approaches[0].points.at(-2);
    const way = seaPath(w, [e.x, e.y], turn, w.rules.convoy.harbourMarginKm);
    assert.ok(way && way.length > 1, 'a way by sea into the circle of Liverpool');
    assert.ok(endsInPort(w, e, way));
    return { w, e, way };
  };
  // The order, then the line: the order waiting is given up, the line goes in.
  const a = silent();
  assert.deepEqual(a.e.endAction, { kind: 'stop' });
  sendOrder(a.w, a.e, 'endAction', { kind: 'hold' });
  sendOrder(a.w, a.e, 'route', a.way);
  assert.deepEqual(names(a.w, a.e), ['route']);
  toRelief(a.w);
  run(a.w, 5);
  assert.equal(a.e.destination, 'liverpool');
  assert.deepEqual(shipEndNow(a.e), { kind: 'port', id: 'liverpool' });
  assert.deepEqual(a.e.endAction, { kind: 'stop' }, 'the order given up never reached the group');
  // The line, then the order: the order stands, the step into port goes.
  const b = silent();
  sendOrder(b.w, b.e, 'route', b.way);
  sendOrder(b.w, b.e, 'endAction', { kind: 'hold' });
  assert.deepEqual(names(b.w, b.e), ['route', 'endAction']);
  toRelief(b.w);
  run(b.w, 5);
  assert.equal(b.e.destination, null);
  assert.equal(b.e.homeward, false);
  assert.deepEqual(shipEndNow(b.e), { kind: 'hold' });
});

test('the line of a group into port is kept in a save; a save made before 2.12.3 has none', () => {
  const { w, e, line } = groupOffTheClyde();
  routeConvoy(w, e, line);
  const back = makeKanalkampf();
  restore(back, JSON.parse(JSON.stringify(snapshot(w))));
  const again = back.escorts.find((x) => x.id === e.id);
  assert.equal(again.lineIntoPort, true);
  assert.equal(shipEndOpen(again), true);
  // An earlier save: the field is not there, and the group goes home as it did.
  const old = { ...again };
  delete old.lineIntoPort;
  fillMissingFields('escort', old, back);
  assert.equal(old.lineIntoPort, false);
  assert.equal(shipEndOpen(old), false);
});
