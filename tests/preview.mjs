import { chromium } from "./headless.mjs";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(10000);
  await p.goto(pathToFileURL(resolve("comparisons/drive/index.html")).href);
  for (const a of await p
    .locator("a")
    .evaluateAll((as) => as.map((a) => a.href)))
    assert.ok(existsSync(fileURLToPath(a)), a);
  for (const shot of ["garage", "combat"]) {
    await p.locator('[data-shot="' + shot + '"]').click();
    await p.waitForFunction(
      (s) =>
        ["next", "old"].every((id) => {
          const el = document.getElementById(id);
          return (
            el.src.endsWith(s + ".jpg") && el.complete && el.naturalWidth > 0
          );
        }),
      shot,
    );
  }
  for (const [k, count, short] of [
    [0, 29, 26],
    [1, 39, 18],
    [2, 32, 0],
    [-1, 100, 44],
  ]) {
    await p.locator('[data-set="' + k + '"]').click();
    assert.equal(await p.locator("#dist button").count(), count);
    assert.equal(await p.locator("#dist button.fast").count(), short);
  }
  await p.locator("#dist button").nth(10).click();
  assert.match(await p.locator("#matchInfo").innerText(), /840/);
  await p.locator("[data-at='25']").click();
  await p.waitForFunction(
    () => document.querySelector("video").currentTime >= 25,
  );
  await p
    .locator("video")
    .first()
    .evaluate((v) => {
      v.pause();
      v.currentTime = 0;
    });
  console.log(
    "Filtered round distribution, seed details and timed replay passed",
  );
  assert.equal(await p.locator("video").count(), 2);
  for (const v of await p.locator("video").all()) {
    await v.evaluate((el) => {
      el.muted = true;
      return el.play();
    });
    await p.waitForFunction(
      (el) => el.currentTime > 0.25,
      await v.elementHandle(),
    );
    const dims = await v.evaluate((el) => {
      el.pause();
      return [el.videoWidth, el.videoHeight];
    });
    console.log("Video playback passed", dims);
    if (dims[0] === 1280) {
      for (const t of [11, 40, 89.95]) {
        await v.evaluate(
          (el, t) =>
            new Promise((res, rej) => {
              el.onseeked = () => res();
              el.onerror = rej;
              el.currentTime = t;
            }),
          t,
        );
        assert.ok(
          await v.evaluate((el, t) => Math.abs(el.currentTime - t) < 0.15, t),
        );
        await v.screenshot({ path: ".qa/reel-" + t + ".jpg" });
      }
    }
  }
  await p.goto(pathToFileURL(resolve("PLAYTEST.html")).href);
  assert.ok(
    existsSync(fileURLToPath(await p.locator("a").evaluate((a) => a.href))),
  );
  await p
    .locator("select")
    .evaluateAll((items) => items.forEach((s) => (s.value = "1")));
  const event = p.waitForEvent("download");
  await p.locator("button").click();
  const data = JSON.parse(readFileSync(await (await event).path(), "utf8"));
  assert.equal(data.format, "scrapshift/feedback/1");
  const records = [
    data,
    data,
    { ...data, id: "other", again: "0" },
    { ...data, id: "repeat", fresh: "0" },
    { ...data, id: "old", build: "previous" },
    {},
  ];
  await p.locator("summary").click();
  await p.locator("#reports").setInputFiles(
    records.map((r, i) => ({
      name: i + ".json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(r)),
    })),
  );
  await p.waitForFunction(() =>
    document.querySelector("#total").innerText.includes("主动再开 50%"),
  );
  assert.match(
    await p.locator("#total").innerText(),
    /首次玩家 2 人.*独立完成 100%[\s\S]*排除非首次、其他版本或无效记录 3 份/,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Synthetic forms only. Offline export, duplicate, invalid and returning-player filters passed",
  );
} finally {
  await browser.close();
}
