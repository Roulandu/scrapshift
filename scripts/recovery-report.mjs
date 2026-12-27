// Compare a same-seed recovery replay with the archived full match, including score times.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const dir = "comparisons/guard/";
const [oldFile, newFile] = process.argv.slice(2);
const load = (file) => JSON.parse(readFileSync(file, "utf8")).rows;
const sum = (target, row) => {
  for (const [key, value] of Object.entries(row))
    target[key] = (target[key] || 0) + value;
};
function report(sample, reference) {
  const rows = load(sample),
    ref = load(dir + reference + ".json"),
    weapons = {},
    total = {};
  assert.equal(rows.length, 50);
  for (const [i, r] of rows.entries()) {
    for (const key of [
      "seed",
      "points",
      "times",
      "goals",
      "deaths",
      "stolen",
      "inserts",
      "forced",
      "duration",
    ])
      assert.deepEqual(r[key], ref[i][key], key + " " + r.seed);
    let count = 0;
    for (const [name, stats] of Object.entries(r.recovery.stats)) {
      assert.ok(
        stats.drops >= stats.inReach &&
          stats.inReach >= stats.installed &&
          stats.installed >= stats.fired &&
          stats.fired >= stats.hit &&
          stats.hit >= stats.hitOwner,
      );
      assert.ok(
        stats.selected === stats.installed && stats.broken >= stats.fromBreak,
      );
      sum((weapons[name] ??= {}), stats);
      sum(total, stats);
      count += stats.revenge;
    }
    const extra = r.recovery.exceptions;
    for (const item of extra)
      assert.ok(
        reference === "before"
          ? item.fired === "pulse" && item.installed === "shield"
          : item.fired === "pod",
      );
    assert.equal(count + extra.length, r.counters);
    r.recovery.nonArmEvents = extra.map(({ at, pilot, victim, fired }) => ({
      at,
      pilot,
      victim,
      fired,
    }));
    delete r.recovery.exceptions;
  }
  return {
    total,
    weapons,
    rows: rows.map((r) => ({ seed: r.seed, recovery: r.recovery })),
  };
}
const data = {
  before: report(oldFile, "before"),
  after: report(newFile, "after"),
};
console.log(data.before.total, data.after.total);
console.table(data.before.weapons);
console.table(data.after.weapons);
writeFileSync(dir + "recovery.json", JSON.stringify(data, null, 2));
