const results = process.env.DRIVE_RESULTS || "comparisons/rally/";
import { trigger } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { openCapture, startRecording, trackCapture } from "./reel-capture.mjs";
const { b, page, click, sleep } = await openCapture();
const { errors, snap } = trackCapture(page, results);
await page.addInitScript(() => {
  const text = CanvasRenderingContext2D.prototype.fillText;
  window.phase = 0;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...args) {
    if (this.canvas.id === "hud") {
      if (s.startsWith("紧急启动")) window.phase = +s.split("/")[1].trim()[1];
      if (s.includes("电磁炮") && s.includes("右臂")) window.rail = s;
    }
    return text.call(this, s, ...args);
  };
});
const step = async (n) => {
  await page.waitForFunction((x) => window.phase === x, n, { timeout: 6300 });
  console.log("phase", n);
};
const move = (x, y = 0) =>
  page.evaluate(
    ([movementX, movementY]) =>
      document
        .querySelector("#world")
        .dispatchEvent(
          new MouseEvent("mousemove", { bubbles: true, movementX, movementY }),
        ),
    [x, y],
  );
const kb = page.keyboard;
try {
  await page.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await page.waitForSelector("#home:not([inert])");
  await sleep(450);
  await snap("home");
  await click("settings");
  await click("keys");
  await click("bind-KeyX");
  await kb.press("z");
  await click("settings");
  await page.selectOption("[data-key=quality]", "2");
  await click("back");
  await click("induction");
  await page.waitForSelector("[data-do=deploy-intro]");
  await sleep(950);
  await snap("brief");
  await click("deploy-intro");
  await step(1);
  await sleep(560);
  await snap("start");
  await startRecording(page);

  await sleep(630);
  await kb.press("z");
  await sleep(500);
  await snap("shoulder");
  await kb.press("z");
  await sleep(540);
  await kb.press("ShiftLeft");
  await step(2);
  await sleep(510);
  await kb.down("ControlLeft");
  await sleep(450);
  await trigger(page, true);
  await step(3);
  await trigger(page, false);
  await sleep(600);
  await snap("arm");
  await trigger(page, true);
  await step(4);
  await trigger(page, false);
  await sleep(420);
  await snap("drop");
  await kb.up("ControlLeft");
  await kb.down("w");
  await sleep(660);
  await kb.up("w");
  await sleep(280);
  await snap("fit");
  await kb.press("e");
  await step(5);
  await sleep(530);
  await kb.down("ControlLeft");
  await sleep(300);
  await move(200, 100);
  await trigger(page, true);
  await sleep(900);
  await snap("counter");
  await step(6);
  await trigger(page, false);
  await kb.up("ControlLeft");
  await sleep(630);
  await move(-116, -56);
  await kb.down("s");
  await page.waitForSelector("[data-do=garage]:visible", { timeout: 6800 });
  await kb.up("s");
  const data = await page.evaluate(() => {
    rec.stop();
    return ready;
  });
  writeFileSync(results + "first-sortie.webm", Buffer.from(data, "base64"));
  await snap("win");
  console.log(await page.locator("#overlay").innerText());
  await click("garage");
  await page.waitForSelector("[data-do=tab-2]");
  await click("tab-2");
  await sleep(440);
  await snap("reward");
  const reward = await page.locator(".cargo").innerText();
  if (!reward.includes("R-13") || !reward.includes("电磁炮"))
    throw Error("Missing rail: " + reward);
  console.log("Recovered", reward);
  if (errors.length) throw Error(errors.join(" / "));
} catch (e) {
  console.log(
    "error",
    errors,
    await page.evaluate(() => [window.phase, window.rail]),
  );
  await snap("failed");
  throw e;
} finally {
  await b.close();
}
