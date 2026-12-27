import { chromium, trigger } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => {
    if (errors.length < 3) errors.push(e.message);
  });
  p.setDefaultTimeout(11000);
  await p.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    window.msg = [];
    CanvasRenderingContext2D.prototype.fillText = function (s, ...args) {
      if (
        this.canvas.id === "hud" &&
        typeof s === "string" &&
        /工坊试射|伤害 /.test(s)
      )
        msg.push(s);
      return draw.call(this, s, ...args);
    };
  });
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("practice");
  await p.waitForSelector("#hud:visible");
  await wait(800);
  await p.keyboard.down("ControlLeft");
  await wait(310);
  await trigger(p, true);
  await wait(810);
  await p.screenshot({
    path: (process.env.DRIVE_RESULTS || "comparisons/") + "test-range.jpg",
    quality: 96,
  });
  await wait(580);
  await trigger(p, false);
  await p.keyboard.up("ControlLeft");
  const stats = await p.evaluate(() => msg.slice(-2));
  console.log(stats);
  assert.ok(stats.some((s) => /拆除 [1-9]/.test(s)));
  await p.keyboard.press("g");
  await wait(440);
  assert.ok(await p.evaluate(() => msg.at(-2).includes("移动靶")));
  await p.keyboard.press("t");
  await wait(260);
  assert.ok(await p.evaluate(() => msg.at(-1).includes("伤害 0")));
  await p.keyboard.press("b");
  await p.waitForSelector("#overlay.garage");
  await click("tab-3");
  assert.match(
    await p.locator(".bench-body").innerText(),
    /参战 0.*胜利 0.*已回收 0/,
  );
  await click("practice");
  await p.waitForSelector("#hud:visible");
  await p.keyboard.press("Escape");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  assert.deepEqual(errors, []);
  console.log(
    "Live test range: target disarm, moving aim, reset, B, Esc and isolation passed",
  );
} finally {
  await b.close();
}
