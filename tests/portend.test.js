// A line that ends in the circle of a port (2.12.3, Florian's rule of 28 November 2026): the
// end of the route becomes « enter that port », whatever the ship was told before; told
// otherwise afterwards (another port, a convoy to meet, a stop), it does that instead. The
// same for a convoy and for an escort group, with direct orders and by radio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, makeKanalkampf, makeWorld, run, runTo } from './helpers.js';
import { setDictionary } from '../src/core/i18n.js';
import { distance, project } from '../src/sim/geo.js';
import { endsInPort, planExit, routeConvoy } from '../src/sim/convoy.js';
import { escortHome, joinConvoy } from '../src/sim/orders.js';
import { endHunt, startHunt } from '../src/sim/asw.js';
import { ownLineIntoPort, setShipEndAction, shipEndNow, shipEndOpen } from '../src/sim/naval.js';
import { cancelOrder, orderChannel, pendingOrders, sendOrder } from '../src/sim/comms.js';
import { seaPath, shortOfHarbour } from '../src/sim/searoute.js';
import { addMember, newFormation } from '../src/sim/formations.js';
import { editShipRoute } from '../src/sim/orders.js';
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
  // For the ports that take the ship: Dover takes no escort group, Liverpool does.
  const k = makeKanalkampf();
  const e = k.escorts.find((x) => x.id === 'eg1');
  const dover = k.byId.port.get('dover');
  const liverpool = k.byId.port.get('liverpool');
  assert.ok(dover && liverpool);
  assert.equal(endsInPort(k, e, [[dover.x, dover.y]]), false);
  assert.equal(endsInPort(k, e, [[liverpool.x, liverpool.y]]), true);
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

test('a convoy, by radio: a waiting line with a point moved keeps its age; a line drawn anew is the last given', () => {
  // The line into port, the end order after it, then a point of the waiting line moved (the
  // sheet sends the line again, and says it is an edit): the order was given after that
  // line, and stands.
  const a = silentConvoy();
  const line = intoTheClyde(a.w);
  sendOrder(a.w, a.c, 'route', line);
  sendOrder(a.w, a.c, 'endAction', { kind: 'stop' });
  sendOrder(a.w, a.c, 'route', line.map((q, i) => (i === 1 ? [q[0], q[1] + 3] : q)), { edit: true });
  assert.deepEqual(names(a.w, a.c), ['route', 'endAction']);
  toRelief(a.w);
  run(a.w, 5);
  assert.equal(a.c.destination, null);
  assert.deepEqual(a.c.endAction, { kind: 'stop' });
  // The same, but a line drawn anew into the port: it is the last given, and the order is
  // given up, as with direct orders.
  const n = silentConvoy();
  sendOrder(n.w, n.c, 'route', [at(-12, 56.2)]);
  sendOrder(n.w, n.c, 'endAction', { kind: 'stop' });
  sendOrder(n.w, n.c, 'route', intoTheClyde(n.w));
  assert.deepEqual(names(n.w, n.c), ['route']);
  toRelief(n.w);
  run(n.w, 5);
  assert.equal(n.c.destination, 'clyde');
  // The end order, a line that ends at sea (the order is its end), then that line drawn
  // again into the port: the order was given before the line, and is given up.
  const b = silentConvoy();
  sendOrder(b.w, b.c, 'endAction', { kind: 'stop' });
  sendOrder(b.w, b.c, 'route', [at(-12, 56.2)]);
  assert.deepEqual(names(b.w, b.c), ['route', 'endAction']);
  sendOrder(b.w, b.c, 'route', intoTheClyde(b.w));
  assert.deepEqual(names(b.w, b.c), ['route']);
  toRelief(b.w);
  run(b.w, 5);
  assert.equal(b.c.destination, 'clyde');
});

