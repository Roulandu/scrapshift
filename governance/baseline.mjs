import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { filesAt, git } from "./history.mjs";
import { save, out } from "./runner.mjs";

// Import only the already integrated implementation, with its own policy data.
// Analyze the candidate after restoring the working directory.
async function loadBaseline(ref) {
  const home = process.cwd(),
    temp = fs.mkdtempSync(path.resolve(".qa", "accepted-"));
  try {
    fs.mkdirSync(path.join(temp, "governance"));
    for (const file of [
      "graph.mjs",
      "policy.mjs",
      "modules.json",
      "rules.json",
      "debt.json",
    ]) {
      const target = path.join(temp, "governance", file);
      fs.writeFileSync(target, git("show", ref + ":governance/" + file) + "\n");
    }
    process.chdir(temp);
    return await import(
      pathToFileURL(path.join(temp, "governance/graph.mjs")).href
    );
  } finally {
    process.chdir(home);
    fs.rmSync(temp, { force: true, recursive: true });
  }
}
export async function comparePolicy(ctx, plan, delta) {
  const ref = ctx.meta.base;
  if (!delta.length || !filesAt(ref).includes("governance/graph.mjs")) return;
  const prev = await loadBaseline(ref);
  const debt = JSON.parse(git("show", ref + ":governance/debt.json"));
  const oldGraph = prev.graph(ctx.files);
  const selected = prev.impact(ctx.changes, [oldGraph]);
  const report = await prev.quality(ctx.files, oldGraph, debt);
  const missing = selected.tasks.filter((t) => !plan.tasks.includes(t));
  const changes = [...report.worse, ...missing];
  save(out + "/baseline.json", {
    ref,
    delta,
    changes,
    selected,
    removed: report.removed,
  });
  // A change to the rules never silently discards a check in the same delivery.
  assert(!missing.length, "现行基线仍要求 " + missing.join(","));
  return changes;
}
