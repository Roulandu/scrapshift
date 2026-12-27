const results = process.env.DRIVE_RESULTS || "comparisons/rally/";
import { chromium } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window);
    let at = performance.now();
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        at = Math.max(t, at + 240);
        cb(at);
      });
    const audio = (window.voiceTest = { active: 0, max: 0, played: 0 });
    const start = AudioScheduledSourceNode.prototype.start;
    for (const c of [OscillatorNode, AudioBufferSourceNode]) {
      const original = c.prototype.start || start;
      c.prototype.start = function (...args) {
        original.apply(this, args);
        audio.max = Math.max(audio.max, ++audio.active);
        audio.played++;
        this.addEventListener("ended", () => audio.active--, { once: true });
      };
    }
    const draw = CanvasRenderingContext2D.prototype.fillText;
    let offer = false;
    const reset = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === "hud") offer = false;
      return reset.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.fillText = function (t, ...args) {
      if (this.canvas.id === "hud") {
        if (String(t).includes("装到左臂")) offer = true;
        if (t === "机甲损毁" && offer) window.overlap = true;
      }
      return draw.call(this, t, ...args);
    };
  });
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]:visible')
      .first()
      .click();
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await p.waitForSelector("#home:not([inert])");
  await click("operations");
  await click("mode-1");
  await click("back");
  await click("play");
  await p.waitForSelector("#overlay .panel [data-do=play]", {
    timeout: 120000,
  });
  await p.waitForTimeout(1750);
  const counters = await p.evaluate(() => window.voiceTest);
  assert.ok(
    counters.played > 100 && counters.max <= 105 && counters.active <= 8,
    JSON.stringify(counters),
  );
  assert.ok(!(await p.evaluate(() => window.overlap)));
  await p.screenshot({ path: results + "debrief.jpg", quality: 94 });
  const file = p.waitForEvent("download");
  await click("telemetry");
  const data = JSON.parse(readFileSync(await (await file).path(), "utf8"));
  assert.equal(data.mode, 1);
  assert.equal(
    data.stats.deaths,
    data.events.filter((e) => e.type === "boom" && e.reason && e.source !== 0)
      .length,
  );
  assert.ok(data.score.includes(18));
  await click("play");
  await p.waitForSelector("#hud:visible");
  assert.deepEqual(errors, []);
  console.log(
    "Clash result, death reasons, local JSON, restart, audio budget and cleanup",
    data.score,
    data.stats.deaths,
    counters,
  );
} finally {
  await browser.close();
}
