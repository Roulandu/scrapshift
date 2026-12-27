import R from "@dimforge/rapier3d-compat";
import { Match } from "../src/match";
import { selectField } from "../src/arena";
await R.init();
selectField(0);
const rows: Array<{
  seed: number;
  hit: number;
  take: number;
  score: number;
  duration: number;
  drops: number;
  swaps: number;
  stolen: number;
  seat0: number;
  deaths: number;
  winner: number;
  points: number[];
}> = [];
for (let seed = 830; seed < 830 + Number(process.argv[2] || 30); seed++) {
  const g = new Match(seed, 0);
  let hit = 0,
    take = 0,
    score = 0,
    drops = 0,
    swaps = 0,
    stolen = 0,
    seat0 = 0,
    deaths = 0;
  for (let i = 0; i < 60 * 600 && g.winner < 0; i++) {
    g.tick(g.ai(g.player));
    for (const e of g.events) {
      if (e.type === "break") drops++;
      if (e.type === "boom") deaths++;
      if (e.type === "take" && g.carrier && !take) take = g.clock;
      if (e.type === "score" && !score) score = g.clock;
      if (e.type === "hit" && !hit) hit = g.clock;
      if (e.type === "swap" && e.gear) {
        swaps++;
        if (
          e.source != null &&
          e.source >= 0 &&
          g.bots[e.source].team !== g.bots[e.id].team
        ) {
          stolen++;
          if (!e.id) seat0++;
        }
      }
    }
    g.events.length = 0;
  }
  rows.push({
    seed,
    hit,
    take,
    score,
    duration: g.clock,
    drops,
    swaps,
    stolen,
    seat0,
    deaths,
    winner: g.winner,
    points: [...g.score],
  });
  g.dispose();
}
const median = (k: "hit" | "take" | "score" | "duration") => {
  const a = rows
    .map((x) => x[k])
    .filter(Boolean)
    .sort((a, b) => a - b);
  return a.length
    ? +((a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2).toFixed(2)
    : null;
};
console.log(
  JSON.stringify(
    {
      summary: {
        n: rows.length,
        hit: median("hit"),
        take: median("take"),
        score: median("score"),
        duration: median("duration"),
        blue: rows.filter((x) => x.winner === 0).length,
        unfinished: rows.filter((x) => x.winner < 0).length,
        noEnemyPickup: rows.filter((x) => !x.seat0).length,
      },
      rows,
    },
    null,
    2,
  ),
);
