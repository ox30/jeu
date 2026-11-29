// The war at sea: U-boats that hunt the convoys at night, the escort groups that protect
// them, bombers against the coastal convoys, and the radio direction-finding fixes that
// betray a U-boat's position, roughly, when it reports a convoy.

import { KNOT_KMH, bearing, distance, headingVector, polylineLength, project, unproject } from './geo.js';
import { clearAtSea, fieldJoin, seaKmToPort, seaPath, shortOfHarbour } from './searoute.js';
import { emit } from './events.js';
import { solveIntercept } from './intercept.js';
import { acceptingPorts, adoptWayOut, channelOut, currentSpeed, harbourOf, setConvoyEndAction, stepShip } from './convoy.js';
import { canHunt, dive, endHunt, engage, isSubmerged, rearm, spotAttacker, startHunt, stepHunt, willCounter } from './asw.js';
import { callBoats, noteConvoy } from './bdu.js';
import { inClosedWaters, moveTo, openForUboat, steerUboat, uboatSpot } from './uboatnav.js';
import { completeEntity, declareFields } from './entities.js';
import { parseGameDate } from '../core/time.js';
import { isNight } from './daylight.js';

// Whether the player was told that the convoy came within reach of the escorts.
declareFields('convoy', (c) => {
  c.rangeAlerted = false;
});

// ---- ships lost -------------------------------------------------------------------

/** Sinks `n` ships of a convoy; tankers and freighters go down in proportion. */
export function sinkShips(world, c, n, cause) {
  let tankers = 0;
  let freighters = 0;
  let fuel = 0;
  let materiel = 0;
  for (let i = 0; i < n && c.ships > 0; i++) {
    const tanker = c.tankers > 0 && world.rng.next() < c.tankers / c.ships;
    c.ships--;
    if (tanker) {
      c.tankers--;
      tankers++;
      const lost = Math.min(c.cargo.fuel, c.fuelPerTanker);
      c.cargo.fuel -= lost;
      fuel += lost;
    } else {
      c.freighters = Math.max(0, c.freighters - 1);
      freighters++;
      const lost = Math.min(c.cargo.materiel, c.materielPerFreighter);
      c.cargo.materiel -= lost;
      materiel += lost;
    }
  }
  const sunk = tankers + freighters;
  if (!sunk) return 0;
  world.stats.shipsSunk += sunk;
  world.stats.cargoLost += fuel + materiel;
  emit(world, 'shipsSunk', {
    convoy: c.name, convoyId: c.id, sunk, tankers, freighters, fuel: Math.round(fuel), materiel: Math.round(materiel), cause,
    x: c.x, y: c.y, left: c.ships,
  });
  if (c.ships <= 0) {
    c.state = 'lost';
    c.route = [];
    c.plan = [];
    c.endAction = null; // (2.12.4) lost, it has no route to end: the order went a step later
    emit(world, 'convoyLost', { convoy: c.name, convoyId: c.id });
  }
  return sunk;
}

/** Bombs on a convoy at sea (called when a raid sent against a convoy drops its load). */
export function attackConvoyFromAir(world, c, raid, accuracy) {
  if (c.state !== 'atSea') return;
  const p = Math.min(0.5, world.rules.convoyAir.pSinkPerBomber * accuracy);
  const n = world.rng.binomial(raid.bombers, p);
  emit(world, 'convoyBombed', { convoy: c.name, convoyId: c.id, raid: raid.label, sunk: n, x: c.x, y: c.y });
  sinkShips(world, c, n, 'air');
}

// ---- escort groups ----------------------------------------------------------------

// The first radar sets: a dated datum of the scenario, group by group (`radarFrom`), in place
// of a switch for the whole scenario. A game saved before gets it from the scenario too.
declareFields('escort', (e, world) => {
  const def = (world.scenario.escorts || []).find((d) => d.id === e.id);
  e.radar = Boolean(def && def.radar); // a set on board (rules.asw.radar)
  e.radarFrom = def && def.radarFrom ? (parseGameDate(def.radarFrom) - world.startMs) / 1000 : null; // fitted in port from then on
});

// What the life of a group at sea keeps on it, beyond what the scenario describes.
declareFields('escort', (e) => {
  e.berthed = e.state === 'inPort' || e.state === 'refit'; // alongside: leaving takes escortGroups.sailDelayH to cast off
  e.leftConvoy = null; // convoy it was ordered to leave: it does not take station again by itself
  // Its exit step, given in port (convoy.js, planExit): the channel it goes out by (null: the
  // roads), and whether a step was given at all. `routeHead`: the first points of its route
  // that are its charted way out of port, which the player cannot move.
  e.exitChannel = null;
  e.exitPlanned = false;
  e.routeHead = 0;
  // Going into port by a line the player drew into its circle (convoy.js, routeConvoy), not
  // by an order to go home: the end of that line can still be told otherwise. (Read with
  // `homeward` only: it means nothing once the group is no longer going into port.)
  e.lineIntoPort = false;
  // Going into port because the leader of its support group does (formations.js): its id.
  // It takes station again if the leader, still at sea, no longer goes in (2.12.3).
  e.homeWith = null;
  // The port it was sent to then (2.12.4): the leader's, which it follows if the leader changes port.
  e.homeAsked = null;
  // When it last looked for a way round the land to the convoy it makes for (2.12.4).
  e.steerTriedT = 0;
  e.boost = false; // sprinting above its sea speed (endurance burnt faster)
  e.boostKn = null;
  e.dry = false; // out of fuel: into port at a crawl (dryKn)
  e.dryKn = null;
  e.endAction = { kind: 'stop' }; // at the end of its route: stop | hold | escort | hunt | port
  e.routeEnded = false;
});

