import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const dir = "comparisons/return/";
function read(file, seed, n) {
  const { rows, summary: s } = JSON.parse(
    readFileSync(dir + file + ".json", "utf8"),
  );
  assert.equal(rows.length, n);
  assert.ok(
    rows.every(
      (r, i) =>
        r.seed === seed + i && r.winner >= 0 && r.pursuit.length === r.inserts,
    ),
  );
  assert.equal(
    s.sweeps,
    rows.filter((r) => r.points.includes(0) && r.goals.length === 3).length,
  );
  const entries = rows.flatMap((r) => r.pursuit);
  assert.equal(s.inserts, entries.length);
  const rate = (f) =>
    +((100 * entries.filter(f).length) / entries.length).toFixed(1);
  const stat = {
    ...s,
    sight: rate((e) => e.seen <= 2),
    fire: rate((e) => e.fire <= 2),
    contact: rate((e) => e.hit != null),
    miss: rate((e) => e.score != null && e.fire == null),
    early: rate((e) => e.death < 4),
  };
  console.log(
    file,
    stat.sweeps,
    stat.deciders,
    stat.inserts,
    stat.sight,
    stat.fire,
    stat.contact,
    stat.miss,
    stat.early,
  );
  return { stat, rows };
}
function compare(a, b, seed, n) {
  const before = read(a, seed, n),
    after = read(b, seed, n);
  const compact = (r) => ({
    pts: r.points,
    secs: r.duration,
    goals: r.goals,
    t: r.times,
    ins: r.inserts,
    early: r.pursuit.filter((e) => e.death < 4).length,
    miss: r.pursuit.filter((e) => e.score != null && e.fire == null).length,
  });
  const rows = before.rows.map((r, i) => {
    const v = after.rows[i],
      was = r.points.includes(0),
      now = v.points.includes(0);
    return {
      seed: r.seed,
      change: was ? (now ? "both" : "saved") : now ? "new" : "none",
      a: compact(r),
      b: compact(v),
    };
  });
  console.log(
    Object.fromEntries(
      ["both", "saved", "new", "none"].map((x) => [
        x,
        rows.filter((r) => r.change === x).length,
      ]),
    ),
  );
  return { a: before.stat, b: after.stat, rows };
}
const pairs = [
  compare("before", "after", 13000, 150),
  compare("tune2", "tune3", 830, 100),
];
writeFileSync(
  dir + "evidence.js",
  "window.samples=" + JSON.stringify(pairs) + ";\n",
);
