import { existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

for (const file of ["dist/index.html", "SCRAPSHIFT.html"]) {
  if (!existsSync(file))
    throw Error(
      "Build the website and standalone HTML before testing: missing " + file,
    );
}
mkdirSync(".qa", { recursive: true });
mkdirSync("comparisons", { recursive: true });
const gpu = process.argv.includes("--gpu");
const names = [
  "pointer-isolation",
  "delivery",
  "input-export",
  "debrief",
  "preview",
  "training",
  "salvage",
  "language",
  "workbench",
  "range",
  "controls",
  "fields all",
  "browser",
  "restart",
  "gallery",
];
if (gpu)
  names.push("workbench gpu", "range gpu", "controls gpu", "fields gpu all");
if (process.argv.includes("--performance")) {
  names.push("performance");
  if (gpu) names.push("performance gpu");
}
const env = {
  ...process.env,
  GAME_URL: pathToFileURL(resolve("SCRAPSHIFT.html")).href,
};
for (const test of names) {
  const [file, ...args] = test.split(" ");
  if (!existsSync("tests/" + file + ".mjs"))
    throw Error("Missing test: " + test);
  console.log("\n▶ " + test);
  if (process.argv.includes("--list")) continue;
  const job = spawnSync(process.execPath, ["tests/" + file + ".mjs", ...args], {
    env,
    stdio: "inherit",
    timeout: file === "restart" ? 3600000 : 600000,
  });
  if (job.error) throw job.error;
  if (job.status !== 0)
    throw Error(test + " failed: " + (job.signal || job.status));
}
