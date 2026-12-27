import { chromium, trigger } from "./headless.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  p.on("pageerror", (e) => {
    if (errors.length < 10) errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error" && errors.length < 10)
      errors.push(m.text().slice(0, 200));
  });
  p.on("request", (r) => {
    if (
      !r.url().startsWith("file:") &&
      !r.url().startsWith("http://127.0.0.1") &&
      !r.url().startsWith("data:") &&
      !r.url().startsWith("blob:")
    )
      console.log("external", r.url().slice(0, 90));
  });
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:4173/", {
    waitUntil: "networkidle",
  });
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  const shot = (name) =>
    p.screenshot({ path: ".qa/" + name + ".jpg", quality: 86 });
  await click("guide");
  await click("back");
  await click("settings");
  await p.selectOption("select[data-key=quality]", "2");
  await click("back");
  await click("play");
  await p.waitForSelector("#home[hidden]", { state: "attached" });
  await p.waitForTimeout(1300);
  await shot("production");
  const gpu = await p.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    return gl?.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
  });
  console.log(gpu);
  await trigger(p, true);
  console.log(
    "average fps (5s)",
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now();
          let n = 0;
          function sample(now) {
            n++;
            if (now - start < 5000) requestAnimationFrame(sample);
            else resolve(((1000 * n) / (now - start)).toFixed(1));
          }
          requestAnimationFrame(sample);
        }),
    ),
  );
  await trigger(p, false);
  await p.keyboard.press("Escape");
  await click("settings");
  await p.selectOption("select[data-key=quality]", "1");
  await click("back");
  await click("resume");
  await p.waitForSelector("[data-do=play]:visible", { timeout: 150000 });
  await shot("result");
  console.log(await p.locator("#overlay").innerText());
  await click("play");
  await p.waitForTimeout(1200);
  assert(await p.locator("#hud").isVisible());
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await click("home");
  await click("garage");
  await p.waitForSelector("[data-do=next-right]");
  await click("tab-3");
  assert.match(await p.locator("#overlay").innerText(), /参战 1/);
  await click("tab-0");
  await click("next-right");
  await click("back");
  await p.reload({ waitUntil: "networkidle" });
  await click("garage");
  await p.waitForSelector("[data-do=next-right]");
  await click("tab-3");
  assert.match(await p.locator("#overlay").innerText(), /参战 1/);
  console.log("errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
