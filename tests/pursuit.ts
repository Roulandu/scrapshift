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
};
const round = (n: number) => +n.toFixed(2);
export function observe(g: Match) {
  const entries: Entry[] = [],
    live = new Map<number, Entry>();
  const emit = g.emit.bind(g);
  function enemy(m: Mech) {
    return g.carrier && g.carrier.team !== m.team ? g.carrier : null;
  }
  g.emit = (type, m, text, extra) => {
    if (type === "intercept") {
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
      entries.push(row);
      live.set(m.id, row);
    }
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
    emit(type, m, text, extra);
  };
  return {
    entries,
    read() {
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