/**
 * An escort group as the scenario describes it. What the subsystems keep on it (depth
 * charges and hunts, radar, formation, timetable, last sure point…) is declared by each of
 * them (entities.js) and added by completeEntity().
 */
export function createEscortGroup(world, def) {
  const port = world.byId.port.get(def.from);
  return completeEntity('escort', {
    kind: 'escort',
    id: def.id,
    name: def.name,
    short: def.short || def.name,
    ships: def.ships,
    composition: def.composition || '',
    speedKn: def.speedKn,
    legKn: null,
    speed: (def.speedKn * KNOT_KMH) / 3600,
    x: port.x,
    y: port.y,
    px: port.x,
    py: port.y,
    heading: 270,
    course: 270,
    route: [],
    routeLocked: 0,
    plan: [],
    legState: null,
    state: 'inPort', // inPort | atSea | waiting | escorting | hunting | refit
    portId: port.id,
    destination: null,
    joinTarget: null, // convoy the group is ordered to meet
    escorting: null, // convoy the group is with
    enduranceMax: def.enduranceDays * 86400,
    endurance: def.enduranceDays * 86400,
    timer: 0,
    lowWarned: false,
    homeward: false,
    behaviour: def.behaviour || 'stay', // stay with the convoy, or hunt the contacts
    huntFor: null,
  }, world);
}

/** Number of escort ships with a convoy (a group away hunting does not count). */
export function escortStrength(world, c) {
  let n = 0;
  for (const e of world.escorts) if (e.state === 'escorting' && e.escorting === c.id) n += e.ships;
  return n;
}

function enterPort(world, e, port) {
  e.state = 'refit';
  e.berthed = true;
  e.homeward = false;
  e.lineIntoPort = false;
  e.homeWith = null;
  e.homeAsked = null;
  e.coastSaid = null; // (convoy.js, checkCoast)
  e.portId = port.id;
  e.x = port.x;
  e.y = port.y;
  e.route = [];
  e.routeHead = 0;
  // The exit step was this sortie's: the next one is prepared afresh.
  e.exitChannel = null;
  e.exitPlanned = false;
  e.plan = [];
  e.legState = null;
  e.destination = null;
  e.escorting = null;
  e.joinTarget = null;
  e.timer = world.rules.escortGroups.refitHours * 3600;
  emit(world, 'escortInPort', { escort: e.name, escortId: e.id, port: port.name });
}

function join(world, e, c) {
  e.state = 'escorting';
  e.escorting = c.id;
  e.joinTarget = null;
  e.route = [];
  e.routeHead = 0;
  e.plan = [];
  e.legState = null;
  emit(world, 'escortJoined', { escort: e.name, escortId: e.id, convoy: c.name, convoyId: c.id });
}

/**
 * The way into a port from where the ship is: by sea to the nearest point of one of the
 * port's channels (not back to its entrance when the ship is already in it), then up the
 * channel; straight to the port when it has none. { route, locked, km } or null.
 */
export function homeRoute(world, u, port) {
  const from = [u.x, u.y];
  const options = [];
  // Where the shortest way joins a channel, from the port's field (around the land already).
  const best = fieldJoin(world, port, u.x, u.y);
  if (best) options.push({ join: best.join, tail: best.tail, km: best.km });
  for (const a of port.approaches || []) {
    const pts = a.points;
    let rest = polylineLength(pts);
    // Beyond the field (far out at sea): by a channel's entrance.
    if (!best) {
      options.push({ join: pts[0], tail: pts.slice(1), km: distance(u.x, u.y, pts[0][0], pts[0][1]) + rest });
      continue;
    }
    for (let i = 1; i < pts.length; i++) {
      const seg = distance(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      rest -= seg;
      const near = closestOnSegment(pts[i - 1], pts[i], from);
      options.push({ join: [near.x, near.y], tail: pts.slice(i), km: near.d + rest + distance(near.x, near.y, pts[i][0], pts[i][1]) });
    }
  }
  if (!options.length) options.push({ join: [port.x, port.y], tail: [], km: distance(u.x, u.y, port.x, port.y) });
  // The field's join first; then the nearest points of the channels, as the crow flies.
  options.sort((a, b) => (a === options[0] && best ? -1 : b === options[0] && best ? 1 : a.km - b.km));
  for (const o of options.slice(0, 4)) {
    const path = seaPath(world, from, o.join, o.tail.length ? 0 : world.rules.convoy.harbourMarginKm);
    if (!path) continue;
    const route = [...path, ...o.tail.map(([x, y]) => [x, y])];
    // Two points one on the other (joining at a channel's corner): one is enough.
    const clean = route.filter((p, i) => i === 0 || distance(p[0], p[1], route[i - 1][0], route[i - 1][1]) > 0.2);
    return { route: clean, locked: o.tail.length, km: polylineLength([from, ...clean]) };
  }
  // (2.12.4.) No way on the chart, and the ship stands on its land (the land round a harbour,
  // which a line drawn into the port may cross): within the margin of that harbour it goes
  // straight in. Not a ship at sea, in a loch the chart has no way out of: it would cross
  // the hills to get there.
  const straight = distance(u.x, u.y, port.x, port.y);
  if (straight <= world.rules.convoy.harbourMarginKm && world.terrain.isLand(u.x, u.y)) return { route: [[port.x, port.y]], locked: 1, km: straight };
  return null;
}

function closestOnSegment(a, b, p) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  const x = a[0] + dx * k;
  const y = a[1] + dy * k;
  return { x, y, d: distance(x, y, p[0], p[1]) };
}

/**
 * Ports the group can go back to, nearest by sea first: [{ port, km, hours }]. The distances
 * come from each port's field (worked out once): cheap enough for a sheet redrawn every
 * moment at high speed.
 */
