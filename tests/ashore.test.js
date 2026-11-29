// A ship does not end stopped on the land of the chart, and one that is there can be got
// out (2.12.4, Florian's answer of 29 November 2026). And a support group goes into the port
// its leader goes into; an escort goes into port with its convoy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, makeKanalkampf, makeWorld, run, runTo } from './helpers.js';
import { setDictionary, t } from '../src/core/i18n.js';
import { bearing, distance, project } from '../src/sim/geo.js';
import { routeConvoy } from '../src/sim/convoy.js';
import { sendOrder } from '../src/sim/comms.js';
import { addLeg, escortHome, joinConvoy } from '../src/sim/orders.js';
import { addMember, newFormation, removeMember } from '../src/sim/formations.js';
import { armRally, newRally, setDeparture, setRallyPoint } from '../src/sim/rally.js';
import { sendEscortHome, setShipEndAction, stoppedNoWay } from '../src/sim/naval.js';
import { pendingDecisions, watchFamily } from '../src/sim/watch.js';
import { fillMissingFields } from '../src/sim/entities.js';
import { sinkShips } from '../src/sim/naval.js';
import { orderEscortHome } from '../src/ui/actions.js';
import { eventMessage } from '../src/ui/messages.js';
import { alertAnswered, alertFor } from '../src/ui/alertRules.js';
import { reportHtml } from '../src/ui/watchPanel.js';
import { escortStateText } from '../src/ui/format.js';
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

test('legs without end from all round two ports: none leaves the ship stopped on the land', () => {
  // (The relecture of 2.12.4: 13 of 144 such legs still ended on the land, the ship stopped
  // on a strip of it with water just ahead, or put ashore between two looks at the coast.)
  let cases = 0;
  for (const portId of ['liverpool', 'clyde']) {
    for (const km of [4, 10, 16]) {
      for (const bearing of [45, 135, 225, 315]) {
        const probe = makeKanalkampf();
        const p = probe.byId.port.get(portId);
        const from = [p.x + Math.sin((bearing * Math.PI) / 180) * km, p.y + Math.cos((bearing * Math.PI) / 180) * km];
        if (probe.terrain.isLand(from[0], from[1])) continue;
        for (let heading = 0; heading < 360; heading += 45) {
          const w = makeKanalkampf();
          const e = groupAt(w, 'eg1', -5.0, 55.6);
          Object.assign(e, { x: from[0], y: from[1], px: from[0], py: from[1] });
          if (!addLeg(w, e, { heading }).ok) continue;
          let minutesOnLand = 0;
          for (let i = 0; i < 180 && e.state === 'atSea'; i++) {
            run(w, 60);
            if (w.terrain.isLand(e.x, e.y)) minutesOnLand++;
          }
          cases++;
          assert.ok(!(e.state === 'waiting' && w.terrain.isLand(e.x, e.y)), `${portId}, ${km} km at ${bearing}°, heading ${heading}: stopped on the land of the chart`);
          // A strip of the harbour is `harbourStripKm` wide at most: a few minutes.
          assert.ok(minutesOnLand <= 10, `${portId}, ${km} km at ${bearing}°, heading ${heading}: ${minutesOnLand} minutes over the land`);
        }
      }
    }
  }
  assert.ok(cases > 60, `enough of them start at sea: ${cases}`);
});

test('near a port, a ship on its legs crosses a strip of land, not the country behind one creek', () => {
  // (The second relecture of 2.12.4: 16 km north-west of Liverpool, heading 120: 10 km of
  // sea, then 26 km of land with one sample of water in it. That sample was leave to cross.)
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.0, 55.6);
  const p = w.byId.port.get('liverpool');
  const from = [p.x + Math.sin((315 * Math.PI) / 180) * 16, p.y + Math.cos((315 * Math.PI) / 180) * 16];
  Object.assign(e, { x: from[0], y: from[1], px: from[0], py: from[1] });
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(addLeg(w, e, { heading: 120 }).ok);
  assert.equal(secondsOnLand(w, e, 3 * H, () => e.state === 'waiting'), 0);
  assert.equal(e.state, 'waiting', 'stopped before the coast');
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.equal(w.rules.navigation.harbourStripKm, 5);
});

