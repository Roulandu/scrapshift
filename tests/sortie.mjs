const results = process.env.DRIVE_RESULTS || "comparisons/rally/";
import { chromium, trigger } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await b.newPage({ viewport: { width: 1440, height: 810 } });
page.on("pageerror", (e) => console.log(e.message));
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...opt) {
    if (dest === this.context.destination) {
      window.tap = this.context.createMediaStreamDestination();
      connect.call(this, window.tap);
    }
    return connect.call(this, dest, ...opt);
  };
});
const click = (id) =>
  page
    .locator('[data-do="' + id + '"]:visible')
    .last()
    .click();
const sleep = (n) => page.waitForTimeout(n);
page.setDefaultTimeout(16000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const snap = (name) =>
  page.screenshot({ path: results + name + ".jpg", quality: 93 });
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
  await page.evaluate(() => {
    const output = document.createElement("canvas");
    output.width = 1440;
    output.height = 810;
    const ctx = output.getContext("2d", { alpha: false });
    const stream = output.captureStream(30);
    stream.addTrack(tap.stream.getAudioTracks()[0]);
    const world = document.getElementById("world"),
      hud = document.getElementById("hud");
    const chunks = [];
    window.rec = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8,opus",
      videoBitsPerSecond: 8500000,
    });
    window.ready = new Promise((resolve) => {
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(",")[1]);
        r.readAsDataURL(new Blob(chunks));
      };
    });
    function copy() {
      if (rec.state !== "paused") {
        ctx.drawImage(world, 0, 0, 1440, 810);
        if (!document.querySelector("#overlay.garage"))
          ctx.drawImage(hud, 0, 0, 1440, 810);
      }
      requestAnimationFrame(copy);
    }
    requestAnimationFrame(copy);
    rec.start();
  });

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