export function portChoices(world, e) {
  const list = [];
  // At the speed ordered (a group out of fuel: its crawl).
  const kn = Math.min(e.speedKn, e.orderedKn || e.speedKn, e.dryKn || Infinity);
  for (const port of acceptingPorts(world, e)) {
    if (port.foreign) continue;
    const km = seaKmToPort(world, port, e.x, e.y);
    if (km === null) continue;
    list.push({ port, km, hours: km / KNOT_KMH / kn });
  }
  return list.sort((a, b) => a.km - b.km);
}

/** Stopped for want of a way by sea into a port (sendEscortHome): marked homeward, going nowhere. */
export function stoppedNoWay(e) {
  return e.state === 'waiting' && Boolean(e.homeward) && !e.destination;
}

/** A member of a support group, not its leader: its orders come through the leader, and it cannot be drawn a route of its own. */
function inStationOf(world, e) {
  const f = e.formation ? (world.formations || []).find((x) => x.id === e.formation) : null;
  return Boolean(f && f.members[0] !== e.id);
}

/**
 * Sends the group into a port (the one given, or the nearest by sea), around the land.
 * Returns whether there is a way. (2.12.4.) With none, the group stops where it is and waits:
 * before, it kept the route it had, and followed it as if it led home. (2.12.5.) And the
 * journal says so (`escortNoWay`, with `member` for a group that must first be taken out of
 * its support group), once, when the group stops; unless the caller says it itself
 * (`quiet`): the low-fuel and dry reports, which have their own words.
 */
export function sendEscortHome(world, e, portId = null, { quiet = false } = {}) {
  // Already stopped for want of a way: asked again (its leader heard at the relief and the
  // order by radio delivered in the same second, a second click), it has nothing new to say.
  const already = stoppedNoWay(e);
  let port = portId ? world.byId.port.get(portId) : null;
  let way = port ? homeRoute(world, e, port) : null;
  if (!way) {
    const best = portChoices(world, e)[0];
    port = best ? best.port : null;
    way = port ? homeRoute(world, e, port) : null;
  }
  if (!way) {
    // (Not in the field of any port: the nearest as the crow flies, if its harbour is at hand.)
    const near = acceptingPorts(world, e).filter((q) => !q.foreign)
      .map((q) => ({ q, d: distance(e.x, e.y, q.x, q.y) })).sort((a, b) => a.d - b.d)[0];
    port = near ? near.q : null;
    way = port ? homeRoute(world, e, port) : null;
  }
  e.escorting = null;
  e.joinTarget = null;
  clearHunt(e);
  e.state = 'atSea';
  e.plan = [];
  e.legState = null;
  e.homeward = true;
  e.lineIntoPort = false;
  e.homeWith = null;
  e.homeAsked = null;
  if (way) {
    e.route = way.route;
    e.routeHead = 0;
    e.routeLocked = way.locked;
    e.destination = port.id;
    // (The same order given to a convoy: its route ends in the port, nothing comes after.)
    if (e.kind === 'convoy') e.endAction = null;
    return true;
  }
  // No way by sea from here. (`homeward` stays: what sends it home by itself does not ask
  // again at every look; any order of the player ends it.)
  e.state = 'waiting';
  e.route = [];
  e.routeHead = 0;
  e.routeLocked = 0;
  e.destination = null;
  // (Not a group out of fuel: it said so when it ran dry, and cannot be drawn a route.)
  if (!quiet && !already && e.kind === 'escort' && !e.dry) emit(world, 'escortNoWay', { escort: e.name, escortId: e.id, x: e.x, y: e.y, member: inStationOf(world, e) });
  return false;
}

/** The group stops hunting (it keeps its other orders). */
export function clearHunt(e) {
  e.huntFor = null;
  e.huntUntil = null;
  e.huntPath = null;
  e.engage = null;
}

/** In port: the refit runs its time, then the group is ready, bunkers and racks full. */
function stayInPort(world, e, dt) {
  e.berthed = true;
  // The dockyard fits its first radar set, from the date the scenario gives for this group.
  if (!e.radar && e.radarFrom !== null && world.t >= e.radarFrom) {
    e.radar = true;
    emit(world, 'escortRadar', { escort: e.name, escortId: e.id, port: world.byId.port.get(e.portId).name });
  }
  if (e.state !== 'refit') return;
  e.timer -= dt;
  if (e.timer > 0) return;
  e.state = 'inPort';
  e.endurance = e.enduranceMax;
  rearm(e); // depth charges come aboard with the fuel, at no extra delay
  e.lowWarned = false;
  e.dry = false;
  e.dryKn = null;
  emit(world, 'escortReady', { escort: e.name, escortId: e.id, port: world.byId.port.get(e.portId).name });
}

/**
 * Raising steam and casting off: a group that leaves its berth stays alongside a while
 * (rules: escortGroups.sailDelayH). Returns true while it is still alongside.
 */
function castingOff(world, e) {
  if (e.berthed) {
    e.berthed = false;
    const berth = world.byId.port.get(e.portId);
    const delay = world.rules.escortGroups.sailDelayH ?? 0;
    if (e.state !== 'escorting' && berth && distance(e.x, e.y, berth.x, berth.y) < 1) e.underwayAt = world.t + delay * 3600;
  }
  return Boolean(e.underwayAt && world.t < e.underwayAt);
}

/**
 * Fuel for the way home: the group turns back while it still can (the way into the nearest
 * port at its speed, and a day to spare), looked at every ten minutes. Returns true when it
 * has just turned for home.
 */
