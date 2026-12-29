import {
  arena,
  bridges,
  p,
  along,
  delta,
  unit,
  offset,
  wall,
  boxRay,
  length,
  clear,
  type Point,
} from "./arena";
import {
  step,
  names,
  labels,
  Mech,
  type Gear,
  type Slot,
  type Effect,
} from "./mech";
import type { Match } from "./match";

export function barrelPosition(
  m: Mech,
  hand: "right" | "left" | "skill",
  aim: Point,
) {
  const joint = offset(
    m.pos,
    m.yaw,
    (hand === "right" ? 1.16 : hand === "left" ? -1.16 : 0) * m.size,
    (hand === "skill" ? 3.21 : 1.94) * m.size,
    0.09,
  );
  const arm = delta(m.eye, joint),
    blocked = wall(m.eye, arm);
  const origin =
    blocked < 1 ? along(m.eye, arm, Math.max(0, blocked - 0.015)) : joint;
  const dir = blocked < 1 ? unit(arm) : unit(delta(origin, aim));

  return {
    origin,
    dir,
    blocked:
      blocked < 1 ||
      wall(origin, dir) < Math.min(2.9, length(delta(origin, aim)) - 0.04),
  };
}

export const guns = {
  gat: [12, 0.09, 0.014, 100, 6, 1],
  shot: [12, 0.77, 0.084, 26, 27, 10],
  rail: [84, 1.25, 0.0015, 120, 38, 1],
  pulse: [17, 0.28, 0.009, 58, 8, 1],
  blade: [86, 0.66, 0.01, 5, 10, 1],
  pod: [43, 5, 0, 65, 0, 1],
};
const hitboxes: [
  Slot | "body",
  number,
  number,
  number,
  number,
  number,
  number,
][] = [
  ["right", 1.225, 2.51, 0.27, 1.07, 1.815, 1.6],
  ["left", -1.225, 2.51, 0.27, 1.07, 1.815, 1.6],
  ["back", 0, 2.48, -0.73, 1.53, 1.55, 0.56],
  ["legs", 0, 0.76, 0, 1.99, 1.52, 1.14],
  ["body", 0, 2.325, 0, 1.55, 1.69, 1.2],
  ["body", 0, 3.37, 0.05, 0.84, 0.62, 0.79],
];

export function tracePilots(
  game: Match,
  max: number,
  o: Point,
  v: Point,
  team: number,
) {
  let t = Math.min(max, wall(o, v)),
    target: Mech | undefined,
    part: Slot | "body" = "body";
  for (const b of game.bots) {
    if (b.dead || b.team === team) continue;
    const a = offset(p(), -b.yaw, o.x - b.pos.x, o.y - b.pos.y, o.z - b.pos.z),
      dir = offset(p(), -b.yaw, v.x, v.y, v.z);
    for (const [key, x, y, z, w, h, d] of hitboxes) {
      if (key !== "body" && key !== "legs" && b.kit[key] === "empty") continue;
      const S = b.size,
        n = boxRay(a, dir, x * S, y * S, z * S, w * S, h * S, d * S);
      if (n < t) {
        t = n;
        target = b;
        part = key === "legs" && b.kit.legs === "empty" ? "body" : key;
      }
    }
  }

  return { t, target, part };
}

function wallNormal(end: Point, normal: Point, v: Point) {
  for (const b of [...arena, ...bridges]) {
    if (
      Math.abs(end.x - b.x) > b.w / 2 + 0.002 ||
      Math.abs(end.z - b.z) > b.d / 2 + 0.002
    )
      continue;
    if (Math.abs(Math.abs(end.x - b.x) - b.w / 2) < 0.003)
      normal = p(Math.sign(end.x - b.x), 0, 0);
    else if (Math.abs(Math.abs(end.z - b.z) - b.d / 2) < 0.003)
      normal = p(0, 0, Math.sign(end.z - b.z));
    else if (v.y > 0) normal = p(0, -1, 0);
  }
  return normal;
}

export function contactSurface(
  target: Mech | undefined,
  t: number,
  max: number,
  end: Point,
  v: Point,
) {
  let surface: Effect["surface"] = target
    ? "armor"
    : t >= max
      ? "air"
      : end.y < -0.5
        ? "sea"
        : end.y < 0.015
          ? "ground"
          : "metal";
  let normal = p(0, 1, 0);
  if (target) {
    if (
      target.shield &&
      -Math.sin(target.yaw) * v.x - Math.cos(target.yaw) * v.z > 0.12
    )
      surface = "shield";
    normal = unit(delta(target.eye, end));
  } else if (surface === "metal") {
    normal = wallNormal(end, normal, v);
  }

  return { surface, normal };
}