test('far from any port, a ship that stands on a thin strip of land goes on to the water just ahead', () => {
  // A place on the land of the chart with water within 2.5 km on a heading and land again at
  // the look ahead (3 km): a narrow inlet. Stopped there by the look at the coast, the ship
  // could be given no route.
  const w = makeKanalkampf();
  const look = w.rules.navigation.coastLookaheadKm;
  let spot = null;
  for (let lon = -7.5; lon < -3 && !spot; lon += 0.04) {
    for (let lat = 53; lat < 58.5 && !spot; lat += 0.03) {
      const [x, y] = at(lon, lat);
      if (!w.terrain.isLand(x, y)) continue;
      if (w.ports.some((q) => distance(x, y, q.x, q.y) < w.rules.convoy.harbourMarginKm)) continue;
      for (const heading of [0, 45, 90, 135, 180, 225, 270, 315]) {
        const dx = Math.sin((heading * Math.PI) / 180);
        const dy = at(lon, lat + 0.01)[1] > y ? Math.cos((heading * Math.PI) / 180) : -Math.cos((heading * Math.PI) / 180);
        const land = (k) => w.terrain.isLand(x + dx * k, y + dy * k);
        if (land(0.5) && !land(1.5) && !land(2) && land(look) && land(look + 1)) { spot = { x, y, heading }; break; }
      }
    }
  }
  assert.ok(spot, 'such a place exists on the chart');
  const e = groupAt(w, 'eg1', -5.0, 55.6);
  Object.assign(e, { x: spot.x, y: spot.y, px: spot.x, py: spot.y, heading: spot.heading, course: spot.heading });
  assert.ok(setShipEndAction(w, e, { kind: 'hold' }));
  run(w, 61); // one look at the coast, the ship still on the land
  assert.equal(w.terrain.isLand(e.x, e.y), true);
  assert.equal(e.state, 'atSea', 'not stopped on the land it stands on');
  run(w, H, (ev) => ev.type === 'convoyStopped');
  assert.equal(e.state, 'waiting', 'stopped before the land beyond the inlet');
  assert.equal(w.terrain.isLand(e.x, e.y), false, 'at sea');
});

test('a support group meets at sea: a rendezvous on the land is refused, and the point is reached by sea', () => {
  // (The second relecture of 2.12.4: the groups made straight for the point, across the land.)
  const w = makeWorld('standard', {}, 'hiver-atlantique');
  const f = newFormation(w, 'naval', 'eg1', 'Groupe Walker'); // Liverpool
  addMember(w, f, 'eg2'); // the Clyde
  newRally(w, f);
  const inland = at(-3.5, 52.9); // Wales
  assert.equal(w.terrain.isLand(inland[0], inland[1]), true);
  assert.equal(setRallyPoint(w, f, inland[0], inland[1]), false);
  const [x, y] = at(-6.6, 55.6);
  assert.equal(setRallyPoint(w, f, x, y), true);
  setDeparture(w, f, 'eg1', w.t);
  setDeparture(w, f, 'eg2', w.t);
  assert.equal(armRally(w, f), 2);
  const eg1 = w.escorts.find((e) => e.id === 'eg1');
  const eg2 = w.escorts.find((e) => e.id === 'eg2');
  let ashore = 0;
  for (let i = 0; i < 30 * 60; i++) {
    run(w, 60);
    for (const e of [eg1, eg2]) if (e.state === 'waiting' && w.terrain.isLand(e.x, e.y)) ashore++;
  }
  assert.equal(ashore, 0, 'no group stopped on the land on its way to the rendezvous');
  assert.ok(distance(eg1.x, eg1.y, x, y) < 400);
});

