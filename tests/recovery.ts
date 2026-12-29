import type { Match, Drop, Gear } from "../src/match";
import { clear, length, delta } from "../src/arena";

// Follow the individual object up to removal, then the exact arm slot to destruction,
// replacement or death. A refit of a surviving arm preserves its provenance.
type Weapon = "shot" | "gat" | "rail" | "blade";
function weapon(g: Gear): g is Weapon {
  return g === "shot" || g === "gat" || g === "rail" || g === "blade";
}
function empty() {
  return {
    drops: 0,
    broken: 0,
    inReach: 0,
    openSlot: 0,
    selected: 0,
    installed: 0,
    fromBreak: 0,
    aliveOnInstall: 0,
    fired: 0,
    hit: 0,
    hitOwner: 0,
    revenge: 0,
    reachedAfterEvade: 0,
  };
}
type Item = {
  counts: ReturnType<typeof empty>;
  drop: Drop;
  broken: boolean;
  inReach?: boolean;
  openSlot?: boolean;
  selected?: boolean;
  afterEvade?: boolean;
  installed?: boolean;
  fired?: boolean;
  hit?: boolean;
  hitOwner?: boolean;
};
function recoveryState(g: Match) {
  const stats = { shot: empty(), gat: empty(), rail: empty(), blade: empty() };
  const exceptions: {
    at: number;
    pilot: number;
    victim?: number;
    fired?: Gear;
    installed?: Gear;
    source?: number;
  }[] = [];
  const loose = new Map<number, Item>(),
    arms = new Map<string, Item>();
  const lastEvade = g.bots.map(() => -10);
  const pickup: { removed?: Item } = {};
  const drop = g.drop.bind(g),
    remove = g.remove.bind(g),
    emit = g.emit.bind(g);
  function markReach(item: Item, id: number) {
    if (!item.inReach) {
      item.inReach = true;
      item.counts.inReach++;
    }
    if (!item.openSlot && g.bots[id].kit.right === "empty") {
      item.openSlot = true;
      item.counts.openSlot++;
    }
    if (!item.afterEvade && g.clock - lastEvade[id] < 0.8) {
      item.afterEvade = true;
      item.counts.reachedAfterEvade++;
    }
  }

  return {
    g,
    stats,
    exceptions,
    loose,
    arms,
    lastEvade,
    pickup,
    drop,
    remove,
    emit,
    markReach,
  };
}
type Recovery = ReturnType<typeof recoveryState>;
function trackDrops({
  g,
  drop,
  remove,
  loose,
  stats,
  pickup,
  markReach,
}: Recovery) {
  g.drop = (gear, ...args) => {
    drop(gear, ...args);
    if (!weapon(gear)) return;
    const d = g.drops.at(-1)!;
    if (d.owner < 0) return;
    const counts = stats[gear];
    counts.drops++;
    loose.set(d.id, { counts, drop: d, broken: false });
  };
  g.remove = (d) => {
    pickup.removed = loose.get(d.id);
    loose.delete(d.id);
    remove(d);
  };
  const use = g.use.bind(g);
  g.use = (m, alt, choice) => {
    pickup.removed = undefined;
    if (
      choice &&
      loose.has(choice.id) &&
      g.bots[choice.owner].team !== m.team
    ) {
      const item = loose.get(choice.id)!;
      markReach(item, m.id);
      if (!item.selected) {
        item.selected = true;
        item.counts.selected++;
      }
    }
    use(m, alt, choice);
    pickup.removed = undefined;
  };
}
function trackSwap(
  { g, arms, markReach, pickup }: Recovery,
  slot: string,
  m: Match["player"],
  extra: Parameters<Match["emit"]>[3],
) {
  const { removed } = pickup;
  if (extra?.gear) {
    arms.delete(slot);
    if (
      removed &&
      removed.drop.owner === extra.source &&
      removed.drop.gear === extra.gear &&
      g.bots[removed.drop.owner].team !== m.team
    ) {
      const item = removed;
      markReach(item, m.id);
      item.installed = true;
      item.counts.installed++;
      if (item.broken) item.counts.fromBreak++;
      if (!g.bots[item.drop.owner].dead) item.counts.aliveOnInstall++;
      arms.set(slot, item);
    }
  }
}
function trackEquipment(state: Recovery) {
  const { g, arms, lastEvade, loose, exceptions, emit } = state;
  g.emit = (type, m, text, extra) => {
    const slot = m.id + "/" + extra?.hand;
    if (type === "evade") lastEvade[m.id] = g.clock;
    if (type === "break") {
      arms.delete(slot);
      const d = g.drops.at(-1);
      const item = d && loose.get(d.id);
      if (item && d.owner === m.id && d.gear === extra?.gear) {
        item.broken = true;
        item.counts.broken++;
      }
    }
    if (type === "boom") {
      arms.delete(m.id + "/left");
      arms.delete(m.id + "/right");
    }
    if (type === "swap") trackSwap(state, slot, m, extra);
    if (type === "counter") {
      const item = arms.get(slot);
      if (!item || item.drop.owner !== extra?.victim) {
        const hand =
          extra?.hand === "skill"
            ? "back"
            : extra?.hand === "right"
              ? "right"
              : "left";
        exceptions.push({
          at: g.clock,
          pilot: m.id,
          victim: extra?.victim,
          fired: extra?.gear,
          installed: m.kit[hand],
          source: m.takenFrom[hand],
        });
      } else item.counts.revenge++;
    }
    emit(type, m, text, extra);
  };
}
function trackShots({ g, arms }: Recovery) {
  // Resolve hits at the muzzle event, before a later pilot can shoot this arm off.
  const shoot = g.shoot.bind(g);
  g.shoot = (m, k, aim) => {
    const item = arms.get(m.id + "/" + k),
      start = g.events.length;
    shoot(m, k, aim);
    if (!item) return;
    for (let i = start; i < g.events.length; i++) {
      const e = g.events[i];
      if (
        (e.type !== "fire" && e.type !== "pellet") ||
        e.id !== m.id ||
        e.hand !== k
      )
        continue;
      if (!item.fired) {
        item.fired = true;
        item.counts.fired++;
      }
      if (e.hit && !item.hit) {
        item.hit = true;
        item.counts.hit++;
      }
      if (e.hit && e.victim === item.drop.owner && !item.hitOwner) {
        item.hitOwner = true;
        item.counts.hitOwner++;
      }
    }
  };
}
export function observeRecovery(g: Match) {
  const state = recoveryState(g);
  const { loose, markReach, stats, exceptions } = state;
  let ticks = 0;
  trackDrops(state);
  trackEquipment(state);
  trackShots(state);
  return {
    read() {
      if (++ticks % 6) return;
      for (const item of loose.values()) {
        const d = item.drop;
        for (const m of g.bots) {
          if (
            m.dead ||
            m.team === g.bots[d.owner].team ||
            length(delta(m.pos, d.pos)) >= 3.2 ||
            !clear(m.eye, d.pos)
          )
            continue;
          markReach(item, m.id);
        }
      }
    },
    result() {
      return { stats, exceptions };
    },
  };
}
