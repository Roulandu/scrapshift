import { handling, tuning } from "./drive";
import {
  field,
  pads,
  platform,
  p,
  clamp,
  along,
  delta,
  distance,
  unit,
  offset,
  floor,
  wall,
  length,
  clear,
  type Point,
} from "./arena";
import { Mech, type Input } from "./mech";
import type { Match } from "./match";

export function dodgeDirection(game: Match, m: Mech) {
  let best = -Infinity,
    dir = p(Math.cos(m.yaw), 0, -Math.sin(m.yaw));
  for (const a of [1, -1, 1.5, -1.5, 2]) {
    const v = offset(p(), m.yaw + (a * Math.PI) / 2, 0, 0, 1);
    const q = along(m.eye, v, 5.5);
    const d = wall(
      p(m.pos.x, m.pos.y + 0.12, m.pos.z),
      p(v.x * 5.5, 0, v.z * 5.5),
      0.9,
    );
    let score = Math.min(d, 1) * 7 - (Math.abs(a) - 1) * 2;
    if (Math.abs(q.x) > 31 || Math.abs(q.z) > 43) score -= 7;
    if (game.carrier && game.carrier.team !== m.team) {
      score -= distance(q, game.carrier.pos) * 0.34;
      if (clear(q, game.carrier.eye)) score += 1.65;
    }
    if (d >= 1)
      for (const [id, t] of m.assists)
        if (game.clock - t <= 1 && !clear(q, game.bots[id].eye)) score += 4;
    if (score > best) {
      best = score;
      dir = v;
    }
  }
  return dir;
}

export function updateShield(m: Mech, dt: number, i: Input) {
  m.guardLock = Math.max(0, m.guardLock - dt);
  m.shield =
    !m.guardLock &&
    !!(
      ((i.left && m.kit.left === "shield") ||
        (i.right &&
          m.kit.right === "shield" &&
          !["empty", "shield"].includes(m.kit.left)) ||
        (i.left && m.kit.left === "empty" && m.kit.right === "shield")) &&
      m.energy > 1
    );
}

export function triggerPad(game: Match, on: boolean, m: Mech, i: Input) {
  if (
    on &&
    m.pos.y < 0.18 &&
    game.clock >= m.padReady &&
    pads.some((a) => distance(a, m.pos) < 2.55)
  ) {
    if (field === 1 && m.size === 1) {
      m.vy = 20;
      m.padReady = game.clock + 2;
      game.emit("dash", m);
      i = { ...i, jump: false };
    }
    if (field === 3) {
      m.energy = 100;
      m.padReady = game.clock + 4;
      m.cd.dash = 0;
      game.emit("swap", m, "推进能源已充满");
    }
  }
  return i;
}

export function jump(m: Mech, i: Input, on: boolean, dt: number, jet: boolean) {
  if (m.drive.jump(i, on, dt))
    m.vy = m.kit.legs === "spring" ? 14.6 : m.kit.legs === "tank" ? 10 : 7;
  m.boost = !!(i.boost && jet && !on && m.energy > 1 && m.pos.y < 10);
  if (m.boost) m.vy = Math.min(10, m.vy + 39 * dt);
}

export function jetLaunch(game: Match, i: Input, m: Mech, jet: boolean) {
  if (i.skill && !m.cd.skill && jet && m.energy >= 24 && m.pos.y < 9) {
    m.vy = 17;
    m.energy -= 24;
    m.cd.skill = 2;
    game.emit("dash", m);
  }
}

export function emergencyDash(game: Match, m: Mech, i: Input) {
  if (game.carrier === m) {
    m.evadeUntil = m.evadeEnd = 0;
  }
  if (i.dash && m.evadeUntil > game.clock) {
    m.evadeUntil = 0;
    m.evadeAim = { ...m.pos };
    m.evadeEnd = game.clock + tuning.evadeReacquire;
    const d = i.x || i.z ? unit(p(i.x, 0, i.z)) : game.slipDirection(m);
    m.dx = d.x;
    m.dz = d.z;
    m.dash = 0.21;
    m.cd.dash = 0.82;
    game.emit("evade", m, undefined, { dir: d });
  }
}

export function normalDash(game: Match, i: Input, m: Mech, jet: boolean) {
  const dashCost = (i.classic ? 15 : handling(m).cost) + m.mass;
  if (i.dash && jet && !m.cd.dash && m.energy >= dashCost) {
    m.dash = 0.21;
    m.cd.dash = 0.82;
    m.energy -= dashCost;
    const d = unit(p(i.x, 0, i.z));
    m.dx = i.x || i.z ? d.x : Math.sin(i.yaw);
    m.dz = i.x || i.z ? d.z : Math.cos(i.yaw);
    game.emit("dash", m);
  }
  if (!jet && m.evadeEnd <= game.clock) m.dash = 0;
}

export function verticalMotion(m: Mech, dt: number, ground: number) {
  m.energy = clamp(
    m.energy + dt * (m.boost ? -34 : m.shield ? -15 : m.dash ? 0 : 19),
    0,
    100,
  );
  const roof = platform(m.pos.x, m.pos.z, 0.86);
  m.vy -= 24 * dt;
  m.pos.y = Math.max(ground, m.pos.y + m.vy * dt);
  if (roof && ground < roof.y && m.pos.y > roof.y - roof.h - 3.5) {
    m.pos.y = Math.max(ground, roof.y - roof.h - 3.5);
    m.vy = 0;
  }
  if (m.pos.y <= ground) m.vy = 0;
}

