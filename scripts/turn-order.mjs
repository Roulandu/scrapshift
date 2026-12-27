import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "comparisons/guard/";
const base = JSON.parse(readFileSync(dir + "check4.json", "utf8")).rows;
assert.equal(base.length, 200);
const runs = base.map((r) => [
  { winner: r.winner, first: r.goals[0], score: r.points, seconds: r.duration },
]);
let finished = 0;
const jobs = 7;
await Promise.all(
  Array.from(
    { length: jobs },
    (_, w) =>
      new Promise((resolve, reject) => {
        const start = 38800 + Math.floor((w * 200) / jobs),
          end = 38800 + Math.floor(((w + 1) * 200) / jobs);
        const child = spawn(
          process.execPath,
          [
            "--import",
            "tsx",
            "tests/turn-order.ts",
            String(start),
            String(end),
          ],
          { stdio: ["ignore", "pipe", "inherit"], windowsHide: true },
        );
        let buf = "";
        child.stdout.on("data", (data) => {
          buf += data;
          const lines = buf.split("\n");
          buf = lines.pop();
          for (const line of lines) {
            const { seed, flags, ...result } = JSON.parse(line);
            const row = runs[seed - 38800];
            if (!flags) assert.deepEqual(result, row[0]);
            else {
              row[flags] = result;
              if (++finished % 50 === 0) console.log(finished, "/ 600");
            }
          }
        });
        child.on("error", reject);
        child.on("close", (code) =>
          code ? reject(new Error("worker exit " + code)) : resolve(),
        );
      }),
  ),
);
assert.equal(finished, 600);
const summary = ["standard", "decisions", "actions", "both"].map(
  (variant, i) => {
    const count = (f) => runs.filter((r) => f(r[i], r[0])).length;
    return {
      variant,
      blue: count((r) => r.winner === 0),
      firstBlue: count((r) => r.first === 0),
      sweeps: count((r) => r.score.includes(0)),
      fifth: count((r) => r.score.includes(2)),
      blueToRed: count((r, b) => r.winner === 1 && b.winner === 0),
      redToBlue: count((r, b) => r.winner === 0 && b.winner === 1),
    };
  },
);
console.table(summary);
writeFileSync(
  dir + "turn-order.json",
  JSON.stringify({ start: 38800, summary, runs }, null, 2),
);
