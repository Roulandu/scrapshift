import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "comparisons/guard/";
const read = (p) => JSON.parse(readFileSync(p, "utf8")).rows;
const jobs = [
  ["after", 26500, 150],
  ["before", 26500, 150],
  ["check4", 38800, 200],
  ["check3", 38800, 200],
];
const data = {};
mkdirSync(".qa", { recursive: true });
for (const [key, start, num] of jobs) {
  const prev = key === "before" || key === "check3";
  const name = ".qa/credits-" + key + ".json";
  if (!process.argv.includes("--aggregate")) {
    const child = spawn(
      process.execPath,
      [
        "scripts/rally.mjs",
        name,
        String(start),
        String(num),
        "8",
        ...(prev ? ["--p3"] : []),
      ],
      {
        windowsHide: true,
        stdio: "inherit",
        env: { ...process.env, PURSUIT: "", EXPOSURE: "", RECOVERY: "" },
      },
    );
    const code = await new Promise((ok, fail) => {
      child.on("exit", ok);
      child.on("error", fail);
    });
    assert.equal(code, 0);
  }
  const original = read(dir + key + ".json"),
    rows = read(name);
  assert.equal(rows.length, num);
  data[key] = rows.map((r, i) => {
    const ref = original[i];
    for (const k of Object.keys(ref))
      if (k !== "counters" && k !== "pursuit")
        assert.deepEqual(r[k], ref[k], r.seed + " " + k);
    if (prev) {
      assert.equal(r.counters, ref.counters);
      assert.equal(r.podCredits, 0);
    } else {
      assert.equal(r.pulseCredits, 0);
      assert.ok(r.armCredits <= ref.counters);
    }
    return {
      seed: r.seed,
      arms: r.armCredits,
      missiles: prev ? null : r.podCredits,
      legacyPulse: ref.counters - r.armCredits,
    };
  });
  const sum = (k) => data[key].reduce((n, r) => n + r[k], 0);
  console.log(
    "Confirmed",
    key,
    "arm kills",
    sum("arms"),
    "pods",
    prev ? "not tracked" : sum("missiles"),
    "false pulse",
    sum("legacyPulse"),
  );
}
writeFileSync(dir + "credits.json", JSON.stringify(data, null, 2));
