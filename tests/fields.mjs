import { chromium, trigger } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const gpu = process.argv.includes("gpu"),
  all = process.argv.includes("all");
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-webgpu"],
});
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }),
  errors = [];
p.on("pageerror", (e) => {
  if (errors.length < 6) {
    console.log(e.message.slice(0, 270));
    errors.push(e.message);
  }
});
p.on("console", (m) => {
  if (m.text().includes("Babylon.js v")) console.log(m.text());
  if (m.type() === "error" && errors.length < 8) {
    errors.push(m.text().slice(0, 200));
    console.log(m.text().slice(0, 240));
  }
});
await p.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
p.setDefaultTimeout(14000);
const click = (id) =>
  p
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .click();
const snap = async (name) => {
  if (!gpu)
    await p.screenshot({ path: "comparisons/" + name + ".jpg", quality: 94 });
};
try {
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await p.waitForTimeout(450);
  await snap("home");
  await click("settings");
  await p.selectOption("[data-key=quality]", "2");
  if (gpu) await p.selectOption("[data-key=gpu]", "1");
  await click("back");
  const jobs = all
    ? Array.from({ length: 20 }, (_, i) => [Math.floor(i / 5), i % 5])
    : [
        [1, 2],
        [2, 4],
        [3, 3],
        [0, 1],
        [3, 0],
      ];
  for (const [field, mode] of jobs) {
    await click("operations");
    await click("field-" + field);
    await click("mode-" + mode);
    assert.equal(await p.locator(".terrain[aria-pressed=true]").count(), 1);
    if (field === 2 && mode === 4) await snap("deploy");
    await p.locator("#overlay [data-do=play]").click();
    await p.waitForSelector("#hud:visible");
    await p.waitForTimeout(all ? 580 : 1610);
    if (!all || [2, 4, 3, 1][field] === mode)
      await snap("map-" + field + "-" + mode);
    console.log(
      field,
      mode,
      "deployed",
      await p.locator("#location").textContent(),
    );
    await trigger(p, true);
    await p.waitForTimeout(230);
    await trigger(p, false);
    await p.keyboard.press("Escape");
    await click("home");
    if (errors.length) break;
  }
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await p.waitForTimeout(1230);
  await snap("forge");
  await p.locator("#world").dispatchEvent("wheel", { deltaY: -610 });
  await p.waitForTimeout(230);
  await snap("closeup");
  await click("back");
  await p.reload({ waitUntil: "networkidle" });
  await click("operations");
  assert.equal(
    await p.locator(".terrain[aria-pressed=true]").getAttribute("data-do"),
    "field-" + jobs.at(-1)[0],
  );
  assert.equal(
    await p.locator(".modes [aria-pressed=true]").getAttribute("data-do"),
    "mode-" + jobs.at(-1)[1],
  );
  assert.deepEqual(errors, []);
  console.log("all passed");
} finally {
  await b.close();
}
