import { chromium, trigger } from "./headless.mjs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
const dir = process.env.DRIVE_RESULTS || "comparisons/return/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => {
  if (/^http/.test(r.url())) errors.push(r.url());
});
p.setDefaultTimeout(36000);
const snap = (name) => p.screenshot({ path: dir + name + ".jpg", quality: 94 });
const click = (id) =>
  p
    .locator("[data-do=" + id + "]:visible")
    .last()
    .click();
const wait = (n) => p.waitForTimeout(n);
try {
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await p.waitForSelector("#home:not([inert])");
  await click("induction");
  await p.waitForSelector("[data-do=run-brief]");
  await wait(850);
  await snap("brief");
  await click("run-brief");
  await wait(300);
  await snap("duel");
  await click("run-east");
  await p.waitForSelector("#hud:visible");
  await wait(320);
  await p.keyboard.down("ControlLeft");
  await wait(300);
  await snap("east");
  await trigger(p, true);
  await wait(1060);
  await trigger(p, false);
  await snap("sever");
  await p.keyboard.up("ControlLeft");
  await p.keyboard.press("Escape");
  await p.waitForSelector("[data-do=resume]");
  const download = p.waitForEvent("download");
  await click("telemetry");
  const data = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  console.log("East", data.stats);
  assert.equal(data.scenario, "last-run/east");
  assert.ok(data.stats.shots > 0 && data.stats.forcedDrops > 0);
  assert.deepEqual(data.score, [2, 2]);
  await click("run-east");
  await p.waitForSelector("#hud:visible");
  await p.waitForSelector("#overlay [data-do=run-west]");
  await wait(320);
  assert.match(await p.locator("#overlay").innerText(), /拦截失败/);
  await snap("defeat");
  await click("run-west");
  await p.waitForSelector("#hud:visible");
  await p.keyboard.down("ControlLeft");
  await wait(300);
  await snap("west");
  await p.keyboard.press("x");
  await wait(420);
  await snap("west-left");
  await trigger(p, true);
  await wait(1100);
  await trigger(p, false);
  await p.keyboard.up("ControlLeft");
  await p.keyboard.press("Escape");
  await p.waitForSelector("[data-do=resume]");
  const log = p.waitForEvent("download");
  await click("telemetry");
  const w = JSON.parse(readFileSync(await (await log).path(), "utf8"));
  console.log("West", w.stats);
  assert.equal(w.scenario, "last-run/west");
  assert.ok(w.stats.shots > 0 && w.stats.forcedDrops > 0);
  await click("home");
  await p.waitForSelector("#home:not([inert])");
  assert.deepEqual(errors, []);
  console.log(
    "Both live approaches, left shoulder, ejection, retry, result, restart, export and menu passed",
  );
} catch (e) {
  console.log(errors);
  await snap("problem");
  throw e;
} finally {
  await browser.close();
}
