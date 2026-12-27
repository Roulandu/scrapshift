// Each worker owns its Rapier world and arena. No wall-clock or player input enters the replay.
import { observeRecovery } from "./recovery";
import { observe } from "./pursuit";
import R from "@dimforge/rapier3d-compat";
import { Match } from "../src/match";
import { selectField, base, distance } from "../src/arena";
await R.init();
selectField(0);
for (
  let seed = Number(process.argv[2]);
  seed < Number(process.argv[3]);
  seed++
) {
  const g = new Match(seed, 0);
  const recovery = process.env.RECOVERY ? observeRecovery(g) : undefined;
  const pursuit = process.env.PURSUIT ? observe(g) : undefined;
  let inserts = 0,
    forced = 0,
    hit = 0,
    take = 0,
    deaths = 0,
    passes = 0,
    upsets = 0,
    gap = 0,
    steals = 0,
    stolen = 0,
    counters = 0,
    pulseCredits = 0,
    podCredits = 0,
    spawnKills = 0;
  const goals: number[] = [],
    times: number[] = [],
    entries: number[] = [],
    dead: number[] = [],
    missing: number[] = [],
    run: number[] = [],
    start = g.bots.map(() => 0);
  let lastCharge = 0,
    last = -1;
  const emit = g.emit.bind(g);
  g.emit = (type, mech, text, extra) => {
    if (type === "score") {
      const defenders = g.bots.filter((m) => m.team !== mech.team);
      entries.push(
        defenders.filter(
          (m) => !m.dead && distance(m.pos, base(mech.team)) < 15,
        ).length,
      );
      dead.push(defenders.filter((m) => m.dead).length);
      missing.push(
        defenders
          .filter((m) => !m.dead)
          .reduce(
            (n, m) =>
              n + Object.values(m.kit).filter((k) => k === "empty").length,
            0,
          ),
      );
    }
    emit(type, mech, text, extra);
  };
  while (g.winner < 0 && g.clock < 600) {
    const prev = g.carrier;
    const before = g.needsRelay;
    g.tick(g.ai(g.player));
    pursuit?.read();
    recovery?.read();
    if (before && !g.needsRelay && g.carrier) lastCharge = g.clock;
    if (prev && prev.dead) passes++;
    for (const e of g.events) {
      if (e.type === "intercept") inserts++;
      if (e.type === "take" && e.part === "back") forced++;
      if (e.type === "hit" && !hit) hit = g.clock;
      if (e.type === "spawn") start[e.id] = g.clock;
      if (e.type === "boom") {
        deaths++;
        if (g.clock - start[e.id] < 4) spawnKills++;
      }
      if (e.type === "take" && g.carrier) {
        if (!take) take = g.clock;
        const t = g.carrier.team;
        if (last !== -1 && last !== t) {
          steals++;
          if (g.score[t] < g.score[1 - t]) upsets++;
        }
        last = t;
      }
      if (e.type === "counter") {
        counters++;
        if (e.gear === "pulse") pulseCredits++;
        if (e.gear === "pod") podCredits++;
      }
      if (
        e.type === "swap" &&
        e.gear &&
        (e.source ?? -1) >= 0 &&
        g.bots[e.source!].team !== g.bots[e.id].team
      )
        stolen++;
      if (e.type === "score") {
        const side = g.bots[e.id].team;
        goals.push(side);
        times.push(+g.clock.toFixed(2));
        last = -1;
        run.push(+(g.clock - lastCharge).toFixed(2));

        gap = Math.max(gap, Math.abs(g.score[0] - g.score[1]));
      }
    }
    g.events.length = 0;
  }
  console.log(
    JSON.stringify({
      seed,
      pursuit: pursuit?.entries,
      recovery: recovery?.result(),
      inserts,
      forced,
      winner: g.winner,
      points: g.score,
      goals,
      times,
      hit: +hit.toFixed(2),
      take: +take.toFixed(2),
      duration: +g.clock.toFixed(2),
      dead,
      missing,
      entries,
      run,
      gap,
      passes,
      steals,
      upsets,
      stolen,
      counters,
      pulseCredits,
      podCredits,
      armCredits: counters - podCredits - pulseCredits,
      deaths,
      spawnKills,
    }),
  );
  g.dispose();
}
