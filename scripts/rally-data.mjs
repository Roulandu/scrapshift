import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const path = "comparisons/rally/";
const groups = [];
for (const [prefix, start, n] of [
  ["", 830, 100],
  ["holdout-", 4200, 150],
  ["replication-", 10000, 200],
]) {
  const [before, after] = [1, 2].map((v) =>
    JSON.parse(readFileSync(path + prefix + "preview" + v + ".json", "utf8")),
  );
  for (const { rows, summary } of [before, after]) {
    assert.equal(rows.length, n);
    assert.equal(summary.unfinished, 0);
    assert.equal(
      summary.sweeps,
      rows.filter((r) => r.points.includes(0)).length,
    );
    assert.equal(summary.short, rows.filter((r) => r.duration < 180).length);
    assert.equal(
      summary.deciders,
      rows.filter((r) => r.goals.length === 5).length,
    );
    rows.forEach((r, i) => {
      assert.equal(r.seed, start + i);
      assert.equal(r.points[r.winner], 3);
      assert.equal(r.goals.length, r.times.length);
      assert.equal(r.times.at(-1), r.duration);
      assert.equal(r.goals.filter((k) => !k).length, r.points[0]);
    });
  }
  if (start === 4200) {
    const trace = JSON.parse(
      readFileSync(path + "turning-points.json", "utf8"),
    );
    for (const { seed, rows } of trace) {
      const game = after.rows[seed - start];
      assert.deepEqual(
        rows.map((r) => r.at),
        game.times,
      );
      assert.deepEqual(
        rows.map((r) => r.team),
        game.goals,
      );
      assert.equal(
        rows.reduce((sum, p) => sum + p.deployed[0] + p.deployed[1], 0),
        game.inserts,
      );
    }
  }
  const pick = ({
    goals,
    times,
    deaths,
    spawnKills,
    counters,
    inserts,
    forced,
  }) => ({ goals, times, deaths, spawnKills, counters, inserts, forced });
  groups.push(
    after.rows.map((r, i) => [r.seed, pick(before.rows[i]), pick(r)]),
  );
}
writeFileSync(
  path + "runs.js",
  "window.groups=" + JSON.stringify(groups) + ";\n",
);
console.log("Verified", groups.flat().length, "pairs");
