import { tuning } from "./drive";
import { p, delta, unit, offset, floor } from "./arena";
import { names, slots, Mech } from "./mech";
import type { Match } from "./match";

function releaseCore(game: Match, m: Mech, attacker?: Mech) {
  game.carrier = null;
  game.core = p(m.pos.x, floor(m.pos.x, m.pos.z, 0, m.pos.y), m.pos.z);
  game.loose = 14;
  if (attacker) m.cd.use = Math.max(m.cd.use, 1.25);
  game.emit("take", m, attacker ? "背挂断裂 · 核心脱落" : "能源核心已掉落", {
    source: attacker?.id,
    part: attacker ? "back" : undefined,
  });
}

export function absorbDamage(game: Match, b: Mech, a: Mech, damage: number) {
  const guarded =
    b.shield &&
    Math.cos(Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - b.yaw) > 0.12;
  if (guarded) {
    b.energy = Math.max(0, b.energy - damage * 0.34);
    damage *= 0.22;
    if (b.energy < 1) {
      b.guardLock = 1.35;
      b.shield = false;
      game.emit("overload", b, "护盾过载");
    }
  }
  return { guarded, damage };
}

export function breakModule(
  game: Match,
  b: Mech,
  key: "right" | "left" | "back" | "legs",
  a: Mech,
) {
  const where = offset(
    b.pos,
    b.yaw,
    (key === "right" ? 1.225 : key === "left" ? -1.225 : 0) * b.size,
    (key === "legs" ? 1 : 2.51) * b.size,
    (key === "back" ? -0.8 : 0.15) * b.size,
  );
  if (b.size > 1) a.captures++;
  game.drop(
    b.kit[key],
    where,
    b.id,
    game.controlled(b.id) || !!b.registered[key],
    b.issued[key],
  );
  game.emit("break", b, b.name + " 的" + names[b.kit[key]] + "被击落", {
    pos: where,
    source: a.id,
    gear: b.kit[key],
    hand: key,
  });
  if (game.relay && key === "back" && game.carrier === b)
    releaseCore(game, b, a);
  delete b.takenFrom[key];
  b.kit[key] = "empty";
  b.armor[key] = 0;
  if (key === "right" || key === "left") b.charge[key] = 0;
}

export function recordHit(
  game: Match,
  b: Mech,
  damage: number,
  a: Mech,
  guarded: boolean,
  key: "right" | "left" | "back" | "legs" | "body",
  stolen: boolean,
) {
  b.hp = Math.max(0, b.hp - damage);
  b.lastHit = game.clock;
  game.emit("hit", b, undefined, {
    source: a.id,
    dir: unit(delta(b.eye, a.eye)),
    surface: guarded ? "shield" : "armor",
    amount: damage,
    part: key,
  });
  if (game.controlled(a.id))
    game.events.push({
      type: "damage",
      stolen,
      source: a.id,
      id: b.id,
      amount: damage,
      part: key,
      surface: guarded ? "shield" : "armor",
      pos: offset(b.eye, 0, 0, 0.58, 0),
    });
}

export function crossfire(game: Match, b: Mech, a: Mech) {
  if (
    b.hp > 0 &&
    game.emergencyEnabled &&
    game.carrier !== b &&
    b.evadeReady <= game.clock &&
    b.evadeUntil <= game.clock &&
    a.team !== b.team &&
    Array.from(b.assists).some(
      ([id, t]) =>
        id !== a.id &&
        game.bots[id].team !== b.team &&
        game.clock - t <= tuning.crossfire,
    )
  ) {
    b.evadeUntil = game.clock + tuning.evadeWindow;
    b.evadeReady = game.clock + tuning.evadeCooldown;
    game.emit("crossfire", b);
  }
}

export function destroyPilot(game: Match, b: Mech, a: Mech) {
  b.evadeUntil = b.evadeEnd = 0;
  b.dead = 5;
  b.deaths++;
  if (a !== b) a.kills++;
  scoreKnockout(game, a, b);
  if (game.carrier === b) releaseCore(game, b);
  for (const k of slots)
    if (b.kit[k] !== "empty" && (k === "right" || game.random() < 0.4))
      game.drop(
        b.kit[k],
        b.eye,
        b.id,
        game.controlled(b.id) || !!b.registered[k],
        b.issued[k],
      );
  game.emit(
    "boom",
    b,
    a === b ? b.name + " 被熔流击毁" : a.name + " 击毁了 " + b.name,
    { source: a.id },
  );
}

function scoreKnockout(game: Match, a: Mech, b: Mech) {
  if (game.mode === 1) {
    if (a !== b) game.award(a.team);
    for (const [id, t] of b.assists)
      if (id !== a.id && game.clock - t < 7) game.bots[id].captures++;
  }
  if (game.mode === 3)
    game.tags.push({
      pos: p(b.pos.x, floor(b.pos.x, b.pos.z, 0, b.pos.y), b.pos.z),
      team: b.team,
      until: game.clock + 24,
      id: game.nextId++,
    });
  if (b.size > 1) game.award(0);
}