function turnsHomeForFuel(world, e) {
  if (e.lowWarned || e.dry || world.t % 600 !== 0 || e.endurance >= homeReserve(world, e)) return false;
  e.lowWarned = true;
  const left = e.state === 'escorting' ? world.convoys.find((c) => c.id === e.escorting) : null;
  const [x, y] = [e.x, e.y];
  // (2.12.5: `noWay` when there is no way home by sea: the report does not say it goes home.)
  const way = sendEscortHome(world, e, null, { quiet: true });
  emit(world, 'escortLowFuel', {
    escort: e.name, escortId: e.id, convoy: left ? left.name : null, convoyId: left ? left.id : null, x, y, noWay: !way, member: !way && inStationOf(world, e),
  });
  return true;
}

/** With its convoy: in station ahead of it; the convoy in port (or lost), the group goes in too. */
function keepStation(world, e) {
  const c = world.convoys.find((x) => x.id === e.escorting);
  if (!c || c.state !== 'atSea') {
    if (c && c.state === 'arrived') enterPort(world, e, world.byId.port.get(c.portId));
    else sendEscortHome(world, e);
    return;
  }
  const [dx, dy] = headingVector(c.heading);
  e.x = c.x + dx * 4;
  e.y = c.y + dy * 4;
  e.heading = c.heading;
  e.course = c.heading;
}

/** Ordered to meet a convoy: steer for the meeting point, round the land if it is in the way. */
function steerForConvoy(world, e) {
  const c = world.convoys.find((x) => x.id === e.joinTarget);
  if (!c || c.state !== 'atSea') {
    e.joinTarget = null;
    return;
  }
  const v = currentSpeed(c);
  const [hx, hy] = headingVector(c.heading);
  const sol = solveIntercept(e.x, e.y, e.speed, c.x, c.y, hx * v, hy * v);
  e.course = sol ? sol.heading : bearing(e.x, e.y, c.x, c.y);
  // Land ahead on the way (a headland, an island): round it by sea. Looked at every 5
  // minutes, over the next 60 km. (2.12.4.) And at once when the land is right ahead, on its
  // heading or on the course it turns to: in the minutes between two looks the group ran
  // onto it. (Asked again a minute later at the earliest when there is no way.)
  const d = distance(e.x, e.y, c.x, c.y);
  const k = Math.min(1, 60 / Math.max(d, 1e-6));
  const look = world.rules.navigation.coastLookaheadKm;
  const [cx, cy] = headingVector(e.course);
  const [gx, gy] = headingVector(e.heading);
  const close = (world.terrain.isLand(e.x + cx * look, e.y + cy * look) || world.terrain.isLand(e.x + gx * look, e.y + gy * look))
    && !(e.steerTriedT && world.t - e.steerTriedT < 60);
  if ((world.t % 300 === 0 || close) && !clearAtSea(world, [e.x, e.y], [e.x + (c.x - e.x) * k, e.y + (c.y - e.y) * k])) {
    e.steerTriedT = world.t;
    const path = seaPath(world, [e.x, e.y], [c.x, c.y]);
    if (path && path.length > 1) {
      e.route = path.slice(0, -1);
      e.routeHead = 0;
      e.routeLocked = 0;
    } else {
      // (2.12.4.) No way by sea from where it is: still in a harbour, it goes out by the
      // charted channel first, as a line drawn from there does. (It crossed the land.)
      // Only as far down it as the first point from which there is a way to the convoy; with
      // none (the convoy is the one shut in, up a loch), no route: it does not go down the
      // whole channel for nothing.
      const port = harbourOf(world, e);
      const out = port ? channelOut(world, port, c.x, c.y, [e.x, e.y]) : [];
      const n = out.findIndex((q) => seaPath(world, q, [c.x, c.y]));
      if (n >= 0) {
        e.route = out.slice(0, n + 1);
        e.routeHead = e.route.length;
        e.routeLocked = 0;
      }
    }
  }
}

/**
 * A support group's member sails in station astern of its leader (formations.js). Returns
 * true when it is in station (nothing more to do this step).
 */
function followLeader(world, e, dt) {
  const leader = world.escorts.find((x) => x.id === e.followEscort);
  if (!leader || leader.state !== 'atSea') return false;
  const [hx, hy] = headingVector(leader.heading);
  const tx = leader.x - hx * 2 * e.followSlot;
  const ty = leader.y - hy * 2 * e.followSlot;
  if (distance(e.x, e.y, tx, ty) < Math.max(0.5, e.speed * dt * 1.5)) {
    e.x = tx;
    e.y = ty;
    e.heading = leader.heading;
    e.course = leader.heading;
    e.coastSaid = null; // (convoy.js, checkCoast)
    return true;
  }
  e.course = bearing(e.x, e.y, tx, ty);
  return false;
}

/** Its legs are flown out: into the port whose bubble it is in, or what it was told to do then. */
function afterLegs(world, e) {
  const bubble = world.rules.navigation.portBubbleKm;
  const port = acceptingPorts(world, e).find((p) => distance(e.x, e.y, p.x, p.y) <= bubble);
  if (port) sendEscortHome(world, e, port.id);
  else if (!e.route.length && !e.joinTarget && !e.homeward) shipEndAction(world, e);
  // What it does now (a stop or a hunt says so itself).
  const c = e.joinTarget ? world.convoys.find((x) => x.id === e.joinTarget) : null;
  const into = e.homeward && e.destination ? world.byId.port.get(e.destination) : null;
  const action = c ? 'escort' : into ? 'port' : e.state === 'atSea' && !e.route.length ? 'hold' : null;
  if (action) {
    emit(world, 'legsEnded', {
      escort: e.name, escortId: e.id, action, convoy: c ? c.name : '', port: into ? into.name : '', heading: Math.round(e.course),
    });
  }
}