export function stepMissiles(game: Match) {
  for (let i = game.missiles.length - 1; i >= 0; i--) {
    const rocket = game.missiles[i],
      { pos, dir, owner } = rocket;
    const travel = Math.min(rocket.left, step * 38);
    const hit = game.trace(pos, dir, owner.team, travel);
    rocket.left -= travel;
    game.events.push({
      id: owner.id,
      type: "trail",
      pos,
      end: hit.end,
      dir,
      gear: "pod",
    });
    rocket.pos = hit.end;
    if (!hit.target && hit.t >= travel && rocket.left > 0.001) continue;
    game.missiles.splice(i, 1);
    const blast = (victim: Mech, part: Slot | "body", amount: number) => {
      if (victim.dead) return;
      game.hurt(victim, owner, part, amount, rocket.stolen);
      if (victim.dead && rocket.stolen && rocket.takenFrom === victim.id)
        game.emit("counter", owner, "夺械反杀 · " + names.pod, {
          gear: "pod",
          hand: "skill",
          victim: victim.id,
        });
    };
    if (hit.target) blast(hit.target, hit.part, guns.pod[0]);
    for (const b of game.bots) {
      if (
        b === hit.target ||
        b.team === owner.team ||
        length(delta(b.eye, hit.end)) >= 4
      )
        continue;
      if (clear(along(hit.end, dir, -0.05), b.eye)) blast(b, "body", 23);
    }
    game.events.push({
      type: "detonate",
      id: owner.id,
      pos: hit.end,
      dir,
      gear: "pod",
      hit: !!hit.target,
      surface: hit.surface,
    });
  }
}

export function consumeShot(
  game: Match,
  g: Gear,
  m: Mech,
  hand: "right" | "left" | "skill",
) {
  const [damage, delay, spread, range, heat, n] = guns[g as keyof typeof guns];
  m.cd[hand] =
    g === "gat" && hand !== "skill"
      ? delay + 0.066 * (1 - m.spool[hand])
      : delay;
  if (hand !== "skill") {
    m.heat[hand] += heat;
    if (m.heat[hand] >= 100) {
      m.heat[hand] = 100;
      m.cd[hand] = 2.1;
      if (game.controlled(m.id))
        game.emit("info", m, labels[hand] + "过热 · 冷却中");
    }
  }

  return { range, spread, n, damage };
}

export function firePellets(
  game: Match,
  n: number,
  jitter: number,
  dir: Point,
  origin: Point,
  m: Mech,
  range: number,
  damage: number,
  stolen: boolean,
  from: number | undefined,
  g: Gear,
  hand: "right" | "left" | "skill",
) {
  for (let i = 0; i < n; i++) {
    const noise = () => jitter * (game.random() * 2 - 1);
    const v = unit(p(dir.x + noise(), dir.y + noise(), dir.z + noise()));
    const { target, part, end, surface, normal, t } = game.trace(
      origin,
      v,
      m.team,
      range,
    );
    const connected = !!target && target.immune <= 0;
    if (target) {
      game.hurt(target, m, part, damage, stolen);
      if (target.dead && stolen && from === target.id)
        game.emit("counter", m, "夺械反杀 · " + names[g], {
          gear: g,
          hand,
          victim: target.id,
        });
    }
    const muzzle =
      g === "rail" ? 2.89 : g === "shot" ? 1.59 : g === "gat" ? 2.23 : 0.88;
    game.events.push({
      type: i ? "pellet" : "fire",
      hand,
      surface,
      normal,
      part,
      dir: v,
      victim: target?.id,
      id: m.id,
      pos: along(origin, v, Math.min(muzzle, Math.max(0, t - 0.025))),
      end,
      gear: g,
      hit: connected,
    });
  }
}

export function launchMissile(
  game: Match,
  origin: Point,
  dir: Point,
  m: Mech,
  range: number,
  stolen: boolean,
  from: number | undefined,
  g: Gear,
  hand: "right" | "left" | "skill",
) {
  game.missiles.push({
    pos: origin,
    dir,
    owner: m,
    left: range,
    stolen,
    takenFrom: from,
  });
  game.events.push({
    type: "launch",
    pos: origin,
    id: m.id,
    gear: g,
    hand,
    dir,
  });
}

export function weaponFor(hand: "right" | "left" | "skill", m: Mech) {
  let g = hand === "skill" ? ("pod" as Gear) : m.kit[hand];
  if (
    ["empty", "shield"].includes(g) &&
    hand === "right" &&
    ["empty", "shield"].includes(m.kit.left)
  )
    g = "pulse";

  return g;
}