test('a group making for a convoy it has no way to stops at sea, near a port too', () => {
  // The convoy is up the channel of the Clyde, where the chart has no way in from outside;
  // the group is in the Mersey. (With the old allowance near a port, it crossed the land.)
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.0, 55.6);
  const liverpool = w.byId.port.get('liverpool');
  const hx = w.convoys.find((c) => c.id === 'hx55');
  const quay = w.byId.port.get('clyde').approaches[0].points.at(-2);
  Object.assign(hx, { x: quay[0], y: quay[1], px: quay[0], py: quay[1], route: [], plan: [] });
  Object.assign(e, { x: liverpool.x - 0.5, y: liverpool.y, px: liverpool.x - 0.5, py: liverpool.y, heading: 330, course: 330 });
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(joinConvoy(w, e, hx.id));
  assert.equal(secondsOnLand(w, e, 2 * H, () => e.state === 'waiting'), 0);
  assert.ok(e.route.length < 6, 'not sent down a whole channel for nothing');
  run(w, 2 * H);
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(distance(e.x, e.y, liverpool.x, liverpool.y) < 60, 'it has not gone far');
});

test('a ship at sea in a loch the chart has no way out of is not sent across the hills', () => {
  // Loch Fyne, 40 km from the Clyde: within the margin of the harbour, but at sea.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.4, 55.992);
  const clyde = w.byId.port.get('clyde');
  assert.equal(w.terrain.isLand(e.x, e.y), false);
  assert.ok(distance(e.x, e.y, clyde.x, clyde.y) < w.rules.convoy.harbourMarginKm);
  assert.equal(escortHome(w, e, 'clyde'), false);
  assert.equal(e.state, 'waiting');
  assert.deepEqual(e.route, []);
  assert.equal(secondsOnLand(w, e, 600), 0);
});

// ---- 2.12.5: a group that stops for want of a way by sea says so (Florian, 29 November 2026) ----
// Loch Fyne (lon −5.4, lat 55.992): at sea, with no way out on the chart of the routes.

test('short of fuel with no way home: the journal and the alert say so, and a line by hand is the way out', () => {
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.4, 55.992);
  e.endurance = 6 * H; // far below what a way home and a day to spare take
  const events = run(w, 700);
  const low = events.find((x) => x.type === 'escortLowFuel');
  assert.ok(low, 'the low-fuel report');
  assert.equal(low.noWay, true);
  assert.equal(low.member, false);
  assert.equal(stoppedNoWay(e), true);
  const said = eventMessage(w, low).text;
  assert.equal(said, "Le 1er groupe d'escorte est à court de mazout, mais n'a pas de chemin de mer vers un port : il s'arrête. Tracez-lui une route à la main.");
  assert.equal(events.filter((x) => x.type === 'escortNoWay').length, 0, 'one line, not two');
  // The alert says the same, and stays open: the group is marked homeward, but goes nowhere.
  const alert = alertFor(w, { ...low, live: true }, new Map());
  assert.equal(alert.variant, 'noWay');
  assert.match(t(`alerts.${alert.type}.${alert.variant}`, alert.params), /doit rentrer se ravitailler, mais n'a pas de chemin de mer vers un port : il s'arrête\. Tracez-lui/);
  assert.equal(alertAnswered(w, alert), false, 'still to be answered');
  // The watch report does not offer « Rentrer au port » for it.
  const decision = pendingDecisions(w).find((d) => d.kind === 'waiting' && d.unitId === 'eg1');
  assert.equal(decision.noWay, true);
  // What the line tells the player to do can be done, from the loch itself: four points down
  // Loch Fyne and the Kilbrannan Sound, to the open water south of Arran.
  const line = routeConvoy(w, e, [at(-5.315, 55.787), at(-5.399, 55.639), at(-5.399, 55.598), at(-5.301, 55.302)]);
  assert.equal(line.ok, true, JSON.stringify(line));
  assert.equal(alertAnswered(w, alert), false, 'on its way out, not yet on its way home');
  assert.equal(secondsOnLand(w, e, 4 * H, () => e.state === 'waiting'), 0);
  assert.equal(e.state, 'waiting', 'at the end of its line');
  assert.equal(e.dry, false);
  assert.equal(pendingDecisions(w).find((d) => d.kind === 'waiting' && d.unitId === 'eg1').noWay, undefined, 'an end of orders like any other');
  assert.equal(escortHome(w, e, null), true, 'and from there it has a way');
  assert.equal(alertAnswered(w, alert), true);
  // With a way, the report is the old one.
  const k = makeKanalkampf();
  const g = groupAt(k, 'eg1', -3.75, 53.6);
  g.endurance = 6 * H;
  const lowWithWay = run(k, 700).find((x) => x.type === 'escortLowFuel');
  assert.equal(lowWithWay.noWay, false);
  assert.equal(lowWithWay.member, false);
  assert.match(eventMessage(k, lowWithWay).text, /est à court de mazout et rentre\./);
  assert.equal(alertFor(k, { ...lowWithWay, live: true }, new Map()).variant, 'alone');
  // An event of a game saved before (no `noWay`): the old line too.
  assert.match(eventMessage(k, { type: 'escortLowFuel', escort: 'EG 9', escortId: 'eg1', t: 0 }).text, /est à court de mazout et rentre\./);
});

