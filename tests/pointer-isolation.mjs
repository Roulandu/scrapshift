import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { configureGraphics, software, chromium, trigger } from "./headless.mjs";
import { readdirSync, readFileSync } from "node:fs";
for (const t of readdirSync("tests").filter(
  (t) =>
    t.endsWith(".mjs") && t !== "headless.mjs" && t !== "pointer-isolation.mjs",
)) {
  const src = readFileSync("tests/" + t, "utf8");
  assert.doesNotMatch(
    src,
    /from ["']playwright["']|\.bringToFront\(|\.mouse[.[]/,
    t,
  );
}
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 810 } });
  for (let i = 0; i < 2; i++) {
    const page = await ctx.newPage();
    await page.goto(
      "data:text/html," +
        encodeURIComponent(
          '<canvas id="world"></canvas><script>window.early=window.__scrapshiftVirtualPointer?.()</script>',
        ),
    );
    for (let j = 0; j < 2; j++) {
      assert.deepEqual(
        await page.evaluate(async () => {
          if (!window.early || !window.__scrapshiftVirtualPointer?.())
            throw Error("Init script failed");
          const canvas = document.querySelector("canvas");
          if (
            canvas.requestPointerLock !== Element.prototype.requestPointerLock
          )
            throw Error("Unexpected method");
          let events = 0;
          document.onpointerlockchange = () => events++;
          await canvas.requestPointerLock();
          const captured = document.pointerLockElement === canvas;
          document.exitPointerLock();
          await Promise.resolve();
          return [captured, document.pointerLockElement === null, events];
        }),
        [true, true, 2],
      );
      await trigger(page, true);
      await trigger(page, false);
      if (!j) await page.reload();
    }
  }
  console.log(
    "Test-only capture/release installed before page scripts on two pages and reloads. No native pointer lock.",
  );

  const game = await b.newPage({ viewport: { width: 1440, height: 810 } });
  const errors = [];
  game.on("pageerror", (e) => errors.push(e.message));
  await game.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.id === "hud" && x === -1 && w === 2 && h === 9)
        window.reticle = y;
      return fill.call(this, x, y, w, h);
    };
  });
  await game.goto(pathToFileURL("SCRAPSHIFT.html").href);
  if (software) await configureGraphics(game);
  await game.waitForSelector("#home:not([inert])");
  await game.evaluate(() => {
    if (!window.__scrapshiftVirtualPointer?.()) throw Error("Unprotected game");
    document.querySelector("#home [data-do=play]").click();
  });
  await game.waitForFunction(
    () =>
      window.reticle >= 8 &&
      document.pointerLockElement === document.querySelector("#world"),
  );
  await trigger(game, true);
  await game.waitForFunction(() => window.reticle > 11);
  await trigger(game, false);
  await game.evaluate(() =>
    window.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }),
    ),
  );
  await game.waitForSelector("[data-do=resume]:visible");
  assert.equal(
    await game.evaluate(() => document.pointerLockElement === null),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Offline game: virtual capture, synthetic fire, recoil, pause and release OK",
  );
} finally {
  await b.close();
}
