import R from "@dimforge/rapier3d-compat";
import {
  arena,
  bridges,
  platform,
  p,
  delta,
  distance,
  floor,
  length,
  clear,
  type Point,
} from "./arena";
import {
  step,
  names,
  slots,
  labels,
  durability,
  Mech,
  socket,
  type Input,
  type Drop,
} from "./mech";
import type { Match } from "./match";

// Resolve the complete set before movement, damage or newly dropped items can change eligibility.
export function resolveUse(game: Match, inputs: Input[]) {
  const bids = new Map<number, UseBid[]>();
  for (const m of game.bots) {
    const i = inputs[m.id];
    if (!i?.use || m.dead || m.cd.use > 0) continue;
    const d = i.coreOnly ? undefined : game.nearby(m, 3.2, i.aim);
    if (!d && (i.alt || !game.canTake(m))) continue;
    const id = d?.id ?? -1;
    const list = bids.get(id) ?? [];
    list.push({
      m,
      d,
      alt: !!i.alt,
      dist: length(delta(m.pos, d?.pos ?? game.core)),
    });
    bids.set(id, list);
  }
  resolveBids(game, bids);
}

type UseBid = { m: Mech; d?: Drop; dist: number; alt: boolean };

export function createColliders(game: Match) {
  game.world.timestep = step;
  game.world.createCollider(
    R.ColliderDesc.cuboid(32, 1, 44).setTranslation(0, -1, 0),
  );
  for (const b of arena)
    game.world.createCollider(
      R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
        b.x,
        b.h / 2,
        b.z,
      ),
    );
  for (const b of bridges)
    game.world.createCollider(
      R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
        b.x,
        b.y - b.h / 2,
        b.z,
      ),
    );
}

export function scatterEquipment(game: Match, s: number) {
  for (const [gear, dx, dz] of [
    ["rail", 5, -28],
    ["shot", -5, -21],
    ["pod", 14, -6],
    ["blade", -13, -5],
    ["jet", 20, -17],
  ] as const) {
    const x = dx * s,
      z = dz * s;
    for (let i = 0; i < 48; i++) {
      const u = x + Math.sin(i * 2.4) * i * 0.2,
        v = z + Math.cos(i * 2.4) * i * 0.2;
      if (floor(u, v, 1.15) === 0 && Math.abs(u) < 30 && Math.abs(v) < 41) {
        game.drop(gear, p(u, 0.6, v));
        break;
      }
    }
  }
}

export function rankInterceptions(
  game: Match,
  cutting: boolean,
  side: 1 | -1,
  m: Mech,
  goal: Point,
  carrier: Mech,
) {
  let best: Point | undefined;
  let cost = Infinity;
  for (const [x, z] of [
    [14, -6],
    [-14, -6],
    [7, -12],
    [-5, -9],
    [10, -16],
    [-13, -18],
    ...(cutting
      ? [
          [11, 14],
          [-13, 18],
          [-6, 20],
          [3, 12],
          [16, 17],
          [-17, 6],
        ]
      : []),
  ]) {
    const q = p(x * side, 0, z * side);
    if (floor(q.x, q.z, 1.1) > 0 || platform(q.x, q.z, 1)) continue;
    if (
      game.bots.some(
        (b) =>
          b !== m &&
          !b.dead &&
          (distance(b.pos, q) < (b.team === m.team ? 3 : 15) ||
            (b.team !== m.team &&
              distance(b.pos, q) < 32 &&
              clear(b.eye, p(q.x, 2.5, q.z)))),
      )
    )
      continue;
    const rank = distance(q, goal) + 0.32 * distance(q, carrier.pos);
    if (rank < cost) {
      best = q;
      cost = rank;
    }
  }
  return best;
}

function retainEquipment(rally: boolean, m: Mech, next: Mech) {
  // Keep surviving field equipment with its provenance but never clone a detached trophy.
  if (!rally || m.dead) return;
  for (const slot of slots)
    if (m.kit[slot] !== "empty") {
      next.kit[slot] = m.kit[slot];
      for (const key of ["registered", "issued", "takenFrom"] as const) {
        delete next[key][slot];
        if (slot in m[key]) Object.assign(next[key], { [slot]: m[key][slot] });
      }
    }
}