/** Meeting: within sight of an ocean convoy, the group takes station. */
function meetConvoys(world, e) {
  const R = world.rules.escortGroups;
  for (const c of world.convoys) {
    if (c.state !== 'atSea' || c.type === 'coastal') continue;
    if (e.joinTarget && e.joinTarget !== c.id) continue;
    if (!e.joinTarget && e.leftConvoy === c.id) {
      // Ordered away from this convoy: it rejoins only when ordered to, or once well clear.
      if (distance(e.x, e.y, c.x, c.y) > 3 * R.joinKm) e.leftConvoy = null;
      continue;
    }
    if (distance(e.x, e.y, c.x, c.y) <= R.joinKm) {
      join(world, e, c);
      return;
    }
  }
}

export function updateEscort(world, e, dt) {
  e.px = e.x;
  e.py = e.y;
  const R = world.rules.escortGroups;
  // (A way out of port written by a game saved before 2.10.3 is read as it is now kept.)
  adoptWayOut(world, e);
  if (e.state === 'refit' || e.state === 'inPort') {
    stayInPort(world, e, dt);
    return;
  }
  if (castingOff(world, e)) return;
  e.endurance = Math.max(0, e.endurance - dt * (e.boost ? R.boostEndurance : 1));
  // Bunkers empty: the group drops whatever it was doing and crawls into the nearest port.
  if (e.endurance <= 0 && !e.dry) {
    becomeDry(world, e);
    return;
  }
  if (e.state === 'hunting') {
    stepHunt(world, e, dt);
    return;
  }
  if (turnsHomeForFuel(world, e)) return;
  if (e.state === 'escorting') {
    keepStation(world, e);
    return;
  }
  if (e.state !== 'atSea') return;

  if (e.joinTarget && !e.route.length && !e.plan.length) steerForConvoy(world, e);
  if (e.followEscort && !e.joinTarget && !e.route.length && !e.plan.length && followLeader(world, e, dt)) return;
  // A support group's leader eases off while its groups close up.
  const ordered = e.orderedKn;
  if (e.waitForGroup) e.orderedKn = e.speedKn * world.rules.formations.waitSpeed;
  stepShip(world, e, dt, (port) => enterPort(world, e, port));
  e.orderedKn = ordered;
  if (e.routeEnded) {
    e.routeEnded = false;
    shipEndAction(world, e);
  }
  if (e.planJustEnded) {
    // The end of its legs is the end of its route.
    e.planJustEnded = false;
    afterLegs(world, e);
  }
  if (e.state !== 'atSea' || e.homeward || e.dry) return; // ordered home: it goes home
  meetConvoys(world, e);
}

/** Endurance (s) the group needs to get home: the way into the nearest port, and a margin. */
function homeReserve(world, e) {
  const R = world.rules.escortGroups;
  const home = portChoices(world, e)[0];
  const kn = Math.min(e.speedKn, e.orderedKn || e.speedKn);
  const hours = home ? home.km / (kn * KNOT_KMH) : 0;
  return (hours + R.lowEnduranceDays * 24) * 3600;
}

/** Out of fuel: no more hunting nor escorting; into the nearest port at a crawl. */
function becomeDry(world, e) {
  const R = world.rules.escortGroups;
  const convoy = e.state === 'escorting' ? world.convoys.find((c) => c.id === e.escorting) : null;
  e.endurance = 0;
  e.dry = true;
  e.dryKn = R.dryKn;
  e.boost = false;
  e.lowWarned = true;
  if (e.state === 'hunting') endHunt(world, e, false, 'fuel');
  if (convoy) e.leftConvoy = convoy.id;
  const way = sendEscortHome(world, e, null, { quiet: true });
  const port = e.destination ? world.byId.port.get(e.destination) : null;
  emit(world, 'escortDry', {
    escort: e.name, escortId: e.id, port: port ? port.name : '', kn: R.dryKn, convoy: convoy ? convoy.name : null, convoyId: convoy ? convoy.id : null, x: e.x, y: e.y, noWay: !way,
  });
}

/** What a group does at the end of its route: stop, hold on, meet a convoy, hunt, go into port. */
function shipEndAction(world, e) {
  const a = e.endAction || { kind: 'stop' };
  if (a.kind === 'hold') return; // on along its course
  if (a.kind === 'escort') {
    const c = world.convoys.find((x) => x.id === a.id);
    if (c && c.state === 'atSea') {
      e.joinTarget = c.id;
      e.leftConvoy = null;
      return;
    }
  }
  if (a.kind === 'hunt' && canHunt(world, e)) {
    // A search on the spot; with its depth charges down to the reserve, it just stops there.
    startHunt(world, e, e.x, e.y);
    return;
  }
  if (a.kind === 'port') {
    sendEscortHome(world, e, a.id);
    return;
  }
  e.state = 'waiting';
  emit(world, 'convoyWaiting', { convoy: e.name, convoyId: e.id, unitKind: 'escort' });
}

/**
 * Whether the end order of a group can be chosen now: it has a route or legs to end, and is
 * neither with a convoy, going to meet one, nor ordered home. A line drawn into the circle of
 * a port is not an order home (2.12.3): going into that port is its end (shipEndNow), and
 * another can be chosen while a point of the line is still ahead.
 */
export function shipEndOpen(e) {
  if (e.kind !== 'escort') return false;
  if (!(e.route.length || e.plan.length) || e.joinTarget || e.state === 'escorting') return false;
  if (!e.homeward) return true;
  return ownLineIntoPort(e) && e.route.length > (e.routeLocked || 0);
}

/** Going into a port by a line of its own, drawn into the circle of that port (2.12.3). */
export function ownLineIntoPort(e) {
  return Boolean(e.kind === 'escort' && e.homeward && e.lineIntoPort && e.destination);
}

