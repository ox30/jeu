// A ship does not end stopped on the land of the chart, and one that is there can be got
// out (2.12.4, Florian's answer of 29 November 2026). And a support group goes into the port
// its leader goes into; an escort goes into port with its convoy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, makeKanalkampf, makeWorld, run, runTo } from './helpers.js';
import { setDictionary } from '../src/core/i18n.js';
import { distance, project } from '../src/sim/geo.js';
import { routeConvoy } from '../src/sim/convoy.js';
import { sendOrder } from '../src/sim/comms.js';
import { addLeg, escortHome, joinConvoy } from '../src/sim/orders.js';
import { addMember, newFormation } from '../src/sim/formations.js';
import { fillMissingFields } from '../src/sim/entities.js';
import { sinkShips } from '../src/sim/naval.js';
import { restore, snapshot } from '../src/save/game.js';

setDictionary(data.fr);

const H = 3600;
const at = (lon, lat) => project(lon, lat);

/** An escort group at sea at (lon, lat), with nothing to follow; no raid in the way. */
function groupAt(w, id, lon, lat) {
  const e = w.escorts.find((x) => x.id === id);
  const [x, y] = at(lon, lat);
  Object.assign(e, {
    state: 'atSea', berthed: false, x, y, px: x, py: y, route: [], routeLocked: 0, routeHead: 0, plan: [], legState: null,
    destination: null, homeward: false, joinTarget: null, escorting: null, schedule: null,
  });
  for (const r of w.raids) r.state = 'gone';
  return e;
}

/** Seconds, out of those run, that the group spends on the land of the chart while it sails or waits. */
function secondsOnLand(w, e, seconds, stop = () => false) {
  let n = 0;
  for (let i = 0; i < seconds && !stop(); i++) {
    run(w, 1);
    if (e.state !== 'refit' && e.state !== 'inPort' && w.terrain.isLand(e.x, e.y)) n++;
  }
  return n;
}

test('a leg without end near a port: the ship stops before the land, not on it', () => {
  // (Before 2.12.4 the coast was not watched within 20 km of a port for a ship on its legs:
  // six of these twelve headings took the group across the land, to stop on it at 20 km.)
  for (const [lon, lat, portId] of [[-3.2, 53.5, 'liverpool'], [-4.95, 55.85, 'clyde']]) {
    for (const heading of [90, 45, 0, 315, 270, 180]) {
      const w = makeKanalkampf();
      const e = groupAt(w, 'eg1', lon, lat);
      const port = w.byId.port.get(portId);
      assert.ok(distance(e.x, e.y, port.x, port.y) < w.rules.navigation.harbourKm, 'in the waters of the harbour');
      assert.equal(w.terrain.isLand(e.x, e.y), false);
      assert.ok(addLeg(w, e, { heading }).ok);
      for (let i = 0; i < 4 * H && e.state === 'atSea'; i++) run(w, 1);
      assert.equal(w.terrain.isLand(e.x, e.y), false, `${portId}, heading ${heading}: ${e.state} on the land of the chart`);
    }
  }
});

test('a leg that leads inland from the waters of a harbour stops the ship at once, at sea', () => {
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -3.2, 53.5);
  const [x0, y0] = [e.x, e.y];
  assert.ok(addLeg(w, e, { heading: 90 }).ok);
  assert.equal(secondsOnLand(w, e, 2 * H, () => e.state === 'waiting'), 0);
  assert.equal(e.state, 'waiting');
  assert.ok(distance(e.x, e.y, x0, y0) < 8, 'before the coast east of it');
  // And it can be given a way home from there.
  assert.equal(escortHome(w, e, 'liverpool'), true);
  assert.equal(e.destination, 'liverpool');
});

test('no way home: the group stops and waits, and does not follow the route it had', () => {
  // 50 km inland, east of Liverpool: no port's field reaches it, and no harbour is at hand.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -2.2, 53.5);
  assert.equal(w.terrain.isLand(e.x, e.y), true);
  e.route = [[e.x + 30, e.y]];
  e.heading = 90;
  assert.equal(escortHome(w, e), false, 'the order says it has no way');
  assert.equal(e.state, 'waiting');
  assert.deepEqual(e.route, [], 'the route it had is not followed as if it led home');
  assert.equal(e.destination, null);
  const [x, y] = [e.x, e.y];
  run(w, H);
  assert.ok(distance(e.x, e.y, x, y) < 0.5, 'it stays where it is');
});