test('by radio, the order given up does not come back if the line is cancelled: the list of orders on their way says so', () => {
  const { w, c } = silentConvoy();
  sendOrder(w, c, 'endAction', { kind: 'stop' });
  const sent = sendOrder(w, c, 'route', intoTheClyde(w));
  assert.deepEqual(names(w, c), ['route'], 'the end order no longer waits');
  assert.ok(cancelOrder(w, sent.signalId));
  assert.deepEqual(names(w, c), []);
});

/** One of our aircraft over the ship: its orders go by lamp, at once. */
function aircraftOver(w, u) {
  const s = w.squadrons.find((x) => x.aircraft > 0);
  Object.assign(s, { state: 'airborne', x: u.x + 2, y: u.y + 2 });
  assert.equal(orderChannel(w, u), 'lamp');
  return s;
}

test('an order by lamp and one waiting for the relief: the last one given counts there too', () => {
  // « S'arrêter » waits for the relief; an aircraft arrives; the line into port goes by lamp.
  const a = silentConvoy();
  sendOrder(a.w, a.c, 'endAction', { kind: 'stop' });
  const plane = aircraftOver(a.w, a.c);
  const sent = sendOrder(a.w, a.c, 'route', intoTheClyde(a.w));
  assert.equal(sent.via, 'lamp');
  assert.ok(sent.ok);
  assert.equal(a.c.destination, 'clyde');
  assert.deepEqual(names(a.w, a.c), [], 'the end order given before the line no longer waits');
  Object.assign(plane, { x: a.c.x + 3000 });
  run(a.w, 4 * H + 60);
  assert.equal(a.c.destination, 'clyde', 'and does not undo the line at the relief');
  // The line into port waits for the relief; an aircraft arrives; « Garder le cap » goes by lamp.
  const b = silentConvoy();
  sendOrder(b.w, b.c, 'route', intoTheClyde(b.w));
  const other = aircraftOver(b.w, b.c);
  const end = sendOrder(b.w, b.c, 'endAction', { kind: 'hold' });
  assert.equal(end.via, 'lamp');
  assert.ok(end.ok);
  assert.deepEqual(names(b.w, b.c), ['route', 'endAction'], 'it waits after the line too: it is the end of that line');
  assert.ok(end.signalId, 'the sheet is told which, so as not to cancel it');
  Object.assign(other, { x: b.c.x + 3000 });
  toRelief(b.w);
  run(b.w, 5);
  assert.equal(b.c.destination, null, 'the line does not go into port');
  assert.deepEqual(b.c.endAction && b.c.endAction.kind, 'hold');
});

