import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const dir = "comparisons/guard/";
const credits = JSON.parse(readFileSync(dir + "credits.json", "utf8"));
function load(name, start, n) {
  const { rows, summary } = JSON.parse(
    readFileSync(dir + name + ".json", "utf8"),
  );
  assert.equal(rows.length, n);
  assert.equal(summary.unfinished, 0);
  for (const [i, r] of rows.entries()) {
    assert.equal(r.seed, start + i);
    const credit = credits[name][i];
    assert.equal(credit.seed, r.seed);
    assert.equal(credit.arms + credit.legacyPulse, r.counters);
    r.counters = credit.arms;
    r.missiles = credit.missiles;
    r.pulse = credit.legacyPulse;
    assert.equal(r.pursuit.length, r.inserts);
    for (const e of r.pursuit) {
      const x = e.exposure;
      assert.ok(x && x.ended >= 0 && x.ended <= 4);
      assert.equal(x.sources.length, new Set(x.sources).size);
      if (x.death != null) assert.ok(x.death < 4 && x.sources.length > 0);
      if (e.death < 4) assert.equal(x.death, e.death);
      if (x.evade != null) assert.ok(x.evade < 4 && x.sources.length >= 2);
    }
  }
  return rows;
}
function summarize(rows) {
  const all = rows.flatMap((r) => r.pursuit),
    ex = all.map((e) => e.exposure);
  const scale = (fn) => rows.filter(fn).length,
    count = (fn) => ex.filter(fn).length;
  const sum = (key) => rows.reduce((a, r) => a + r[key], 0);
  const times = rows.map((r) => r.duration).sort((a, b) => a - b);
  return {
    n: rows.length,
    blue: scale((r) => !r.winner),
    sweeps: scale((r) => r.points.includes(0)),
    fifth: scale((r) => r.goals.length === 5),
    short: scale((r) => r.duration < 180),
    long: scale((r) => r.duration > 360),
    median: +(
      (times[rows.length / 2] + times[rows.length / 2 - 1]) /
      2
    ).toFixed(2),
    first: scale((r) => r.winner === r.goals[0]),
    steals: sum("steals"),
    forced: sum("forced"),
    counters: sum("counters"),
    pulse: sum("pulse"),
    missiles: rows[0].missiles == null ? null : sum("missiles"),
    counterRate: +((sum("counters") * 60) / sum("duration")).toFixed(3),
    deaths: sum("deaths"),
    early: sum("spawnKills"),
    total: all.length,
    old: all.filter((e) => e.death < 4).length,
    full: count((x) => x.death != null),
    multiple: count((x) => x.death != null && x.sources.length >= 2),
    evade: count((x) => x.evade != null),
    recovery: count((x) => x.recovered != null),
    miss: all.filter((e) => e.score != null && e.fire == null).length,
  };
}
function compact(r) {
  const rows = r.pursuit.map((e) => {
    const x = e.exposure;
    return [
      e.at,
      e.id,
      x.released,
      x.firstDamage,
      x.evade,
      x.death,
      x.recovered,
      x.sources.length,
      x.ended,
    ];
  });
  return { score: r.points, time: r.duration, rows };
}
const a = load("before", 26500, 150),
  b = load("after", 26500, 150),
  c = load("check3", 38800, 200),
  d = load("check4", 38800, 200);
const pairs = [...a, ...c].map((r, i) => {
  const t = i < a.length ? b[i] : d[i - a.length];
  return {
    seed: r.seed,
    prev: compact(r),
    now: compact(t),
    type: (r.points.includes(0) ? 2 : 0) + (t.points.includes(0) ? 1 : 0),
  };
});
const series = [a, b, c, d, [...a, ...c], [...b, ...d]].map(summarize);
const changes = [0, 1, 2, 3].map(
  (t) => pairs.filter((r) => r.type === t).length,
);
console.table(series);
console.log({ changes });
writeFileSync(dir + "stats.json", JSON.stringify({ series, changes }, null, 2));
writeFileSync(
  dir + "replays.js",
  "window.guard=" + JSON.stringify({ series, changes, pairs }) + ";\n",
);
