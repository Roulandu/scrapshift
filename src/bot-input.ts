import { tuning } from "./drive";
import {
  p,
  clamp,
  delta,
  distance,
  unit,
  offset,
  floor,
  clear,
  type Point,
} from "./arena";
import { idle, Mech, socket, type Input } from "./mech";
import type { Match } from "./match";

export function chooseInput(game: Match, m: Mech): Input {
  if (m.dead) return { ...idle(), boost: true };
  if (m.nextThink <= game.clock) game.think(m);
  const d = delta(m.pos, m.waypoint),
    dir = unit(p(d.x, 0, d.z)),
    dist = distance(m.pos, m.goal);
  const b = game.bots[m.target],
    visible = b && !b.dead && clear(m.eye, b.eye);
  const range = visible ? distance(b.pos, m.pos) : 1000;
  const i: Input = {
    x: dist > 1 ? dir.x : 0,
    z: dist > 1 ? dir.z : 0,
    yaw: m.yaw,
  };
  strafe(game, m, visible, range, dist, b, i);
  choosePickup(game, m, i);
  navigateObstacles(game, m, dir, i, dist);
  if (visible) {
    const turn = trackEnemy(game, m, range, b, i);
    if (game.clock > m.react && Math.cos(turn) > 0.98) {
      attack(game, i, range, m);
    }
  } else if (dist > 1) {
    const turn = Math.atan2(dir.x, dir.z) - m.yaw;
    i.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.09, 0.09);
  }
  defense(game, m, i);
  return i;
}

function strafe(
  game: Match,
  m: Mech,
  visible: boolean,
  range: number,
  dist: number,
  b: Mech,
  i: Input,
) {
  if (
    game.carrier !== m &&
    visible &&
    range < 15 &&
    dist < 5 &&
    game.carrier !== b
  ) {
    const side = game.relay && m.team ? -1 : 1;
    const role = game.relay ? m.id % 3 : m.id;
    i.x += side * Math.sin(game.clock * 2 + role) * 0.7;
    i.z += side * Math.cos(game.clock * 2 + role) * 0.5;
  }
}

function choosePickup(game: Match, m: Mech, i: Input) {
  const near = game.nearby(m);
  i.coreOnly = game.canTake(m);
  i.use =
    i.coreOnly ||
    !!(
      near &&
      (m.kit[socket(near.gear)] === "empty" ||
        ((game.relay ? m.id % 3 === 2 : m.id === 4) &&
          (near.owner >= 0 || !game.relay || game.clock > 12) &&
          near.gear === "rail" &&
          m.kit.right !== "rail"))
    );
}

function navigateObstacles(
  game: Match,
  m: Mech,
  dir: Point,
  i: Input,
  dist: number,
) {
  const blocked =
    floor(m.pos.x + dir.x * 1.6, m.pos.z + dir.z * 1.6, 0.88) > m.pos.y + 0.05;
  i.jump = blocked && dist > 1;
  i.boost = i.jump;
  i.skill = !!(i.jump && m.kit.back === "jet" && m.vy < 1);
  i.dash =
    !game.priming &&
    dist > 9 &&
    m.energy > 78 &&
    distance(m.pos, m.waypoint) > 8;
}

function aimPriority(game: Match, m: Mech, b: Mech, range: number) {
  const focus =
    (game.relay ? m.id % 3 === 2 : m.id === 2) && b.kit.right !== "empty"
      ? 1
      : 0;
  const pack =
    game.relay &&
    game.carrier === b &&
    b.kit.back !== "empty" &&
    (m.pos.x - b.pos.x) * Math.sin(b.yaw) +
      (m.pos.z - b.pos.z) * Math.cos(b.yaw) <
      -0.58 * range;

  return { pack, focus };
}

function trackEnemy(game: Match, m: Mech, range: number, b: Mech, i: Input) {
  const miss =
      ((m.kit.right === "rail" ? 0.44 : 0.68) + range * 0.023) *
      [1.58, 1, 0.83, 0.68][game.difficulty],
    noise = () => miss * (game.random() * 2 - 1);
  const { pack, focus } = aimPriority(game, m, b, range);
  // Track the old position during reacquisition. Real shots still intersect moving bodies.
  i.aim = offset(
    b.evadeAim && b.evadeEnd > game.clock ? b.evadeAim : b.pos,
    b.yaw,
    (pack ? 0 : focus) + noise(),
    b.size * (pack ? 2.48 : 2.15) + noise(),
    pack ? -0.73 : m.id === 3 && !game.relay ? -0.7 : 0,
  );
  const turn = Math.atan2(i.aim.x - m.pos.x, i.aim.z - m.pos.z) - m.yaw;
  i.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.094, 0.094);

  return turn;
}

function attack(game: Match, i: Input, range: number, m: Mech) {
  i.right =
    range < (m.kit.right === "shot" ? 23 : 65) &&
    Math.sin(game.clock * 3 + (game.relay ? m.id % 3 : m.id)) > -0.67;
  i.left =
    m.kit.left === "shield"
      ? m.energy > 22 && range < 21 && Math.cos(game.clock * 2) > -0.2
      : range < 4.7;
  if (m.size > 1) {
    i.left = range < 57;
    i.skill = m.kit.back === "pod" && range > 5;
  }
  i.ram = range < 3.7;
  i.skill = i.skill || (m.kit.back === "pod" && range < 30);
}

function defense(game: Match, m: Mech, i: Input) {
  if (
    m.forwardSpawn &&
    game.carrier !== m &&
    m.kit.left === "shield" &&
    m.energy > 14 &&
    m.lastHit > game.clock - 0.62
  )
    i.left = true;
  if (m.evadeUntil > game.clock) {
    i.dash = false;
    if (
      m.evadeUntil - game.clock <
      tuning.evadeWindow - tuning.evadeReaction[game.difficulty]
    ) {
      const v = game.slipDirection(m);
      i.x = v.x;
      i.z = v.z;
      i.dash = true;
    }
  }
  if (m.size > 1) {
    i.use = false;
    i.dash = false;
    i.jump = false;
  }
}
