import {
  field,
  pads,
  sectors,
  p,
  distance,
  offset,
  base,
  clear,
  navigate,
  type Point,
} from "./arena";
import { Mech, socket, type Drop } from "./mech";
import type { Match } from "./match";

export function planRoute(game: Match, m: Mech) {
  const carry = game.carrier,
    home = base(m.team),
    enemies = game.bots.filter((b) => b.team !== m.team && !b.dead);
  const target = chooseTarget(game, enemies, m, carry);
  const side = m.team ? -1 : 1;
  const urgent = game.score[1 - m.team] > game.score[m.team] || game.ot;
  let dest = initialDestination(
    game,
    m,
    enemies,
    target,
    side,
    carry,
    home,
    urgent,
  );
  dest = pursueLastSeen(game, carry, urgent, target, m, dest);
  dest = blockReturn(game, carry, m, dest, side);
  dest = escortRelay(game, carry, m, dest, side);
  dest = approachCore(game, m, side, dest);
  dest = salvageRoute(game, m, carry, urgent, dest);
  dest = avoidHazards(game, m, dest);

  m.goal = { ...dest };
  m.waypoint = navigate(m.pos, dest);
  m.nextThink = game.clock + 0.15 + game.random() * 0.09;
}

function initialDestination(
  game: Match,
  m: Mech,
  enemies: Mech[],
  target: number,
  side: 1 | -1,
  carry: Mech | null,
  home: Point,
  urgent: boolean,
) {
  let dest = game.core;
  if (game.mode !== 0) {
    return modeDestination(game, enemies, target, m, side);
  }
  if (carry === m) dest = game.needsRelay ? game.closestRelay(m.pos) : home;
  else if (carry) {
    dest =
      carry.team === m.team
        ? offset(carry.pos, 0, m.id % 2 ? 3 : -3, 0, side * 3)
        : carry.pos;
  } else if (game.relay && !game.loose) {
    dest = relayOpening(game, m, dest, side);
  } else if (!urgent && !game.loose) {
    dest = flank(game, m, dest);
  }
  return dest;
}

function chooseTarget(
  game: Match,
  enemies: Mech[],
  m: Mech,
  carry: Mech | null,
) {
  let best = Infinity,
    target = -1;
  for (const b of enemies) {
    const d = distance(m.pos, b.pos),
      angle = Math.atan2(b.pos.x - m.pos.x, b.pos.z - m.pos.z);
    if (
      (game.relay && b.immune > 0 && b !== carry) ||
      d > (game.priming ? 17 : 62) ||
      (d > 10 && Math.cos(angle - m.yaw) < -0.38) ||
      !clear(m.eye, b.eye)
    )
      continue;
    const cost =
      d + (b === carry ? -30 : 0) + b.hp * 0.035 - (m.target === b.id ? 7 : 0);
    if (cost < best) {
      best = cost;
      target = b.id;
      m.lastSeen = { ...b.eye };
      m.memory = game.clock + 1.1;
    }
  }
  if (m.target !== target)
    m.react =
      game.clock +
      [0.62, 0.29, 0.2, 0.135][game.difficulty] +
      game.random() * 0.23;
  m.target = target;

  return target;
}

function modeDestination(
  game: Match,
  enemies: Mech[],
  target: number,
  m: Mech,
  side: 1 | -1,
) {
  let dest: Point;
  const enemy = enemies.find((b) => b.id === target);
  const lane = (m.id % 3) - 1;
  dest =
    enemy?.pos ||
    (m.memory > game.clock ? m.lastSeen : p(lane * 5, 0, side * 4));
  if (game.mode === 2)
    dest = offset(game.zone, 0, lane * 1.85, 0, -side * 1.37);
  if (game.mode === 3) {
    const rank = (t: (typeof game.tags)[number]) =>
      distance(t.pos, m.pos) + (t.team === m.team ? 6 : 0);
    const chip = [...game.tags].sort((l, r) => rank(l) - rank(r))[0];
    if (chip) dest = chip.pos;
  }
  if (game.mode === 4) {
    if (m === game.boss) dest = p(0, 0, Math.sin(game.clock * 0.35) * 3);
    else if (!m.team) dest = offset(game.boss.pos, 0, lane * 3, 0, -5);
    else dest = enemy?.pos || offset(game.boss.pos, 0, lane * 4, 0, -5);
  }
  if (
    enemy &&
    game.mode === 1 &&
    distance(m.pos, enemy.pos) < (m.id === 3 ? 22 : 9)
  )
    dest = m.pos;
  return dest;
}