test('an end order waiting is not given up for a line by lamp that ends at sea (as since 2.10.5)', () => {
  // (The second relecture of 2.12.3: the line took the convoy into port by the channel it
  // passes, because it did not know the order yet; the order waiting was dropped for that.)
  const { w, c } = silentConvoy();
  const line = [at(-12, 56.2), at(-8.6, 56.05), at(-7.0, 55.6)];
  assert.equal(endsInPort(w, c, line), false, 'it ends at sea, past the entrance of the North Channel');
  sendOrder(w, c, 'endAction', { kind: 'stop' });
  const plane = aircraftOver(w, c);
  const sent = sendOrder(w, c, 'route', line);
  assert.equal(sent.via, 'lamp');
  assert.ok(sent.ok);
  assert.deepEqual(names(w, c), ['endAction'], 'the order still waits: it is the end of that line');
  Object.assign(plane, { x: c.x + 3000 });
  toRelief(w);
  run(w, 5);
  assert.equal(c.destination, null, 'told how its route ends, the convoy is not taken into port');
  assert.deepEqual(c.endAction, { kind: 'stop' });
  // The same for a convoy already on a line into port, a middle point moved by lamp.
  const g = silentConvoy();
  sendOrder(g.w, g.c, 'route', intoTheClyde(g.w));
  toRelief(g.w);
  run(g.w, 5);
  assert.equal(g.c.destination, 'clyde');
  sendOrder(g.w, g.c, 'endAction', { kind: 'stop' });
  const p2 = aircraftOver(g.w, g.c);
  const own = g.c.route.slice(0, g.c.route.length - (g.c.routeLocked || 0)).map((q, i) => (i === 0 ? [q[0], q[1] + 3] : [...q]));
  assert.ok(own.length > 0);
  assert.ok(sendOrder(g.w, g.c, 'editRoute', own).ok);
  assert.deepEqual(names(g.w, g.c), ['endAction']);
  Object.assign(p2, { x: g.c.x + 3000 });
  toRelief(g.w);
  run(g.w, 5);
  assert.equal(g.c.destination, null);
  assert.deepEqual(g.c.endAction, { kind: 'stop' });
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

/** Seconds out of `seconds` that the group spends on the land of the chart, run second by second. */
function secondsOnLand(w, e, seconds, stop = () => false) {
  let n = 0;
  for (let i = 0; i < seconds && !stop(); i++) {
    run(w, 1);
    if (e.state !== 'refit' && e.state !== 'inPort' && w.terrain.isLand(e.x, e.y)) n++;
  }
  return n;
}

test('a group: told otherwise after the line, it follows the line up to the waters of the harbour, and does that there', () => {
  // « Rejoindre HX 55 »: the step into the port goes; the line stays, short of the harbour.
  const a = groupOffTheClyde();
  routeConvoy(a.w, a.e, a.line);
  const before = a.e.routeVersion;
  const km = a.w.rules.navigation.harbourKm;
  assert.ok(setShipEndAction(a.w, a.e, { kind: 'escort', id: a.hx.id }));
  assert.equal(a.e.destination, null);
  assert.equal(a.e.homeward, false);
  assert.equal(a.e.lineIntoPort, false);
  assert.equal(a.e.routeLocked, 0);
  const last = a.e.route[a.e.route.length - 1];
  const far = distance(last[0], last[1], a.clyde.x, a.clyde.y);
  assert.ok(far >= km && far < km + 3, `the line ends at the waters of the harbour: ${far.toFixed(1)} km`);
  assert.equal(a.w.terrain.isLand(last[0], last[1]), false);
  // (On the line as drawn: the same bearing from the group as its first point.)
  const [fx, fy] = a.line[0];
  const cross = (last[0] - a.e.x) * (fy - a.e.y) - (last[1] - a.e.y) * (fx - a.e.x);
  assert.ok(Math.abs(cross) < 1, 'on the line as it was drawn');
  assert.ok(!a.w.terrain.findLandOnRoute([[a.e.x, a.e.y], ...a.e.route], 0, 0, 1), 'never over the land of the chart');
  assert.ok(a.e.routeVersion > before, 'a new routing');
  assert.deepEqual(a.e.endAction, { kind: 'escort', id: a.hx.id });
  assert.equal(secondsOnLand(a.w, a.e, 3 * H, () => a.e.joinTarget === a.hx.id), 0);
  assert.equal(a.e.joinTarget, a.hx.id, 'off to meet the convoy from the end of its line');
  assert.equal(secondsOnLand(a.w, a.e, 2 * H), 0, 'and by sea');
  // « S'arrêter »: it stops there, and does not go in.
  const b = groupOffTheClyde();
  routeConvoy(b.w, b.e, b.line);
  assert.ok(setShipEndAction(b.w, b.e, { kind: 'stop' }));
  const end = b.e.route[b.e.route.length - 1];
  run(b.w, 3 * H, (ev) => ev.type === 'convoyWaiting');
  assert.equal(b.e.state, 'waiting');
  assert.ok(distance(b.e.x, b.e.y, end[0], end[1]) < 1, 'at the end of what is left of its line');
  assert.equal(b.w.terrain.isLand(b.e.x, b.e.y), false, 'at sea');
  assert.ok(distance(b.e.x, b.e.y, b.clyde.x, b.clyde.y) >= km, 'outside the waters of the harbour');
  // Another port: into that one, from there.
  const d = groupOffTheClyde();
  routeConvoy(d.w, d.e, d.line);
  assert.ok(setShipEndAction(d.w, d.e, { kind: 'port', id: 'liverpool' }));
  assert.equal(d.e.destination, null);
  run(d.w, 4 * H, () => d.e.destination === 'liverpool');
  assert.equal(d.e.destination, 'liverpool');
  assert.equal(d.e.homeward, true);
  assert.equal(d.e.lineIntoPort, false, 'on its way by the end order now, not by a line');
  assert.equal(secondsOnLand(d.w, d.e, 16 * H, () => d.e.state === 'refit'), 0);
  assert.equal(d.e.portId, 'liverpool', 'in Liverpool, not in the Clyde');
});

test('a group: a line that follows the firth to the quay is also left at the waters of the harbour', () => {
  // (The relecture of 2.12.3: kept whole, this line ended 2 km from the Clyde, where the chart
  // has no way out: « Entrer au port : Liverpool » went into the Clyde, and « Rejoindre » ran
  // the group ashore.)
  const firth = () => {
    const w = makeKanalkampf();
    const e = groupAt(w, 'eg1', -5.0, 55.6);
    const p = w.byId.port.get('clyde');
    const line = [[p.x - 14, p.y - 22], [p.x - 11, p.y - 11], [p.x - 10, p.y - 3], [p.x - 7, p.y + 2], [p.x - 3, p.y + 1.5], [p.x + 2, p.y + 1]];
    assert.ok(line.every(([x, y]) => !w.terrain.isLand(x, y)), 'the whole line on the sea of the chart');
    assert.ok(routeConvoy(w, e, line).ok);
    assert.equal(e.destination, 'clyde');
    return { w, e, p, hx: w.convoys.find((c) => c.id === 'hx55') };
  };
  const a = firth();
  assert.ok(setShipEndAction(a.w, a.e, { kind: 'port', id: 'liverpool' }));
  const last = a.e.route[a.e.route.length - 1];
  assert.ok(distance(last[0], last[1], a.p.x, a.p.y) >= a.w.rules.navigation.harbourKm);
  assert.equal(secondsOnLand(a.w, a.e, 16 * H, () => a.e.state === 'refit'), 0);
  assert.equal(a.e.portId, 'liverpool', 'the port it was told, not the nearest');
  const b = firth();
  assert.ok(setShipEndAction(b.w, b.e, { kind: 'escort', id: b.hx.id }));
  assert.equal(secondsOnLand(b.w, b.e, 4 * H), 0);
  assert.equal(b.e.joinTarget, b.hx.id);
  assert.equal(b.e.state, 'atSea', 'under way to the convoy, not stopped before the land');
});

test('a group: « Rejoindre » is not refused because the convoy is, for now, up the channel of a port', () => {
  // (What matters is a way out to the open sea from the end of what is left of the line.)
  const { w, e, line } = groupOffLiverpool();
  const hx = w.convoys.find((c) => c.id === 'hx55');
  const quay = w.byId.port.get('clyde').approaches[0].points.at(-2);
  Object.assign(hx, { x: quay[0], y: quay[1], px: quay[0], py: quay[1] });
  routeConvoy(w, e, line);
  assert.ok(setShipEndAction(w, e, { kind: 'escort', id: hx.id }));
  assert.equal(e.destination, null);
  assert.deepEqual(shipEndNow(e), { kind: 'escort', id: hx.id });
});

test('the part of a line short of the harbour: where it stops, and when there is none', () => {
  const w = makeKanalkampf();
  const liverpool = w.byId.port.get('liverpool');
  const from = at(-3.75, 53.6);
  const d0 = distance(from[0], from[1], liverpool.x, liverpool.y);
  const toward = (km) => [from[0] + (liverpool.x - from[0]) * (1 - km / d0), from[1] + (liverpool.y - from[1]) * (1 - km / d0)];
  // A line that stops outside: all of it.
  assert.deepEqual(shortOfHarbour(w, from, [toward(40), toward(30)], liverpool, 20, 45), [toward(40), toward(30)]);
  // One that goes on to 5 km: its points outside, then the last place more than 20 km out.
  const kept = shortOfHarbour(w, from, [toward(40), toward(5)], liverpool, 20, 45);
  assert.equal(kept.length, 2);
  assert.deepEqual(kept[0], toward(40));
  const far = distance(kept[1][0], kept[1][1], liverpool.x, liverpool.y);
  assert.ok(far >= 20 && far < 21.6, `${far}`);
  // Its first step already inside: nothing of it, and the ship is still outside.
  assert.deepEqual(shortOfHarbour(w, toward(20.5), [toward(5)], liverpool, 20, 45), []);
  // The ship inside already: none.
  assert.equal(shortOfHarbour(w, toward(19), [toward(5)], liverpool, 20, 45), null);
  // Land counts within the margin of the harbour only: farther out the line was checked when drawn.
  const inland = at(-2.2, 53.5); // 50 km east of Liverpool, ashore
  assert.equal(w.terrain.isLand(inland[0], inland[1]), true);
  assert.ok(distance(inland[0], inland[1], liverpool.x, liverpool.y) > 45);
  assert.deepEqual(shortOfHarbour(w, inland, [[inland[0] + 10, inland[1]]], liverpool, 20, 45), [[inland[0] + 10, inland[1]]]);
  const ashore = at(-2.6, 53.42); // 25 km east of Liverpool, ashore, within the margin
  assert.equal(w.terrain.isLand(ashore[0], ashore[1]), true);
  assert.equal(shortOfHarbour(w, ashore, [[ashore[0] + 10, ashore[1]]], liverpool, 20, 45), null);
});

/** EG 1 in Liverpool Bay, 54 km from the port, and a line of two points to 8 km from it, on the sea of the chart. */
function groupOffLiverpool(w = makeKanalkampf(), id = 'eg1') {
  const e = groupAt(w, id, -3.75, 53.6);
  const liverpool = w.byId.port.get('liverpool');
  let end = null;
  for (let i = 0; i < 48 && !end; i++) {
    const a = (i / 48) * Math.PI * 2;
    const p = [liverpool.x + Math.cos(a) * 8, liverpool.y + Math.sin(a) * 8];
    if (!w.terrain.isLand(p[0], p[1]) && !w.terrain.findLandOnRoute([[e.x, e.y], p], 0, 0, 1)) end = p;
  }
  assert.ok(end, 'a point of the circle of Liverpool in sight of the group by sea');
  return { w, e, liverpool, end, line: [[(e.x + end[0]) / 2, (e.y + end[1]) / 2], end] };
}

test('a group: off a port on the open sea too, told otherwise, it stops at the waters of the harbour', () => {
  const { w, e, liverpool, line } = groupOffLiverpool();
  const km = w.rules.navigation.harbourKm;
  assert.ok(routeConvoy(w, e, line).ok);
  assert.equal(e.destination, 'liverpool');
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'liverpool' });
  assert.ok(setShipEndAction(w, e, { kind: 'stop' }));
  assert.equal(e.destination, null);
  assert.deepEqual(e.route[0], line[0], 'its points outside are kept');
  run(w, 4 * H, (ev) => ev.type === 'convoyWaiting');
  assert.equal(e.state, 'waiting');
  const far = distance(e.x, e.y, liverpool.x, liverpool.y);
  assert.ok(far >= km && far < km + 2, `at the waters of the harbour, not at the end drawn 8 km from the port: ${far.toFixed(1)} km`);
  // A point of that line moved afterwards does not bring the port back: the line ends outside the circle.
  const g = groupOffLiverpool();
  routeConvoy(g.w, g.e, g.line);
  setShipEndAction(g.w, g.e, { kind: 'stop' });
  const moved = g.e.route.map((p, i) => (i === 0 ? [p[0], p[1] + 2] : [...p]));
  assert.ok(editShipRoute(g.w, g.e, moved).ok);
  assert.equal(g.e.destination, null);
  assert.equal(ownLineIntoPort(g.e), false);
  assert.deepEqual(shipEndNow(g.e), { kind: 'stop' });
});