/**
 * How the route of a group ends, as its sheet says it (2.12.3): into the port its own line
 * goes into, whatever it was told before; else as it was told, and by a stop told nothing.
 * The line's own end lasts as long as the line: `endAction` keeps what the group was told.
 */
export function shipEndNow(e) {
  if (ownLineIntoPort(e)) return { kind: 'port', id: e.destination };
  return e.endAction || { kind: 'stop' };
}

/** End actions open to a group: stop, hold on, meet a convoy at sea, hunt there, go into a port. */
export function shipEndChoices(world, e) {
  const list = [{ kind: 'stop' }, { kind: 'hold' }, { kind: 'hunt' }];
  for (const c of world.convoys) if (c.state === 'atSea' && c.type !== 'coastal' && !c.straggler) list.push({ kind: 'escort', id: c.id });
  for (const p of acceptingPorts(world, e)) if (!p.foreign) list.push({ kind: 'port', id: p.id });
  return list;
}

/**
 * Whether the chart has a way from (x, y) to what an end order asks: into that port; or, for
 * a convoy to meet, a stop, a course to keep or a hunt, out to the open sea (a way to another
 * of its ports than the one its line went into, when it has another).
 */
function canDoFrom(world, e, choice, x, y) {
  if (choice.kind === 'port') return Boolean(homeRoute(world, { x, y }, world.byId.port.get(choice.id)));
  const ports = acceptingPorts(world, e).filter((p) => !p.foreign);
  const others = ports.filter((p) => p.id !== e.destination);
  return (others.length ? others : ports).some((p) => seaKmToPort(world, p, x, y) !== null);
}

/**
 * The route of a group on its own line into port, told to end otherwise (2.12.3): its way
 * out of port if it has one, then its line up to the waters of the harbour
 * (`navigation.harbourKm` from the port: nearer in, the coast is no longer watched and the
 * chart often has no way back out), and no farther than the last point from which the chart
 * has a way to what is asked. Null when the group is in those waters already, or when there
 * is no such point.
 */
function lineShortOfHarbour(world, e, choice) {
  const port = world.byId.port.get(e.destination);
  const locked = Math.min(e.routeLocked || 0, e.route.length);
  const head = Math.min(e.routeHead || 0, e.route.length - locked);
  const from = head ? e.route[head - 1] : [e.x, e.y];
  const kept = shortOfHarbour(world, from, e.route.slice(head, e.route.length - locked), port, world.rules.navigation.harbourKm, world.rules.convoy.harbourMarginKm);
  if (!kept) return null;
  for (let n = kept.length; n >= 0; n--) {
    const [x, y] = n ? kept[n - 1] : from;
    if (!canDoFrom(world, e, choice, x, y)) continue;
    // (Nothing of its line left, and no way out of port before it: it does it where it is.)
    if (!n && !head) return [[e.x, e.y]];
    return [...e.route.slice(0, head), ...kept.slice(0, n)];
  }
  return null;
}

export function setShipEndAction(world, e, action) {
  // (A convoy has its own: into a port by one of its channels, the Admiralty's route again.)
  if (e.kind === 'convoy') return setConvoyEndAction(world, e, action);
  const choice = shipEndChoices(world, e).find((c) => c.kind === action.kind && (c.id || null) === (action.id || null));
  if (!choice) return false;
  // (2.12.3.) A line drawn into the circle of a port ends in that port. Told that port again,
  // nothing changes. Told anything else, the group follows its line up to the waters of the
  // harbour, without going in, and does there what it is told. In those waters already, it
  // is too late. (Away on a hunt it has no line left: what it is told is kept for later, and
  // it goes on into that port after the hunt, as any group ordered home.)
  if (ownLineIntoPort(e) && e.route.length) {
    if (choice.kind === 'port' && choice.id === e.destination) return true;
    const route = lineShortOfHarbour(world, e, choice);
    if (!route) return false;
    e.route = route;
    e.routeLocked = 0;
    e.destination = null;
    e.homeward = false;
    e.lineIntoPort = false;
    e.routeVersion = (e.routeVersion || 0) + 1; // a new routing: it no longer goes into that port
  }
  e.endAction = { ...choice };
  return true;
}

// ---- U-boats ----------------------------------------------------------------------

/**
 * "Never yet", as a game time, for the hour of a boat's last attack or last report: a number
 * a save can keep (JSON has no infinity: it came back as 0, the first second of the game).
 */
export const LONG_AGO = -1e9;

// A boat sunk is replaced by another (uboats.replaceDays): when it went down, and which boat
// of the station this one is.
declareFields('uboat', (u) => {
  u.sunkAt = null;
  u.boat = 1;
});

export function createUboat(world, def) {
  const [x, y] = project(def.lon, def.lat);
  return completeEntity('uboat', {
    kind: 'uboat',
    id: def.id,
    hx: x,
    hy: y,
    radius: def.radiusKm,
    x,
    y,
    wx: x,
    wy: y,
    state: 'patrol', // patrol | closing | shadow | leaving | gone | sunk
    submergedUntil: 0,
    target: null,
    torpedoes: def.torpedoes ?? 3,
    torpedoesFull: def.torpedoes ?? 3,
    goneAt: null,
    lastAttack: LONG_AGO,
    lastReport: LONG_AGO,
    known: Boolean(def.known),
  }, world);
}

/** A radio message from a U-boat gives a direction-finding fix, with an error. */
function dfFix(world, u) {
  const U = world.rules.uboats;
  const x = u.x + world.rng.gauss() * U.dfErrorKm;
  const y = u.y + world.rng.gauss() * U.dfErrorKm;
  world.dfZones.push({ x, y, r: U.dfRadiusKm, t: world.t });
  const [lon, lat] = unproject(x, y);
  emit(world, 'dfFix', { lat, lon, x, y });
}

