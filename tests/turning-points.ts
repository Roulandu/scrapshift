import R from "@dimforge/rapier3d-compat";
import { Match, step } from "../src/match";
import { selectField } from "../src/arena";
await R.init();
selectField(0);
for (const seed of [4203, 4206, 4207, 4211]) {
  const g = new Match(seed, 0);
  const flags = g.bots.map(() => false);
  const rows: unknown[] = [];
  const empty = () => ({
    firstLoss: -1,
    offers: [0, 0],
    deployed: [0, 0],
    unarmed: [0, 0],
    carrierChanges: 0,
  });
  let current = empty(),
    last = -1;
  function processEvent(e: (typeof g.events)[number]) {
    const team = g.bots[e.id].team;
    if (e.type === "boom" && current.firstLoss < 0) current.firstLoss = team;
    if (e.type === "intercept") current.deployed[team]++;
    if (e.type === "spawn" || e.type === "boom") flags[e.id] = false;
    if (e.type === "take" && g.carrier) {
      if (last >= 0 && last !== team) current.carrierChanges++;
      last = team;
    }
    if (e.type === "score") {
      rows.push({
        ...current,
        team,
        at: +g.clock.toFixed(2),
        unarmed: current.unarmed.map((t) => +(t * step).toFixed(2)),
      });
      current = empty();
      last = -1;
      flags.fill(false);
    }
  }
  while (g.winner < 0 && g.clock < 600) {
    for (const m of g.bots) {
      if (m.dead && !flags[m.id] && g.interceptPoint(m)) {
        flags[m.id] = true;
        current.offers[m.team]++;
      }
      if (!m.dead && m.kit.left === "empty" && m.kit.right === "empty")
        current.unarmed[m.team]++;
    }
    g.tick(g.ai(g.player));
    g.events.forEach(processEvent);
    g.events.length = 0;
  }
  console.log(JSON.stringify({ seed, rows }));
  g.dispose();
}