export function spawnBehindCover(game: Match, rally: boolean, m: Mech) {
  if (game.relay && !rally && Math.abs(m.pos.z) > 30) {
    // If the launch lane is being watched, deploy behind cover at the same end.
    const side = m.team ? -1 : 1;
    const risk = (q: Point) =>
      game.bots.reduce((total, b) => {
        if (b === m || b.dead) return total;
        const d = distance(q, b.pos);
        if (b.team === m.team) return total + (d < 3 ? 100 : 0);
        return (
          total +
          (d < 12 ? 50 : 0) +
          (d < 32 && clear(b.eye, p(q.x, 2.5, q.z)) ? 32 - d : 0)
        );
      }, 0);
    let best = risk(m.pos);
    if (best > 0)
      for (const [x, z] of [
        [-11, -35],
        [14, -32],
        [-5, -40],
        [7, -39],
        [0, -42],
      ]) {
        const q = p(x * side, 0, z * side);
        if (floor(q.x, q.z, 1.1) > 0) continue;
        const score = risk(q);
        if (score < best) {
          best = score;
          m.pos = q;
        }
      }
  }
}

export function restorePilot(game: Match, m: Mech, rally: boolean) {
  const {
    id,
    kills,
    captures,
    salvage,
    deaths,
    human,
    callsign,
    helmet,
    shoulder,
  } = m;
  const next = new Mech(id);
  const kit = game.kits.get(id) ?? (id === 0 ? game.startingKit : undefined);
  if (kit) next.kit = { ...kit };
  else if (game.relay && id >= 3) next.kit = new Mech(id - 3).kit;
  game.markStarting(next);
  retainEquipment(rally, m, next);
  Object.assign(m, next, {
    kills,
    captures,
    salvage,
    deaths,
    human,
    callsign,
    helmet,
    shoulder,
    immune: rally ? 1 : 2,
  });
}

export function takeCore(game: Match, m: Mech) {
  if (game.relay && game.linkedTeam !== m.team) {
    if (game.linkedTeam >= 0) game.attune *= game.transferShare(m.team);
    game.linkedTeam = m.team;
  }
  game.carrier = m;
  game.loose = 0;
  game.emit("take", m, m.name + " 夺取了能源核心");
  m.cd.use = 0.4;
}

export function installDrop(game: Match, d: Drop, alt: boolean, m: Mech) {
  const k = socket(d.gear, alt),
    old = m.kit[k];
  game.remove(d);
  game.drop(
    old,
    m.eye,
    m.id,
    game.controlled(m.id) || !!m.registered[k],
    m.issued[k],
  );
  const claim =
    game.controlled(m.id) &&
    d.owner !== m.id &&
    (d.issued !== undefined ? d.issued !== m.id : !d.registered);
  m.issued[k] = claim ? undefined : d.issued;
  m.registered[k] = game.controlled(m.id) || d.registered;
  if (k === "back") m.salvo = 0;
  m.kit[k] = d.gear;
  m.takenFrom[k] = d.owner;
  m.armor[k] = durability[k];
  m.salvage++;
  m.cd.use = 0.4;
  if (k === "left" || k === "right") {
    m.spool[k] = 0;
    m.heat[k] = 0;
    m.charge[k] = 0;
    m.cd[k] = 0;
  }
  game.emit("swap", m, labels[k] + "已安装 " + names[d.gear], {
    hand: k,
    gear: d.gear,
    source: d.owner,
    recovered: claim,
  });
}

function resolveBids(game: Match, bids: Map<number, UseBid[]>) {
  for (const list of bids.values()) {
    const nearest = Math.min(...list.map((b) => b.dist));
    const ties = list.filter((b) => Math.abs(b.dist - nearest) < 1e-6);
    const { m, d, alt } =
      ties.length === 1
        ? ties[0]
        : ties[Math.floor(game.random() * ties.length)];
    if (d && !game.drops.includes(d)) continue;
    game.use(m, alt, d ?? null);
  }
}