test('out of fuel with no way home: it stays where it is, and nothing tells the player to draw it a route', () => {
  const d = makeKanalkampf();
  const dry = groupAt(d, 'eg1', -5.4, 55.992);
  dry.endurance = 6 * H;
  const low = run(d, 700).find((x) => x.type === 'escortLowFuel');
  const lowAlert = alertFor(d, { ...low, live: true }, new Map());
  assert.equal(alertAnswered(d, lowAlert), false);
  dry.endurance = 1;
  const out = run(d, 30).find((x) => x.type === 'escortDry');
  assert.ok(out, 'the report of a group out of fuel');
  assert.equal(out.noWay, true);
  // (A group out of fuel cannot be drawn a route: no line tells the player to.)
  const drySaid = eventMessage(d, out).text;
  assert.equal(drySaid, "1er groupe d'escorte n'a plus de mazout et pas de chemin de mer vers un port : il reste où il est.");
  assert.equal(routeConvoy(d, dry, [at(-5.315, 55.787)]).ok, false);
  assert.equal(stoppedNoWay(dry), true);
  assert.equal(escortStateText(d, dry), 'À sec : arrêté, sans chemin de mer vers un port');
  const dryAlert = alertFor(d, { ...out, live: true }, new Map());
  assert.equal(dryAlert.variant, 'noWay');
  assert.doesNotMatch(t(`alerts.${dryAlert.type}.${dryAlert.variant}`, dryAlert.params), /Tracez|rentre/);
  assert.equal(alertAnswered(d, lowAlert), true, 'the low-fuel alert asked for a route: it gives way to this one');
  assert.equal(alertAnswered(d, dryAlert), false);
  // The order of the sheet (only the port can still be chosen): its message, and no line.
  const app = { world: d, dirtyPanels: false };
  orderEscortHome(app, dry, 'clyde');
  assert.equal(app.sheetMessage.text, "Pas de chemin de mer d'ici vers un port : à sec, le groupe reste où il est.");
  assert.equal(sendEscortHome(d, dry), false);
  assert.equal(run(d, 5).filter((x) => x.type === 'escortNoWay').length, 0, 'it has nothing more to say');
  assert.equal(pendingDecisions(d).some((x) => x.unitId === 'eg1'), false, 'and no decision is asked for it at the relief');
  // With a way, a group out of fuel says where it goes, as before.
  const v = makeKanalkampf();
  const crawl = groupAt(v, 'eg1', -3.75, 53.6);
  Object.assign(crawl, { endurance: 1, lowWarned: true });
  const crawlOut = run(v, 30).find((x) => x.type === 'escortDry');
  assert.equal(crawlOut.noWay, false);
  assert.match(eventMessage(v, crawlOut).text, /n'a plus de mazout : il rentre à \S.* à \d+ nœuds au plus\./);
  assert.match(escortStateText(v, crawl), /^À sec : rentre au port à \d+ nœuds$/);
  assert.equal(stoppedNoWay(crawl), false);
});

test('« Rentrer au port » with no way: the journal names the group that stops, a member of a support group too', () => {
  // The order of the page goes to every group of the support group.
  const { w, lead, member, f } = supportGroup();
  const [mx, my] = at(-5.4, 55.992);
  Object.assign(member, { x: mx, y: my, px: mx, py: my });
  const app = { world: w, dirtyPanels: false };
  orderEscortHome(app, lead);
  assert.equal(lead.destination, 'liverpool', 'the leader goes in');
  assert.equal(stoppedNoWay(member), true);
  assert.equal(app.sheetMessage.text, "EG 2 : pas de chemin de mer d'ici vers un port, arrêté. À retirer de la formation, puis route à tracer à la main.");
  const none = run(w, 60).filter((x) => x.type === 'escortNoWay');
  assert.equal(none.length, 1, 'said once');
  assert.equal(none[0].escortId, member.id);
  assert.equal(none[0].member, true);
  // (A line drawn from a member goes to its leader: it is taken out of the formation first.)
  assert.equal(eventMessage(w, none[0]).text, "Le 2e groupe d'escorte n'a pas de chemin de mer vers un port : il s'arrête. Retirez-le de sa formation, puis tracez-lui une route à la main.");
  assert.equal(run(w, 600).filter((x) => x.type === 'escortNoWay').length, 0, 'and not again at every look');
  // What the line says can be done: out of the formation, its route holds.
  removeMember(w, f, member.id);
  assert.equal(routeConvoy(w, member, [at(-5.315, 55.787), at(-5.399, 55.639)]).ok, true);
  const after = run(w, 120);
  assert.equal(member.state, 'atSea');
  assert.ok(member.route.length > 0, 'still on its line');
  assert.equal(after.filter((x) => x.type === 'escortNoWay').length, 0);
  // The leader sent in by another way (its own order, a line into a port): the member follows, and says so itself.
  const b = supportGroup();
  Object.assign(b.member, { x: mx, y: my, px: mx, py: my });
  assert.equal(escortHome(b.w, b.lead, 'liverpool'), true);
  const followed = run(b.w, 60).filter((x) => x.type === 'escortNoWay');
  assert.equal(followed.length, 1);
  assert.equal(followed[0].member, true);
  assert.equal(run(b.w, 600).filter((x) => x.type === 'escortNoWay').length, 0);
  // A member short of fuel there: the same advice.
  const c = supportGroup();
  Object.assign(c.member, { x: mx, y: my, px: mx, py: my, endurance: 6 * H });
  const lowMember = run(c.w, 700).find((x) => x.type === 'escortLowFuel' && x.escortId === c.member.id);
  assert.equal(lowMember.noWay, true);
  assert.equal(lowMember.member, true);
  assert.match(eventMessage(c.w, lowMember).text, /il s'arrête\. Retirez-le de sa formation, puis tracez-lui une route à la main\.$/);
  const memberAlert = alertFor(c.w, { ...lowMember, live: true }, new Map());
  assert.equal(memberAlert.variant, 'noWayMember');
  assert.match(t(`alerts.${memberAlert.type}.${memberAlert.variant}`, memberAlert.params), /Retirez-le de sa formation/);
  // A group on its own, told to go in: the sheet and the journal.
  const o = makeKanalkampf();
  const told = groupAt(o, 'eg1', -5.4, 55.992);
  const appO = { world: o, dirtyPanels: false };
  orderEscortHome(appO, told, 'clyde');
  assert.equal(appO.sheetMessage.text, "Pas de chemin de mer d'ici vers un port : le groupe s'arrête. Tracez-lui une route à la main.");
  const lone = run(o, 5).filter((x) => x.type === 'escortNoWay');
  assert.equal(lone.length, 1);
  assert.equal(lone[0].member, false);
  assert.equal(eventMessage(o, lone[0]).text, "Le 1er groupe d'escorte n'a pas de chemin de mer vers un port : il s'arrête. Tracez-lui une route à la main.");
  // Told again while it is stopped: the sheet answers again, the journal has said it.
  appO.sheetMessage = null;
  orderEscortHome(appO, told, 'liverpool');
  assert.match(appO.sheetMessage.text, /^Pas de chemin de mer d'ici vers un port : le groupe s'arrête\./);
  assert.equal(run(o, 5).filter((x) => x.type === 'escortNoWay').length, 0);
});

test('« Rentrer au port » by radio, with no way: the journal gives the reason at the relief', () => {
  // The inner Moray Firth: no way on the chart, and outside the waters followed live. Before
  // 2.12.5 the group dropped its line and stopped, and the report only said the order failed.
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -4.2, 57.5);
  Object.assign(e, { endurance: 300 * 86400, orderedKn: 1 }); // slow: still on its line at the relief
  assert.equal(routeConvoy(w, e, [at(-4.14, 57.56)]).ok, true);
  assert.equal(sendOrder(w, e, 'home', null).via, 'radio');
  const before = run(w, 2 * H - 1);
  assert.equal(before.filter((x) => x.type === 'escortNoWay' || x.type === 'orderFailed').length, 0);
  assert.equal(e.state, 'atSea');
  const atRelief = run(w, 2);
  assert.equal(atRelief.filter((x) => x.type === 'orderFailed').length, 1);
  const why = atRelief.filter((x) => x.type === 'escortNoWay');
  assert.equal(why.length, 1);
  assert.match(eventMessage(w, why[0]).text, /n'a pas de chemin de mer vers un port : il s'arrête\. Tracez-lui une route à la main\./);
  assert.equal(stoppedNoWay(e), true);
  assert.equal(watchFamily('escortNoWay'), 'escort', 'the watch report keeps the line');
  // A support group sent in by the page, a member out of touch with no way, the leader still
  // at sea at the relief: the member hears its leader and gets its order in the same second.
  // It stops once, and says it once.
  const s = supportGroup();
  const [lx, ly] = at(-5.6, 53.9);
  Object.assign(s.lead, { x: lx, y: ly, px: lx, py: ly });
  const [mx, my] = at(-4.2, 57.5);
  Object.assign(s.member, { x: mx, y: my, px: mx, py: my });
  orderEscortHome({ world: s.w, dirtyPanels: false }, s.lead);
  run(s.w, 2 * H - 1);
  assert.equal(s.lead.state, 'atSea');
  assert.equal(s.lead.homeward, true);
  const both = run(s.w, 2).filter((x) => x.type === 'escortNoWay' && x.escortId === s.member.id);
  assert.equal(both.length, 1, `${both.length} lines`);
  assert.equal(both[0].member, true);
  assert.equal(stoppedNoWay(s.member), true);
});

test('the watch report: a group stopped for want of a way is not offered « Rentrer au port », whenever it was written', () => {
  const w = makeKanalkampf();
  const e = groupAt(w, 'eg1', -5.4, 55.992);
  // The report is written while the group simply waits, at the end of a short line in the loch.
  assert.equal(routeConvoy(w, e, [at(-5.39, 55.975)]).ok, true);
  run(w, 4 * H, (x) => x.type === 'watchReport');
  const report = w.watch.reports.at(-1);
  const app = { world: w, dirtyPanels: false };
  const line = () => reportHtml(app, report).split('</li>').find((l) => /EG 1 /.test(l) && /data-watch="see"/.test(l)) || '';
  assert.match(line(), /EG 1 a fini ses ordres et attend en mer\./);
  assert.match(line(), /data-watch="home"/);
  // Its button pressed: no way. The same report says so now, and no longer offers the button.
  orderEscortHome(app, e);
  assert.equal(stoppedNoWay(e), true);
  assert.match(line(), /EG 1 est arrêté, sans chemin de mer vers un port\./);
  assert.doesNotMatch(line(), /data-watch="home"/);
  // A report written while it is stopped there says the same.
  run(w, 4 * H, (x) => x.type === 'watchReport');
  const later = w.watch.reports.at(-1);
  const laterLine = () => reportHtml(app, later).split('</li>').find((l) => /EG 1 /.test(l) && /data-watch="see"/.test(l)) || '';
  assert.equal(later.decisions.find((d) => d.unitId === 'eg1').noWay, true);
  assert.match(laterLine(), /EG 1 est arrêté, sans chemin de mer vers un port\./);
  // Out in open water and waiting there, the button is back, in that report too.
  const [ox, oy] = at(-5.3, 55.3);
  Object.assign(e, { x: ox, y: oy, px: ox, py: oy, homeward: false });
  assert.match(laterLine(), /EG 1 a fini ses ordres et attend en mer\./);
  assert.match(laterLine(), /data-watch="home"/);
});

test('a member kept from its leader by a land says once that the coast stopped it', () => {
  // (Older than 2.12.5.) Set going again by its leader at every look, and stopped again at the
  // same coast, it said so several times a minute: thousands of lines in the journal.
  const { w, lead, member, f } = supportGroup();
  const [mx, my] = at(-5.0, 55.4); // the Firth of Clyde: Galloway lies between it and the leader
  Object.assign(member, { x: mx, y: my, px: mx, py: my });
  // (A long line down the Irish Sea: the leader is still sailing at the end of this test.)
  assert.equal(routeConvoy(w, lead, [at(-4.6, 53.9), at(-5.4, 54.2), at(-5.6, 53.0), at(-6.0, 51.5)]).ok, true);
  const stops = run(w, 4 * H).filter((x) => x.type === 'convoyStopped' && x.convoyId === member.id);
  assert.equal(stops.length, 1, `${stops.length} lines`);
  assert.equal(w.terrain.isLand(member.x, member.y), false);
  assert.ok(member.coastSaid, 'where it said it');
  assert.ok(distance(member.x, member.y, ...member.coastSaid) < w.rules.navigation.coastLookaheadKm);
  // A game saved there and loaded again is the same game, and stays quiet.
  const snap = JSON.parse(JSON.stringify(snapshot(w)));
  const back = makeKanalkampf();
  restore(back, snap);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot(back))), snap);
  assert.equal(run(back, H).filter((x) => x.type === 'convoyStopped' && x.convoyId === member.id).length, 0);
  // Stopped at another place, it says so. Put back where it started: its leader has sailed on,
  // the bearing is another, and the coast stops it some ten kilometres from the first place.
  const first = member.coastSaid;
  Object.assign(member, { x: mx, y: my, px: mx, py: my });
  const elsewhere = run(w, 3 * H).filter((x) => x.type === 'convoyStopped' && x.convoyId === member.id);
  assert.equal(lead.state, 'atSea', 'the leader still sails');
  assert.equal(elsewhere.length, 1, `${elsewhere.length} lines`);
  assert.ok(distance(...member.coastSaid, ...first) > w.rules.navigation.coastLookaheadKm);
  // Out of the formation, what it said is forgotten.
  removeMember(w, f, member.id);
  assert.equal(member.coastSaid, null);
  // A group on its own, stopped twice at the same place by two orders of the player, says it twice.
  const k = makeKanalkampf();
  const g = groupAt(k, 'eg1', -5.0, 55.4);
  const toCoast = bearing(g.x, g.y, ...at(-4.88, 55.22));
  let n = 0;
  for (let i = 0; i < 2; i++) {
    assert.equal(addLeg(k, g, { heading: toCoast }).ok, true);
    n += run(k, 3 * H).filter((x) => x.type === 'convoyStopped' && x.convoyId === g.id).length;
    assert.equal(g.state, 'waiting');
  }
  assert.equal(n, 2);
});