test('a group: « Garder le cap » near a port stops before the coast, and the group can be routed again', () => {
  // (Before 2.12.3 a ship that kept its course within 20 km of a port crossed the land.)
  const { w, e, liverpool, line } = groupOffLiverpool();
  routeConvoy(w, e, line);
  assert.ok(setShipEndAction(w, e, { kind: 'hold' }));
  assert.equal(secondsOnLand(w, e, 5 * H), 0);
  assert.equal(e.state, 'waiting', 'stopped before the coast');
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(escortHome(w, e, 'liverpool'));
  assert.ok(e.route.length > 0, 'a way home from there');
  run(w, 6 * H, (ev) => ev.type === 'escortInPort');
  assert.equal(e.portId, 'liverpool');
  assert.ok(e.state === 'refit' || e.state === 'inPort');
  assert.ok(distance(e.x, e.y, liverpool.x, liverpool.y) < 1);
});

test('a support group: told otherwise on the line of its leader, it stays together', () => {
  const w = makeKanalkampf();
  const lead = groupAt(w, 'eg1', -3.75, 53.6);
  const member = groupAt(w, 'eg2', -3.78, 53.6);
  const f = newFormation(w, 'naval', 'eg1');
  assert.ok(addMember(w, f, 'eg2'));
  run(w, 30);
  const { line, liverpool } = groupOffLiverpool(w, 'eg1');
  run(w, 30);
  assert.ok(routeConvoy(w, lead, line).ok);
  run(w, 30);
  assert.equal(member.homeward, true, 'the leader goes into port: the member too');
  assert.equal(member.homeWith, lead.id);
  // What the sheet does: the order to every group of the support group.
  for (const e of [lead, member]) assert.ok(sendOrder(w, e, 'endAction', { kind: 'stop' }).ok);
  run(w, 60);
  assert.equal(member.homeward, false, 'recalled: the leader no longer goes in');
  assert.equal(member.followEscort, lead.id);
  run(w, 5 * H);
  assert.equal(lead.state, 'waiting');
  assert.equal(member.state, 'waiting', 'stopped with its leader, not in port and not sailing on');
  assert.ok(distance(lead.x, lead.y, member.x, member.y) < 4, 'in station');
  assert.ok(distance(member.x, member.y, liverpool.x, liverpool.y) >= w.rules.navigation.harbourKm);
  // A member that draws a line of its own into port while it goes in with its leader is on
  // that line from then on: not recalled, and its line is not wiped.
  const w3 = makeKanalkampf();
  const l3 = groupAt(w3, 'eg1', -3.75, 53.6);
  const m3 = groupAt(w3, 'eg2', -3.78, 53.6);
  addMember(w3, newFormation(w3, 'naval', 'eg1'), 'eg2');
  run(w3, 30);
  const g3 = groupOffLiverpool(w3, 'eg1');
  run(w3, 30);
  routeConvoy(w3, l3, g3.line);
  run(w3, 30);
  assert.equal(m3.homeWith, l3.id);
  assert.ok(routeConvoy(w3, m3, [[(m3.x + g3.end[0]) / 2, (m3.y + g3.end[1]) / 2], g3.end]).ok);
  assert.equal(m3.homeWith, null);
  assert.equal(ownLineIntoPort(m3), true);
  assert.ok(setShipEndAction(w3, l3, { kind: 'stop' }));
  run(w3, 120);
  assert.equal(ownLineIntoPort(m3), true, 'still on its own line into port');
  assert.ok(m3.route.length > 0);
  // A member that goes home on its own account is not recalled.
  const w2 = makeKanalkampf();
  const l2 = groupAt(w2, 'eg1', -3.75, 53.6);
  const m2 = groupAt(w2, 'eg2', -3.78, 53.6);
  addMember(w2, newFormation(w2, 'naval', 'eg1'), 'eg2');
  run(w2, 30);
  assert.ok(escortHome(w2, m2, 'liverpool'));
  assert.equal(m2.homeWith, null);
  run(w2, 120);
  assert.equal(m2.homeward, true);
  assert.equal(l2.homeward, false);
});