function attack(world, u, c) {
  const U = world.rules.uboats;
  const A = world.rules.asw;
  const rng = world.rng;
  const escorts = escortStrength(world, c);
  u.lastAttack = world.t;
  u.torpedoes--;
  const pHit = (U.pHit / (1 + escorts * U.escortFactor)) * (c.zigzag ? A.zigzagHit : 1);
  const n = rng.next() < pHit ? 1 + (rng.next() < U.secondShipP ? 1 : 0) : 0;
  emit(world, 'uboatAttack', { convoy: c.name, convoyId: c.id, sunk: n, escorts, x: c.x, y: c.y });
  if (n) sinkShips(world, c, n, 'uboat');
  if (escorts > 0) {
    // Seen (the flash, the torpedo tracks): the nearest group that can get at it goes for it
    // with depth charges. Out of reach of groups told to stay, it is only made to dive.
    if (spotAttacker(world, u, c)) {
      const group = world.escorts
        .filter((e) => e.state === 'escorting' && e.escorting === c.id && !e.engage && willCounter(world, e, u, c))
        .sort((a, b) => distance(a.x, a.y, u.x, u.y) - distance(b.x, b.y, u.x, u.y))[0];
      if (group) {
        engage(world, group, u, 'flash');
        return;
      }
      dive(world, u, A.diveHours);
    }
    // Unseen, it may still be driven off by the escort's sweep.
    if (rng.next() < U.pDriveOffPerEscort * escorts * A.unseenFactor) {
      u.state = 'leaving';
      dive(world, u, A.diveHours);
      emit(world, 'uboatDrivenOff', { convoy: c.name, convoyId: c.id });
      return;
    }
  }
  if (u.torpedoes <= 0) u.state = 'leaving';
}

export function updateUboat(world, u, dt) {
  const U = world.rules.uboats;
  const A = world.rules.asw;
  if (u.state === 'sunk') {
    if (world.scenario.uboatRotation && world.t % 60 === 0) replaceSunk(world, u);
    return;
  }
  if (u.state === 'gone') {
    if (world.scenario.uboatRotation && world.t % 60 === 0) returnFromBase(world, u);
    return;
  }
  // Under water a U-boat crawls: it cannot keep up with a convoy.
  const down = isSubmerged(world, u);
  const slowV = (A.submergedKn * KNOT_KMH) / 3600;
  const patrolV = down ? slowV : (U.patrolKn * KNOT_KMH) / 3600;
  const shadowV = down ? slowV : (U.shadowKn * KNOT_KMH) / 3600;
  if (u.state === 'leaving') {
    // Back to the bases in France, round the land; out of the game some way off.
    const [bx, by] = project(U.reentry.lon, U.reentry.lat);
    const went = steerUboat(world, u, bx, by, shadowV, dt);
    if (went !== 'moving' || distance(u.x, u.y, u.hx, u.hy) > 400) {
      u.state = 'gone';
      u.goneAt = world.t;
      u.way = null;
    }
    return;
  }
  if (u.state === 'patrol') {
    // To its station, then from point to point around it (open sea only, round the land).
    const went = steerUboat(world, u, u.wx, u.wy, patrolV, dt);
    if (went !== 'moving' && world.t >= (u.wanderAt || 0)) pickWander(world, u, went === 'blocked');
    if (world.t % 60 !== 0) return;
    const night = isNight(world, u.x, u.y);
    const sight = down ? (night ? 0 : A.periscopeSightKm) : night ? U.sightKmNight : U.sightKmDay;
    for (const c of world.convoys) {
      if (c.state !== 'atSea' || c.type === 'coastal') continue;
      if (distance(u.x, u.y, c.x, c.y) > sight) continue;
      u.state = 'shadow';
      u.target = c.id;
      u.task = null;
      u.lastReport = world.t;
      emit(world, 'convoySighted', { convoy: c.name, convoyId: c.id });
      dfFix(world, u);
      // The U-boat command learns where convoys pass, and sends the nearest boats toward the
      // reported convoy, a few at most (the others keep their patrol line for the next one).
      noteConvoy(world, c, c.x, c.y, 1);
      callBoats(world, c, U.callKm);
      return;
    }
    return;
  }
  // Shadowing: keep astern of the convoy, report it, attack at night.
  const c = world.convoys.find((x) => x.id === u.target);
  if (!c || c.state !== 'atSea') {
    u.state = 'patrol';
    u.target = null;
    return;
  }
  // Into waters closed to them (the North Channel, the Irish Sea...): they let it go.
  if (world.t % 60 === 0 && inClosedWaters(world, c.x, c.y)) {
    breakOff(u);
    return;
  }
  if (u.state === 'closing') {
    // Called by the U-boat command: run toward the last reported position, round the land.
    if (steerUboat(world, u, c.x, c.y, shadowV, dt) === 'blocked') {
      breakOff(u);
      return;
    }
    if (world.t % 60 === 0) {
      const d = distance(u.x, u.y, c.x, c.y);
      if (!down && d <= (isNight(world, u.x, u.y) ? U.sightKmNight : U.sightKmDay)) u.state = 'shadow';
      else if (d > (u.closeLimitKm ?? U.callKm * 1.5)) breakOff(u);
    }
    return;
  }
  const [hx, hy] = headingVector(c.heading);
  const tx = c.x - hx * U.shadowDistanceKm;
  const ty = c.y - hy * U.shadowDistanceKm;
  // Astern of it; a point astern on the land (the convoy rounding a headland): straight at it.
  if (steerUboat(world, u, tx, ty, shadowV, dt) === 'blocked') moveTo(u, c.x, c.y, shadowV, dt);
  if (world.t % 60 !== 0) return;
  const d = distance(u.x, u.y, c.x, c.y);
  if (d > U.lostKm) {
    u.state = 'patrol';
    u.target = null;
    return;
  }
  if (down) return; // no report and no attack from under water
  if (world.t - u.lastReport >= U.reportEveryH * 3600) {
    u.lastReport = world.t;
    dfFix(world, u);
  }
  if (d >= U.shadowDistanceKm + 8 || world.t - u.lastAttack < U.attackGapH * 3600) return;
  // In place and ready: each boat picks its own moment, any time of the night. By day it
  // hardly ever attacks a convoy; a straggler or a ship alone tempts it more.
  const alone = c.straggler || c.ships <= U.aloneShips;
  const perHour = isNight(world, c.x, c.y) ? U.attackPerHourNight : alone ? U.attackPerHourDayAlone : U.attackPerHourDay;
  if (world.rng.next() < perHour / 60) attack(world, u, c);
}