test('on the land of the chart near a harbour, with no way by sea: straight into that port', () => {
  // 25 km east of Liverpool, ashore: within the margin of the harbour, as a line drawn into the port may be.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -2.6, 53.42);
  const liverpool = w.byId.port.get('liverpool');
  assert.equal(w.terrain.isLand(e.x, e.y), true);
  assert.ok(distance(e.x, e.y, liverpool.x, liverpool.y) < w.rules.convoy.harbourMarginKm);
  assert.equal(escortHome(w, e, 'liverpool'), true);
  assert.equal(e.destination, 'liverpool');
  assert.equal(e.homeward, true);
  run(w, 4 * H, (ev) => ev.type === 'escortInPort');
  assert.equal(e.portId, 'liverpool');
  assert.ok(e.state === 'refit' || e.state === 'inPort', e.state);
});

test('a group in the inner waters of a harbour, told to meet a convoy, goes out by the channel', () => {
  // (Before 2.12.4 it steered straight for the convoy: 30 minutes across the land south of
  // the Clyde, to stop 20 km out. The chart has no way by sea from the quay but the channel.)
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.0, 55.6);
  const clyde = w.byId.port.get('clyde');
  const hx = w.convoys.find((c) => c.id === 'hx55');
  Object.assign(e, { x: clyde.x + 0.5, y: clyde.y, px: clyde.x + 0.5, py: clyde.y, heading: 160, course: 160 });
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(joinConvoy(w, e, hx.id));
  assert.equal(secondsOnLand(w, e, 4 * H), 0);
  assert.equal(e.state, 'atSea', 'under way, not stopped before the land');
  assert.equal(e.joinTarget, hx.id);
  assert.ok(distance(e.x, e.y, clyde.x, clyde.y) > 60, 'out of the firth');
});

test('a convoy that is lost keeps no end order', () => {
  const w = makeWorld('standard', { seaComms: 'direct' }, 'hiver-atlantique');
  runTo(w, 6 * H + 60);
  const c = w.convoys.find((x) => x.type === 'ocean');
  Object.assign(c, { route: [[c.x + 300, c.y]], routeLocked: 0, destination: null, plan: [], legState: null });
  assert.ok(sendOrder(w, c, 'endAction', { kind: 'stop' }).ok);
  assert.deepEqual(c.endAction, { kind: 'stop' });
  sinkShips(w, c, c.ships, 'uboat');
  assert.equal(c.state, 'lost');
  assert.equal(c.endAction, null);
});

/** A place on the land of the chart `inKm` behind the coast, due south of a sea point; and that sea point. */
function ashoreNear(w, lon, lat, inKm) {
  const sea = at(lon, lat);
  const south = at(lon, lat - 1)[1] > sea[1] ? 1 : -1;
  assert.equal(w.terrain.isLand(sea[0], sea[1]), false);
  for (let k = 1; k < 120; k++) {
    if (!w.terrain.isLand(sea[0], sea[1] + south * k)) continue;
    const land = [sea[0], sea[1] + south * (k + inKm)];
    assert.equal(w.terrain.isLand(land[0], land[1]), true);
    return { sea, land, south, coastKm: k };
  }
  throw new Error('no coast south of that point');
}

test('a ship stopped on the land of the chart can be drawn a line back to the sea', () => {
  // The coast of North Wales, 60 km from Liverpool: 3 km behind the coast.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -3.75, 53.6);
  const { sea, land, south } = ashoreNear(w, -3.75, 53.6, 3);
  const liverpool = w.byId.port.get('liverpool');
  assert.ok(distance(land[0], land[1], liverpool.x, liverpool.y) > w.rules.convoy.harbourMarginKm, 'no harbour at hand');
  Object.assign(e, { x: land[0], y: land[1], px: land[0], py: land[1], state: 'waiting' });
  const r = routeConvoy(w, e, [sea]);
  assert.ok(r.ok, `refused before 2.12.4 (land): ${JSON.stringify(r)}`);
  run(w, 3 * H, (ev) => ev.type === 'convoyWaiting');
  assert.ok(distance(e.x, e.y, sea[0], sea[1]) < 1, 'back at sea');
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  // Not across more land than a harbour is wide, and not over land met again farther on.
  Object.assign(e, { x: land[0], y: land[1], px: land[0], py: land[1], state: 'waiting', route: [] });
  const inland = routeConvoy(w, e, [[land[0], land[1] + south * 40]]);
  assert.equal(inland.ok, false);
  assert.equal(inland.reason, 'land');
  // A ship at sea gets no such allowance.
  const g = makeKanalkampf();
  const s = groupAt(g, 'eg1', -3.75, 53.6);
  const across = routeConvoy(g, s, [[land[0], land[1] + south * 5]]);
  assert.equal(across.ok, false);
  assert.equal(across.reason, 'land');
});