test('a support group: when its leader stops at the end of a line, a member in station stops too', () => {
  // (An older fault, found on the way: the member sailed on along its course, alone.)
  const w = makeKanalkampf();
  const lead = groupAt(w, 'eg1', -5.5, 53.9);
  const member = groupAt(w, 'eg2', -5.53, 53.9);
  addMember(w, newFormation(w, 'naval', 'eg1'), 'eg2');
  run(w, 60);
  assert.ok(routeConvoy(w, lead, [[lead.x + 30, lead.y]]).ok);
  run(w, 4 * H);
  assert.equal(lead.state, 'waiting');
  assert.equal(member.state, 'waiting');
  assert.ok(distance(lead.x, lead.y, member.x, member.y) < 4);
  // A new line for the leader: the member follows again.
  assert.ok(routeConvoy(w, lead, [[lead.x + 30, lead.y]]).ok);
  run(w, 120);
  assert.equal(member.state, 'atSea');
  assert.equal(member.followEscort, lead.id);
});

test('a group: the same port chosen again changes nothing; in the waters of the harbour it is too late', () => {
  const { w, e, line } = groupOffTheClyde();
  routeConvoy(w, e, line);
  const route = e.route.map((p) => [...p]);
  const told = { ...e.endAction };
  assert.ok(setShipEndAction(w, e, { kind: 'port', id: 'clyde' }));
  assert.deepEqual(e.route, route);
  assert.equal(e.homeward, true);
  assert.equal(e.destination, 'clyde');
  assert.deepEqual(e.endAction, told, 'the port of the line is not kept as an order for later');
  // At the end of its line, 7 km from the port: too late.
  const [x, y] = line[line.length - 1];
  Object.assign(e, { x, y, px: x, py: y, route: e.route.slice(-1) });
  assert.equal(shipEndOpen(e), false, 'only the step into the port is left');
  assert.equal(setShipEndAction(w, e, { kind: 'stop' }), false);
  assert.equal(e.homeward, true);
  assert.equal(e.destination, 'clyde');
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'clyde' });
  // Off Liverpool, on open water all the way: refused from 20 km in, whatever is left of the line.
  const km = w.rules.navigation.harbourKm;
  const along = (g, far) => {
    const d0 = distance(g.e.x, g.e.y, g.liverpool.x, g.liverpool.y);
    const [ex, ey] = g.end;
    // (A place on the last part of the line, `far` km from the port, found by halving.)
    let lo = 0;
    let hi = 1;
    const [mx, my] = g.line[0];
    for (let i = 0; i < 40; i++) {
      const f = (lo + hi) / 2;
      if (distance(mx + (ex - mx) * f, my + (ey - my) * f, g.liverpool.x, g.liverpool.y) > far) lo = f;
      else hi = f;
    }
    assert.ok(d0 > far);
    return [mx + (ex - mx) * lo, my + (ey - my) * lo];
  };
  const inside = groupOffLiverpool();
  routeConvoy(inside.w, inside.e, inside.line);
  const [ix, iy] = along(inside, km - 0.5);
  Object.assign(inside.e, { x: ix, y: iy, px: ix, py: iy, route: inside.e.route.slice(1) });
  assert.equal(inside.w.terrain.isLand(ix, iy), false, 'on open water');
  assert.equal(setShipEndAction(inside.w, inside.e, { kind: 'stop' }), false, 'in the waters of the harbour: too late');
  assert.equal(inside.e.destination, 'liverpool');
  // Just outside, with nothing of its line left outside: it does it where it is.
  const edge = groupOffLiverpool();
  routeConvoy(edge.w, edge.e, edge.line);
  const [ox, oy] = along(edge, km + 0.5);
  Object.assign(edge.e, { x: ox, y: oy, px: ox, py: oy, route: edge.e.route.slice(1) });
  assert.ok(setShipEndAction(edge.w, edge.e, { kind: 'stop' }));
  assert.equal(edge.e.destination, null);
  run(edge.w, 600);
  assert.equal(edge.e.state, 'waiting');
  assert.ok(distance(edge.e.x, edge.e.y, ox, oy) < 2, 'where it was');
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