function relayOpening(game: Match, m: Mech, dest: Point, side: 1 | -1) {
  const role = m.id % 3;
  if (game.priming && role === 1) dest = p(-side * 5, 0, -side * 3);
  if (game.priming && role === 2) dest = p(side * 4, 0, -side * 1);
  return dest;
}

function flank(game: Match, m: Mech, dest: Point) {
  if (m.id === 3 && game.clock % 25 < 13)
    dest = field ? sectors[2] : p(-20, 4.6, 12);
  if (m.id === 2 && m.pos.z < -10) dest = p(7, 0, -8);
  if (m.id === 5 && m.pos.z > 11) dest = p(-6, 0, 8);
  return dest;
}

function pursueLastSeen(
  game: Match,
  carry: Mech | null,
  urgent: boolean,
  target: number,
  m: Mech,
  dest: Point,
) {
  if (
    !game.mode &&
    !carry &&
    !game.loose &&
    !urgent &&
    target < 0 &&
    m.memory > game.clock &&
    (game.relay ? m.id % 3 === 2 : m.id === 2)
  )
    dest = m.lastSeen;
  return dest;
}

function blockReturn(
  game: Match,
  carry: Mech | null,
  m: Mech,
  dest: Point,
  side: 1 | -1,
) {
  if (
    game.relay &&
    carry &&
    carry.team !== m.team &&
    !game.needsRelay &&
    m.id % 3 === 2
  ) {
    const gate = base(carry.team);
    dest =
      distance(carry.pos, gate) < 11
        ? carry.pos
        : p(carry.pos.x * 0.34, 0, side * 23);
  }
  return dest;
}

function escortRelay(
  game: Match,
  carry: Mech | null,
  m: Mech,
  dest: Point,
  side: 1 | -1,
) {
  if (carry && game.needsRelay && carry !== m) {
    const relay = game.closestRelay(carry.pos);
    if (m.team !== carry.team && m.id % 3 !== 1) dest = relay;
    if (m.team !== carry.team && m.id % 3 === 2 && game.attune > 0.58)
      dest = p(relay.x * 0.7, 0, side * 15);
    if (m.team === carry.team && m.id % 3 === 2) dest = relay;
  }
  return dest;
}

function approachCore(game: Match, m: Mech, side: 1 | -1, dest: Point) {
  if (game.priming && Math.abs(m.pos.z) > 18 && m.pos.z * side < 0) {
    // Take one of two protected entry lanes before committing to the central pit.
    dest =
      m.id % 3 === 1
        ? p(14 * side, 0, -16 * side)
        : p(-15 * side, 0, -16 * side);
  }
  return dest;
}

function preferDrop(game: Match, d: Drop | undefined, m: Mech, dest: Point) {
  if (
    d &&
    (m.kit[socket(d.gear)] === "empty" ||
      ((game.relay ? m.id % 3 === 2 : m.id === 4) &&
        m.kit.right !== "rail" &&
        (d.owner >= 0 || !game.relay || game.clock > 12) &&
        d.gear === "rail"))
  )
    dest = d.pos;
  return dest;
}

function salvageRoute(
  game: Match,
  m: Mech,
  carry: Mech | null,
  urgent: boolean,
  dest: Point,
) {
  if (m !== carry && (!urgent || (game.relay && !carry)) && !m.cd.use) {
    const d = game.nearby(
      m,
      (game.relay ? m.id % 3 === 2 : m.id === 4) ? 11 : 4.5,
    );
    dest = preferDrop(game, d, m, dest);
  }
  return dest;
}

function avoidHazards(game: Match, m: Mech, dest: Point) {
  if (
    m.size === 1 &&
    game.mode === 4 &&
    !m.team &&
    game.bombs.some((b) => distance(b.pos, m.pos) < 4.8)
  )
    dest = offset(m.pos, m.yaw, m.id % 2 ? 6 : -6, 0, -3);
  if (
    field === 2 &&
    game.heat > 6 &&
    pads.some((q) => distance(q, m.pos) < 3.6)
  )
    dest = p(0, 0, 0);
  return dest;
}