/** A support group: EG 1 (leader) off Liverpool, EG 2 off the Clyde, nearer to the Clyde than to Liverpool. */
function supportGroup() {
  const w = makeKanalkampf();
  const lead = groupAt(w, 'eg1', -3.75, 53.6);
  const member = groupAt(w, 'eg2', -5.2, 55.3);
  const f = newFormation(w, 'naval', 'eg1');
  assert.ok(addMember(w, f, 'eg2'));
  const liverpool = w.byId.port.get('liverpool');
  const clyde = w.byId.port.get('clyde');
  assert.ok(distance(member.x, member.y, clyde.x, clyde.y) < distance(member.x, member.y, liverpool.x, liverpool.y));
  return { w, lead, member, f, liverpool, clyde };
}

test('a support group: when its leader goes into a port, the others go into that port', () => {
  // (Before 2.12.4, each went into the port nearest to it: here, the Clyde.)
  const { w, lead, member } = supportGroup();
  assert.equal(escortHome(w, lead, 'liverpool'), true);
  run(w, 60);
  assert.equal(member.homeward, true);
  assert.equal(member.destination, 'liverpool', 'the port of its leader, not the nearest');
  assert.equal(member.homeWith, lead.id);
  // The leader makes for another port: so do they.
  assert.equal(escortHome(w, lead, 'clyde'), true);
  run(w, 60);
  assert.equal(member.destination, 'clyde');
  assert.equal(member.homeward, true);
  // Sent home on its own account, a group keeps its own port.
  const b = supportGroup();
  assert.equal(escortHome(b.w, b.member, 'clyde'), true);
  assert.equal(escortHome(b.w, b.lead, 'liverpool'), true);
  run(b.w, 120);
  assert.equal(b.member.destination, 'clyde');
});

test('a support group: when the shortest of them turns for home, all go into the port it makes for', () => {
  const { w, lead, member } = supportGroup();
  run(w, 30);
  member.endurance = 1; // hours left: below what it needs to get home
  run(w, 1300, () => member.homeward && lead.homeward);
  assert.equal(member.lowWarned, true);
  assert.equal(member.homeward, true);
  assert.ok(member.destination, 'it has a port');
  assert.equal(lead.homeward, true, 'the whole group goes home');
  assert.equal(lead.destination, member.destination, 'into the same port');
});

test('an escort goes into port with its convoy', () => {
  // (It did before 2.12.4 too: said by Florian on 29 November 2026, and kept by this test.)
  const w = makeWorld('standard', { seaComms: 'direct' }, 'hiver-atlantique');
  runTo(w, 6 * H + 60);
  for (const u of w.uboats) Object.assign(u, { state: 'gone', goneAt: w.t });
  const c = w.convoys.find((x) => x.type === 'ocean');
  const e = w.escorts.find((x) => x.state === 'inPort');
  assert.ok(c && e);
  const [x, y] = at(-5.0, 55.6);
  Object.assign(c, { x, y, px: x, py: y, route: [], routeLocked: 0, plan: [], legState: null, destination: null, endAction: null, heading: 30, course: 30, est: null, fix: null });
  Object.assign(e, { state: 'escorting', escorting: c.id, joinTarget: null, berthed: false, x: x + 3, y, px: x + 3, py: y, route: [], routeHead: 0, routeLocked: 0, plan: [], homeward: false, destination: null, schedule: null });
  const clyde = w.byId.port.get('clyde');
  const line = routeConvoy(w, c, [[(x + clyde.x + 4) / 2, (y + clyde.y + 6) / 2], [clyde.x + 4, clyde.y + 6]]);
  assert.ok(line.ok, JSON.stringify(line));
  assert.equal(c.destination, 'clyde');
  run(w, 30 * H, (ev) => ev.type === 'convoyArrived');
  assert.equal(c.state, 'arrived');
  run(w, 60);
  assert.equal(e.portId, 'clyde');
  assert.ok(e.state === 'refit' || e.state === 'inPort', `the escort is in port with it: ${e.state}`);
});

test('the port a group was sent to with its leader is kept by a save; an older save has none', () => {
  const { w, lead, member } = supportGroup();
  escortHome(w, lead, 'liverpool');
  run(w, 60);
  assert.equal(member.homeAsked, 'liverpool');
  const snap = JSON.parse(JSON.stringify(snapshot(w)));
  const back = makeKanalkampf();
  restore(back, snap);
  const m = back.escorts.find((x) => x.id === 'eg2');
  assert.equal(m.homeAsked, 'liverpool');
  assert.equal(m.homeWith, 'eg1');
  const old = { ...m };
  delete old.homeAsked;
  fillMissingFields('escort', old, back);
  assert.equal(old.homeAsked, null);
});
