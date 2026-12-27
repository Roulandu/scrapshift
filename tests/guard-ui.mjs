import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const results = process.env.DRIVE_RESULTS || "comparisons/guard/";
import { chromium } from "./headless.mjs";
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

mkdirSync(results, { recursive: true });
await page.addInitScript(() => {
  const text = CanvasRenderingContext2D.prototype.fillText;
  window.log = [];
  CanvasRenderingContext2D.prototype.fillText = function (s, ...args) {
    if (this.canvas.id === "hud" && /急闪|被电磁炮命中|固定靶|移动靶/.test(s))
      window.log.push(s);
    return text.call(this, s, ...args);
  };
});
page.on("request", (r) => {
  if (/^http/.test(r.url())) errors.push(r.url());
});
const kb = page.keyboard;
const until = (s) =>
  page.waitForFunction((s) => window.log.some((x) => x.includes(s)), s, {
    timeout: 6400,
  });
const reset = async (k) => {
  await page.evaluate(() => (window.log = []));
  await kb.press(k);
};
try {
  await page.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await click("garage");
  await page.waitForSelector("#overlay.garage");
  await click("practice");
  await until("固定靶");
  await sleep(550);
  await reset("g");
  await until("移动靶");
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

  await reset("g");
  await until("遭到集火");
  await snap("crossfire");
  await until("被电磁炮命中  2 / 2");
  await sleep(1100);
  await snap("impact");
  for (const [dir, name] of [
    ["a", "left"],
    ["d", "right"],
  ]) {
    await reset("t");
    await until("遭到集火");
    await sleep(200);
    await kb.down(dir);
    await kb.press("ShiftLeft");
    await kb.up(dir);
    await until("已急闪");
    await snap("dash-" + name);
    await until("急闪成功");
    await sleep(800);
    await snap("clear-" + name);
  }
  await sleep(650);
  const data = await page.evaluate(() => {
    rec.stop();
    return ready;
  });
  writeFileSync(results + "crossfire.webm", Buffer.from(data, "base64"));
  await kb.press("Escape");
  await page.waitForSelector("[data-do=resume]");
  const dl = page.waitForEvent("download");
  await click("telemetry");
  const stats = JSON.parse(readFileSync(await (await dl).path(), "utf8"));
  assert.equal(stats.stats.crossfires, 1);
  assert.equal(stats.stats.evades, 1);
  assert.equal(stats.scenario, "range/crossfire");
  writeFileSync(results + "evade.json", JSON.stringify(stats, null, 2));
  await click("resume");
  await reset("g");
  await until("固定靶");
  await kb.press("b");
  await page.waitForSelector("#overlay.garage");
  await click("tab-3");
  assert.match(
    await page.locator(".bench-body").innerText(),
    /参战 0.*胜利 0.*已回收 0/,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Stationary hit twice, both directions evaded, audio/video, G/T/B, telemetry and workshop isolation passed",
  );
} catch (e) {
  console.log(await page.evaluate(() => window.log.slice(-8)), errors);
  await snap("problem");
  throw e;
} finally {
  await b.close();
}