test('the sheet: « Rentrer au port » for a support group, with no port named', () => {
  // (The buttons of a watch report name no port: each group went into its own nearest.)
  const { w, lead, member } = supportGroup();
  const app = { world: w, dirtyPanels: false };
  orderEscortHome(app, member);
  assert.equal(lead.destination, 'liverpool');
  assert.equal(member.destination, 'liverpool', "the port nearest to the leader, for all");
  assert.ok(!app.sheetMessage, 'no word of a missing way');
  // A member in port is not sent, and that is not « no way ».
  const b = supportGroup();
  Object.assign(b.member, { state: 'refit', berthed: true, portId: 'clyde' });
  const appB = { world: b.w, dirtyPanels: false };
  orderEscortHome(appB, b.lead, 'liverpool');
  assert.equal(b.lead.destination, 'liverpool');
  assert.ok(!appB.sheetMessage, JSON.stringify(appB.sheetMessage));
  // No way at all: the sheet says so.
  const c = makeKanalkampf();
  const lost = groupAt(c, 'eg1', -2.2, 53.5);
  const appC = { world: c, dirtyPanels: false };
  orderEscortHome(appC, lost);
  assert.ok(appC.sheetMessage && /^Pas de chemin de mer/.test(appC.sheetMessage.text), JSON.stringify(appC.sheetMessage));
  assert.equal(lost.state, 'waiting');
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
  // With no port named either: no port's field reaches it, and the nearest as the crow flies is taken.
  const w2 = makeKanalkampf();
  const e2 = groupAt(w2, 'eg1', -2.6, 53.42);
  assert.equal(escortHome(w2, e2), true);
  assert.equal(e2.destination, 'liverpool');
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
