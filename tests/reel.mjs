import { trigger } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { openCapture, startRecording } from "./reel-capture.mjs";
const { b, page, click, sleep } = await openCapture("first");
try {
  await page.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await click("settings");
  await page.selectOption("[data-key=quality]", "2");
  await click("back");
  await click("garage");
  await page.waitForSelector("#overlay.garage");
  await sleep(1550);
  await startRecording(page);
  await sleep(300);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let u = 0,
          v = 0,
          zoom = 0;
        const t0 = performance.now();
        function orbit(t) {
          const p = Math.min(1, (t - t0) / 4500);
          const x = Math.round(-432 * (0.5 - 0.5 * Math.cos(p * Math.PI)));
          const y = Math.round(110 * Math.sin(p * Math.PI));
          const z = Math.round(300 * Math.sin(p * Math.PI));
          const c = document.querySelector("#world");
          c.dispatchEvent(
            new MouseEvent("mousemove", {
              buttons: 1,
              bubbles: true,
              movementX: x - u,
              movementY: y - v,
            }),
          );
          c.dispatchEvent(new WheelEvent("wheel", { deltaY: zoom - z }));
          u = x;
          v = y;
          zoom = z;
          if (p < 1) requestAnimationFrame(orbit);
          else resolve();
        }
        requestAnimationFrame(orbit);
      }),
  );
  await page.evaluate(() => rec.pause());
  await click("preset-1");
  await click("tab-1");
  await click("scheme-2");
  await click("tab-4");
  await click("shoulder-2");
  await click("helmet-2");
  await click("detail");
  await sleep(380);
  await page.evaluate(() => rec.resume());
  await sleep(1600);
  await page.evaluate(() => rec.pause());
  await click("practice");
  await page.waitForSelector("#hud:visible");
  await sleep(670);
  await page.keyboard.down("ControlLeft");
  await sleep(190);
  await page.evaluate(() => rec.resume());
  await trigger(page, true);
  await sleep(1580);
  await trigger(page, false);
  await page.keyboard.up("ControlLeft");
  await sleep(520);
  await page.evaluate(() => rec.pause());
  await page.keyboard.press("b");
  await page.waitForSelector("#overlay.garage");
  await click("preset-0");
  await click("back");
  for (const [field, mode] of [
    [0, 1],
    [1, 2],
    [3, 3],
    [2, 4],
  ]) {
    if (field === 3) {
      await click("garage");
      await page.waitForSelector("#overlay.garage");
      await click("preset-1");
      await click("back");
    }
    await click("operations");
    await click("field-" + field);
    await click("mode-" + mode);
    await page.locator("#overlay [data-do=play]").click();
    await page.waitForSelector("#hud:visible");
    await sleep(1100);
    console.log("recording", field, mode);
    await page.evaluate(() => rec.resume());
    const keyboard = page.keyboard;
    await keyboard.down("w");
    await sleep(350);
    if (field === 3) await keyboard.press("Space");
    if (field === 0 || field === 3) await keyboard.press("Shift");
    await sleep(500);
    if (field === 3) await keyboard.press("q");
    await sleep(360);
    await trigger(page, true);
    await sleep(730);
    await keyboard.up("w");
    if (field === 2) await keyboard.down("ControlLeft");
    await sleep(field === 2 ? 1350 : 650);
    await trigger(page, false);
    await keyboard.up("ControlLeft");
    await sleep(330);
    await page.evaluate(() => rec.pause());
    await keyboard.press("Escape");
    await click("home");
  }
  const data = await page.evaluate(() => {
    rec.stop();
    return ready;
  });
  writeFileSync("comparisons/action.webm", Buffer.from(data, "base64"));
  console.log("bytes", data.length * 0.75);
} finally {
  await b.close();
}
