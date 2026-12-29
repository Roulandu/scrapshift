import { configureGraphics, software, chromium } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(software ? 60000 : 11000);
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  const snap = (name) =>
    p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + name + ".jpg",
      quality: 94,
    });
  await p.addInitScript(() => {
    window.untranslated = new Set();
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (str, ...args) {
      if (this.canvas.id === "hud" && /[\u3400-\u9fff]/.test(str))
        untranslated.add(str);
      return draw.call(this, str, ...args);
    };
  });
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await configureGraphics(p);
  await click("language");
  await p.waitForSelector("html[lang=en] #home:not([inert])");
  await p.waitForTimeout(490);
  await snap("en-home");
  const inspect = async () => {
    const missing = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          "#overlay button,#overlay label,#overlay p,#overlay .panel",
        ),
      ).flatMap((el) =>
        el.innerText.split("\n").filter((s) => /[\u3400-\u9fff]/.test(s)),
      ),
    );
    if (missing.length) console.log("untranslated", missing.slice(0, 5));
    errors.push(...missing);
  };
  for (const id of ["guide", "settings", "operations"]) {
    await click(id);
    await inspect();
    if (id === "operations") {
      for (let i = 0; i < 5; i++) {
        await click("mode-" + i);
        await click("field-" + (i % 4));
        await inspect();
      }
      await snap("en-fields");
    }
    await click("back");
  }
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await p.waitForTimeout(870);
  await snap("en-workshop");
  for (let i = 0; i < 5; i++) {
    await click("tab-" + i);
    await inspect();
  }
  await click("play");
  await p.waitForSelector("#hud:visible");
  await p.waitForTimeout(2130);
  await snap("en-combat");
  await p.keyboard.down("Tab");
  await p.waitForTimeout(220);
  await p.keyboard.up("Tab");
  await p.keyboard.press("Escape");
  await inspect();
  await click("home");
  errors.push(...(await p.evaluate(() => Array.from(untranslated))));
  await click("language");
  await p.waitForSelector('html[lang="zh-CN"] #home:not([inert])');
  assert.deepEqual(errors, []);
  console.log(
    "Both languages, operation descriptions, settings, control guide, HUD, scoreboard and all workshop tabs passed",
  );
} finally {
  await b.close();
}