export function drivePilot(
  game: Match,
  m: Mech,
  i: Input,
  dt: number,
  on: boolean,
) {
  const v =
    ((9.7 - m.mass * 0.15) / m.size) *
    (m.kit.legs === "empty" ? 0.59 : 1) *
    (game.carrier === m ? 0.62 : 1) *
    (m.shield ? 0.8 : 1);
  const { vx, vz } = m.drive.move(m, i, dt, v);
  m.dash = Math.max(0, m.dash - dt);
  const x = clamp(m.pos.x + vx * dt, -31, 31),
    z = clamp(m.pos.z + vz * dt, -43, 43);
  const ox = m.pos.x,
    oz = m.pos.z;
  const canMove = (u: number, v: number) => {
    const deck = platform(u, v, 0.86);
    if (deck && m.pos.y < deck.y - 0.01 && m.pos.y + 3.49 > deck.y - deck.h)
      return false;
    return floor(u, v, 0.88) <= m.pos.y + 0.01;
  };
  if (canMove(x, oz)) m.pos.x = x;
  else m.drive.x = 0;
  if (canMove(m.pos.x, z)) m.pos.z = z;
  else m.drive.z = 0;
  m.speed = Math.hypot(m.pos.x - ox, m.pos.z - oz) / dt;
  const cycle = m.stride;
  m.stride += m.speed * dt * 1.35;
  if (
    on &&
    !m.dash &&
    Math.floor(cycle / Math.PI + 0.5) !== Math.floor(m.stride / Math.PI + 0.5)
  )
    game.emit("step", m);
}

export function vent(game: Match, i: Input, m: Mech) {
  if (i.vent && !m.cd.vent) {
    m.cd.vent = 2;
    for (const k of ["right", "left"] as const) {
      m.heat[k] = 0;
      m.charge[k] = 0;
      m.cd[k] = 0.63;
    }
    game.emit("vent", m);
  }
}

export function coolWeapon(m: Mech, k: "left" | "right", dt: number, i: Input) {
  m.heat[k] = Math.max(0, m.heat[k] - dt * (m.cd[k] > 0.4 || !i[k] ? 53 : 12));
  m.spool[k] = clamp(
    m.spool[k] +
      dt * (i[k] && m.kit[k] === "gat" && m.cd[k] < 0.4 ? 2.7 : -2.1),
    0,
    1,
  );
}

export function chargeWeapon(
  game: Match,
  m: Mech,
  k: "left" | "right",
  i: Input,
  dt: number,
  aim: Point,
) {
  if (m.kit[k] === "rail" || m.kit[k] === "blade") {
    if (i[k] && !m.cd[k] && !m.charge[k]) {
      const blade = m.kit[k] === "blade";
      m.charge[k] = blade ? 0.105 : 0.32;
      game.emit(blade ? "windup" : "charge", m, undefined, { hand: k });
    }
    if (m.charge[k] > 0 && (m.charge[k] = Math.max(0, m.charge[k] - dt)) === 0)
      game.shoot(m, k, aim);
  } else if (i[k]) game.shoot(m, k, aim);
}

export function firePod(
  game: Match,
  m: Mech,
  i: Input,
  aim: Point,
  dt: number,
) {
  if (m.kit.back !== "pod") m.salvo = 0;
  if (i.skill && m.kit.back === "pod" && !m.cd.skill) {
    game.shoot(m, "skill", aim);
    m.salvo = 0.19;
  } else if (m.salvo > 0 && (m.salvo = Math.max(0, m.salvo - dt)) === 0) {
    const cd = m.cd.skill;
    m.cd.skill = 0;
    game.shoot(m, "skill", aim);
    m.cd.skill = cd;
  }
}

function knockback(game: Match, b: Mech, m: Mech) {
  game.hurt(b, m, "body", 54);
  b.vy = 8;
  const knock = unit(delta(m.pos, b.pos));
  for (let j = 0; j < 8; j++) {
    const q = along(b.pos, p(knock.x, 0, knock.z), 0.38);
    if (
      Math.abs(q.x) > 31 ||
      Math.abs(q.z) > 43 ||
      floor(q.x, q.z, 0.88) > b.pos.y ||
      platform(q.x, q.z, 0.86)
    )
      break;
    b.pos = q;
  }
}

export function ram(game: Match, i: Input, m: Mech, dt: number) {
  if (i.ram && !m.cd.ram) {
    if (m.forwardSpawn) m.immune = 0;
    m.cd.ram = 1.6;
    m.ramWindup = 0.09;
    game.emit("windup", m);
  }
  if (m.ramWindup > 0 && (m.ramWindup = Math.max(0, m.ramWindup - dt)) === 0) {
    game.emit("ram", m);
    for (const b of game.bots)
      if (
        b.team !== m.team &&
        !b.dead &&
        length(delta(b.eye, m.eye)) < 4.8 &&
        clear(b.eye, m.eye) &&
        Math.cos(Math.atan2(b.pos.x - m.pos.x, b.pos.z - m.pos.z) - m.yaw) >
          0.15
      ) {
        knockback(game, b, m);
      }
  }
}
