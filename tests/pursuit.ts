import { base, clear, distance } from "../src/arena";
import type { Match, Mech } from "../src/match";
type Entry = {
  at: number;
  id: number;
  carrier: number;
  x: number;
  z: number;
  range: number;
  toGate: number;
  charged: boolean;
  behind: boolean;
  seen?: number;
  fire?: number;
  hit?: number;
  death?: number;
  score?: number;
  lost?: number;
  exposure?: Exposure;
};
type Exposure = {
  role: number;
  pack: string;
  released?: number;
  firstDamage?: number;
  sources: number[];
  incoming: number;
  outgoing: number;
  back: number;
  guard: number;
  ended?: number;
  death?: number;
  recovered?: number;
  dislodged?: number;
  evade?: number;
};
const round = (n: number) => +n.toFixed(2);
function pursuitState(g: Match) {
  const entries: Entry[] = [],
    live = new Map<number, Entry>();
  // Track the same pilot to four seconds even if the core changes teams.
  // This avoids censoring deaths immediately after a successful interception.
  const full = new Map<number, Entry>();
  const extended = !!process.env.EXPOSURE;
  const age = (e: Entry) => round(g.clock - e.at);
  const finish = (e: Entry) => {
    e.exposure!.ended = Math.min(4, age(e));
    full.delete(e.id);
  };
  const emit = g.emit.bind(g);
  function enemy(m: Mech) {
    return g.carrier && g.carrier.team !== m.team ? g.carrier : null;
  }
  return { g, entries, live, full, extended, age, finish, emit, enemy };
}
type Pursuit = ReturnType<typeof pursuitState>;
type EventKind = Parameters<Match["emit"]>[0];
type Details = Parameters<Match["emit"]>[3];
function intercept(
  { g, entries, live, full, extended, enemy }: Pursuit,
  m: Mech,
) {
  const c = enemy(m)!;
  const row: Entry = {
    at: round(g.clock),
    id: m.id,
    carrier: c.id,
    x: m.pos.x,
    z: m.pos.z,
    range: round(distance(m.pos, c.pos)),
    toGate: round(distance(c.pos, base(c.team))),
    charged: !g.needsRelay,
    behind: g.score[m.team] < g.score[c.team],
  };
  if (extended) {
    row.exposure = {
      role: m.id % 3,
      pack: m.kit.back,
      sources: [],
      incoming: 0,
      outgoing: 0,
      back: 0,
      guard: 0,
    };
    full.set(m.id, row);
  }
  entries.push(row);
  live.set(m.id, row);
}
function trackAttacker(
  { full, age }: Pursuit,
  type: EventKind,
  m: Mech,
  extra: Details,
) {
  const attacker = extra?.source != null ? full.get(extra.source) : undefined;
  if (attacker && attacker.carrier === m.id && age(attacker) < 4) {
    const x = attacker.exposure!;
    if (type === "hit") {
      x.outgoing = round(x.outgoing + (extra?.amount ?? 0));
      if (extra?.part === "back") x.back++;
    }
    if (type === "take" && extra?.part === "back") x.dislodged = age(attacker);
  }
}
function exposure(state: Pursuit, type: EventKind, m: Mech, extra: Details) {
  const { extended, full, age, finish } = state;
  if (extended && full.size) {
    if (type === "score") for (const e of full.values()) finish(e);
    const row = full.get(m.id);
    if (row && age(row) < 4) {
      const x = row.exposure!;
      if (type === "hit" && extra?.source != null) {
        x.firstDamage ??= age(row);
        if (!x.sources.includes(extra.source)) x.sources.push(extra.source);
        x.incoming = round(x.incoming + (extra.amount ?? 0));
        if (extra.surface === "shield") x.guard++;
      }
      if (type === "evade") x.evade = age(row);
      if (type === "boom") {
        x.death = age(row);
        finish(row);
      }
    }
    trackAttacker(state, type, m, extra);
  }
}
function trackLive(
  { g, live }: Pursuit,
  type: EventKind,
  m: Mech,
  extra: Details,
) {
  if (type === "hit" && extra?.source != null) {
    const e = live.get(extra.source);
    if (
      e &&
      (g.carrier === m ||
        g.events.some(
          (v) => v.type === "take" && v.id === m.id && v.part === "back",
        ))
    )
      e.hit ??= round(g.clock - e.at);
  }
  if (type === "boom") {
    const e = live.get(m.id);
    if (e) {
      e.death = round(g.clock - e.at);
      live.delete(m.id);
    }
  }
  if (type === "score") {
    for (const e of live.values())
      if (g.bots[e.id].team !== m.team) e.score = round(g.clock - e.at);
    live.clear();
  }
}
export function observe(g: Match) {
  const state = pursuitState(g);
  const { entries, live, full, age, finish, enemy, emit } = state;
  g.emit = (type, m, text, extra) => {
    if (type === "intercept") intercept(state, m);
    exposure(state, type, m, extra);
    trackLive(state, type, m, extra);
    emit(type, m, text, extra);
  };
  return {
    entries,
    read() {
      for (const e of full.values()) {
        const m = g.bots[e.id],
          x = e.exposure!;
        if (!m.immune) x.released ??= age(e);
        if (g.carrier?.team === m.team) x.recovered ??= age(e);
        if (age(e) >= 4) finish(e);
      }
      for (const [id, e] of live) {
        const m = g.bots[id],
          c = enemy(m),
          time = round(g.clock - e.at);
        if (time > 5) {
          live.delete(id);
          continue;
        }
        if (g.carrier && g.carrier.team === m.team) {
          e.lost = time;
          live.delete(id);
          continue;
        }
        if (!c) continue;
        if (e.seen == null && clear(m.eye, c.eye)) e.seen = time;
        if (
          e.fire == null &&
          g.events.some(
            (v) =>
              v.id === id &&
              (v.type === "fire" || v.type === "launch") &&
              (m.target === c.id || v.victim === c.id),
          )
        )
          e.fire = time;
      }
    },
  };
}
