import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const folder = "comparisons/drive/";
const get = (id) =>
  JSON.parse(readFileSync(folder + id + ".json", "utf8")).rows;
const v5 = get("baseline"),
  v6 = get("after"),
  all = get("extended");
assert.deepEqual(all.slice(0, v6.length), v6);
assert.deepEqual(
  v5.map((r) => r.seed),
  v6.map((r) => r.seed),
);
const values = all.map((r) => [
  r.seed,
  ...r.points,
  +r.duration.toFixed(2),
  +r.score.toFixed(2),
  r.seat0,
]);
writeFileSync(
  folder + "series.js",
  "window.paceRows=" + JSON.stringify(values) + ";\n",
);
for (let n = 0; n <= 2; n++) {
  const matches = all.filter((r) => Math.min(...r.points) === n);
  console.log(
    "3 vs",
    n,
    "rounds",
    matches.length,
    "short",
    matches.filter((r) => r.duration < 180).length,
  );
}