/** EG 1 still in Liverpool: its way out by the North Channel, then a line up the firth into the circle of the Clyde. */
function preparedInPort() {
  const w = makeKanalkampf();
  const e = w.escorts.find((x) => x.id === 'eg1');
  const p = w.byId.port.get('clyde');
  assert.equal(e.state, 'inPort');
  assert.ok(planExit(w, e, "Nord de l'Irlande").ok);
  const first = at(-6.2, 55.45);
  const firth = [[p.x - 14, p.y - 22], [p.x - 11, p.y - 11], [p.x - 10, p.y - 3], [p.x - 7, p.y + 2], [p.x - 3, p.y + 1.5], [p.x + 2, p.y + 1]];
  const way = seaPath(w, first, firth[0]) || [];
  assert.ok(routeConvoy(w, e, [first, ...way, ...firth.slice(1)]).ok);
  return { w, e, p, hx: w.convoys.find((c) => c.id === 'hx55') };
}

test('a group still in port: the line it prepares into the circle of another port, and another end', () => {
  const { w, e, p } = preparedInPort();
  assert.equal(e.state, 'inPort');
  assert.ok(e.routeHead > 0, 'its way out comes first');
  assert.equal(e.destination, 'clyde');
  assert.equal(ownLineIntoPort(e), true);
  assert.equal(shipEndOpen(e), true);
  assert.deepEqual(shipEndNow(e), { kind: 'port', id: 'clyde' });
  const head = e.routeHead;
  const wayOut = e.route.slice(0, head).map((q) => [...q]);
  assert.ok(setShipEndAction(w, e, { kind: 'stop' }));
  assert.equal(e.routeHead, head, 'the way out is kept');
  assert.deepEqual(e.route.slice(0, head), wayOut);
  assert.ok(e.route.length > head, 'and the line after it, short of the harbour');
  const last = e.route[e.route.length - 1];
  assert.ok(distance(last[0], last[1], p.x, p.y) >= w.rules.navigation.harbourKm);
  assert.equal(e.destination, null);
  assert.deepEqual(shipEndNow(e), { kind: 'stop' });
  // Another way out chosen afterwards does not bring the port back.
  assert.ok(planExit(w, e, 'Canal Saint-Georges').ok);
  assert.equal(e.destination, null);
  assert.deepEqual(shipEndNow(e), { kind: 'stop' });
});

test('a group still in port, sent to a convoy: the line it had prepared into a port is gone', () => {
  const { w, e, hx } = preparedInPort();
  assert.equal(ownLineIntoPort(e), true);
  assert.ok(joinConvoy(w, e, hx.id));
  assert.equal(e.lineIntoPort, false);
  assert.equal(ownLineIntoPort(e), false);
  assert.equal(e.destination, null);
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
  delete old.homeWith;
  fillMissingFields('escort', old, back);
  assert.equal(old.lineIntoPort, false);
  assert.equal(old.homeWith, null);
  assert.equal(shipEndOpen(old), false);
});