/** The next point of a patrol: somewhere open around the station (or, if none, wait an hour). */
function pickWander(world, u, blocked) {
  for (let k = 0; k < 6; k++) {
    const a = world.rng.next() * Math.PI * 2;
    const r = Math.sqrt(world.rng.next()) * u.radius;
    const x = u.hx + Math.cos(a) * r;
    const y = u.hy + Math.sin(a) * r;
    if (openForUboat(world, x, y)) {
      u.wx = x;
      u.wy = y;
      u.wanderAt = blocked ? world.t + 1800 : 0; // a way that failed is not tried again at once
      return;
    }
  }
  u.wx = u.x;
  u.wy = u.y;
  u.wanderAt = world.t + 3600;
}

/** The boat lets its convoy go and goes back to its patrol. */
function breakOff(u) {
  u.state = 'patrol';
  u.target = null;
  u.closeLimitKm = null;
  u.way = null;
}

/**
 * A long scenario: a U-boat that went home for torpedoes and a refit sails again from
 * the Biscay bases and makes for its patrol area.
 */
function returnFromBase(world, u) {
  const U = world.rules.uboats;
  if (u.goneAt === null || world.t - u.goneAt < U.refitDays * 86400) return;
  sailFromBase(world, u);
}

/**
 * A long scenario: the U-boat command fills the gap left by a boat that was sunk. Another
 * one sails from the Biscay bases, replaceDays later, for the same patrol area. The player
 * is told nothing: a new boat is one more unknown on the table.
 */
function replaceSunk(world, u) {
  const U = world.rules.uboats;
  if (!U.replaceDays) return;
  // A game saved before the hour of the sinking was kept: counted from now.
  if (u.sunkAt === null || u.sunkAt === undefined) u.sunkAt = world.t;
  if (world.t - u.sunkAt < U.replaceDays * 86400) return;
  u.sunkAt = null;
  u.known = false;
  u.boat = (u.boat || 1) + 1; // the second, third... boat to hold this patrol area
  u.lastAttack = LONG_AGO;
  u.lastReport = LONG_AGO;
  sailFromBase(world, u);
}

/** The boat (back from its refit, or a new one) leaves the Biscay bases for its patrol area. */
function sailFromBase(world, u) {
  const U = world.rules.uboats;
  const [x, y] = project(U.reentry.lon, U.reentry.lat);
  u.x = x;
  u.y = y;
  const station = uboatSpot(world, u.hx, u.hy) || [x, y];
  [u.hx, u.hy] = station;
  u.wx = u.hx;
  u.wy = u.hy;
  u.way = null;
  u.wanderAt = 0;
  u.state = 'patrol';
  u.target = null;
  u.torpedoes = u.torpedoesFull;
  u.goneAt = null;
  u.submergedUntil = 0;
  u.deepUntil = 0;
  u.damaged = false; // repaired during its refit
}

/**
 * Once a minute: an ocean convoy with no escort that comes within reach of the escort
 * bases calls the player (once per convoy). `free` says how many groups wait in port.
 */
export function checkEscortRange(world) {
  if (!world.escorts.length) return;
  const reach = world.rules.escortGroups.alertKm;
  const bases = [...new Set(world.escorts.map((e) => e.portId))].map((id) => world.byId.port.get(id)).filter(Boolean);
  for (const c of world.convoys) {
    if (c.rangeAlerted || c.state !== 'atSea' || c.type === 'coastal' || c.straggler) continue;
    if (world.escorts.some((e) => e.escorting === c.id || e.joinTarget === c.id)) continue;
    let near = Infinity;
    for (const p of bases) near = Math.min(near, distance(c.x, c.y, p.x, p.y));
    if (near > reach) continue;
    c.rangeAlerted = true;
    const free = world.escorts.filter((e) => e.state === 'inPort').length;
    emit(world, 'convoyInEscortRange', { convoy: c.name, convoyId: c.id, free, km: Math.round(near), x: c.x, y: c.y });
  }
}

/** Old direction-finding fixes fade away; new orders acknowledged by radio give fresh ones. */
export function ageDfZones(world) {
  const life = world.rules.uboats.dfLifetimeH * 3600;
  world.dfZones = world.dfZones.filter((z) => world.t - z.t < life);
  while (world.dfPending.length) {
    const u = world.uboats.find((x) => x.id === world.dfPending.shift());
    if (u && u.state !== 'sunk' && u.state !== 'gone') dfFix(world, u);
  }
}

/** Fixes known at the start of the scenario, from the days before. */
export function initialIntelligence(world) {
  const U = world.rules.uboats;
  for (const u of world.uboats) {
    if (!u.known) continue;
    const x = u.x + world.rng.gauss() * U.dfErrorKm;
    const y = u.y + world.rng.gauss() * U.dfErrorKm;
    world.dfZones.push({ x, y, r: U.dfRadiusKm, t: world.t - 6 * 3600 });
  }
}
