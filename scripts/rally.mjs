import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import assert from "node:assert/strict";
const [out, from = "830", amount = "100", workers = "6"] =
  process.argv.slice(2);
const a = Number(from),
  n = Number(amount),
  jobs = Math.min(Number(workers), n);
assert.ok(
  out &&
    Number.isSafeInteger(a) &&
    Number.isSafeInteger(n) &&
    Number.isSafeInteger(jobs) &&
    n > 0 &&
    jobs > 0,
);
let workerFile = "tests/rally.ts";
if (process.argv.some((k) => ["--previous", "--p2", "--p3"].includes(k))) {
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8", windowsHide: true });
  const ref = process.argv.includes("--p3")
    ? "v6.0.0-preview.3"
    : process.argv.includes("--p2")
      ? "v6.0.0-preview.2"
      : "v6.0.0-preview.1";
  mkdirSync(".qa", { recursive: true });
  const base = mkdtempSync(".qa/rally-prev-");
  for (const file of git(
    "ls-tree",
    "-r",
    "--name-only",
    ref,
    "--",
    "src",
  ).split(/\r?\n/)) {
    if (!/^src\/[A-Za-z0-9_./-]+\.ts$/.test(file) || file.includes(".."))
      continue;
    mkdirSync(dirname(base + "/" + file), { recursive: true });
    writeFileSync(base + "/" + file, git("show", ref + ":" + file));
  }
  writeFileSync(
    base + "/pursuit.ts",
    readFileSync("tests/pursuit.ts", "utf8").replaceAll('"../src/', '"./src/'),
  );
  writeFileSync(
    base + "/recovery.ts",
    readFileSync("tests/recovery.ts", "utf8").replaceAll('"../src/', '"./src/'),
  );
  workerFile = base + "/rally.ts";
  writeFileSync(
    workerFile,
    readFileSync("tests/rally.ts", "utf8").replaceAll('"../src/', '"./src/'),
  );
}
const worker = (lo, hi) =>
  new Promise((ok, fail) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", workerFile, String(lo), String(hi)],
      { stdio: ["ignore", "pipe", "inherit"], windowsHide: true },
    );
    let data = "";
    child.stdout.on("data", (b) => {
      data += b;
    });
    child.once("error", fail);
    child.once("close", (code) => {
      if (code !== 0) return fail(Error("worker " + lo + " failed"));
      try {
        ok(data.trim().split(/\r?\n/).map(JSON.parse));
      } catch (e) {
        fail(e);
      }
    });
  });
const rows = (
  await Promise.all(
    Array.from({ length: jobs }, (_, i) =>
      worker(
        a + Math.floor((n * i) / jobs),
        a + Math.floor((n * (i + 1)) / jobs),
      ),
    ),
  )
).flat();
assert.equal(rows.length, n);
assert.ok(rows.every((r, i) => r.seed === a + i));
const count = (fn) => rows.filter(fn).length;
const sum = (fn) => rows.reduce((s, r) => s + fn(r), 0);
const med = (fn) => {
  const t = rows
    .map(fn)
    .filter(Boolean)
    .sort((a, b) => a - b);
  return +((t[(t.length - 1) >> 1] + t[t.length >> 1]) / 2).toFixed(2);
};
const summary = {
  n,
  blue: count((r) => r.winner === 0),
  unfinished: count((r) => r.winner < 0),
  sweeps: count((r) => r.goals.length === 3 && r.points.includes(0)),
  deciders: count((r) => r.goals.length === 5),
  short: count((r) => r.duration < 180),
  long: count((r) => r.duration > 360),
  firstWins: count((r) => r.winner === r.goals[0]),
  twoDown: count((r) => r.goals[0] === r.goals[1]),
  rallies: count((r) => r.goals[0] === r.goals[1] && r.goals[2] !== r.goals[0]),
  hit: med((r) => r.hit),
  take: med((r) => r.take),
  score: med((r) => r.times[0]),
  duration: med((r) => r.duration),
  inserts: sum((r) => r.inserts),
  forced: sum((r) => r.forced),
  deaths: sum((r) => r.deaths),
  spawnKills: sum((r) => r.spawnKills),
  steals: sum((r) => r.steals),
  stolen: sum((r) => r.stolen),
  counters: sum((r) => r.counters),
};
console.log(summary);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ summary, rows }, null, 2));
