import { chromium } from "./headless.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = "comparisons/rally/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 950 } }),
    errors = [];
  p.setDefaultTimeout(12000);
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL(resolve(dir + "index.html")).href);
  for (const link of await p
    .locator("a")
    .evaluateAll((list) => list.map((a) => a.href)))
    if (
      !process.argv.includes("--layout") ||
      !link.match(/(webgl-performance.json|soak-clash.txt)$/)
    )
      assert.ok(existsSync(fileURLToPath(link)), link);
  await p.screenshot({ path: ".qa/rally-report.jpg", quality: 93 });
  const stats = [];
  for (const [idx, count, prefix] of [
    [0, 100, ""],
    [1, 150, "holdout-"],
    [2, 200, "replication-"],
    [3, 350, null],
  ]) {
    await p.locator('[data-set="' + idx + '"]').click();
    await p.selectOption("#filter", "all");
    assert.equal(await p.locator("#seed option").count(), count);
    const values =
      prefix == null
        ? stats[1].map((a, i) => a + stats[2][i])
        : [1, 2].map(
            (v) =>
              JSON.parse(
                readFileSync(dir + prefix + "preview" + v + ".json", "utf8"),
              ).summary.sweeps,
          );
    stats.push(values);
    assert.equal(
      await p.locator(".metric b").first().innerText(),
      values.join(" → "),
    );
    const cases = {};
    for (const filter of ["worse", "save", "same", "reverse", "long"]) {
      await p.selectOption("#filter", filter);
      cases[filter] = await p.locator("#seed option").count();
      if (cases[filter] > 1) {
        const old = await p.inputValue("#seed");
        await p.click("#advance");
        assert.notEqual(await p.inputValue("#seed"), old);
      }
    }
    assert.equal(cases.worse + cases.same, values[1]);
    assert.equal(cases.save + cases.same, values[0]);
    console.log(count, values, cases);
  }
  for (const k of ["aim", "break", "flight", "rail"]) {
    await p.locator('[data-shot="' + k + '"]').click();
    await p.waitForFunction(
      (k) =>
        [...document.querySelectorAll("img")].every(
          (im) =>
            im.src.endsWith(k + ".jpg") && im.complete && im.naturalWidth > 0,
        ),
      k,
    );
  }
  const videos = p.locator("video");
  assert.equal(await videos.count(), 2);
  for (const v of await videos.all()) {
    await v.evaluate((el) => {
      el.muted = true;
      return el.play();
    });
    await p.waitForFunction(
      (v) => v.currentTime > 0.18,
      await v.elementHandle(),
    );
    await v.evaluate((v) => v.pause());
  }
  await p.click('[data-at="78"]');
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 78.2,
  );
  for (const t of [82, 89.9]) {
    await videos.first().evaluate(
      (v, t) =>
        new Promise((yes, no) => {
          v.pause();
          v.onseeked = () => yes();
          v.onerror = no;
          v.currentTime = t;
        }),
      t,
    );
    assert.ok(
      await videos
        .first()
        .evaluate((v, t) => Math.abs(v.currentTime - t) < 0.12, t),
    );
    await videos.first().screenshot({ path: ".qa/check-video-" + t + ".jpg" });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Range pairs, filtered replays, 90s video, tutorial, offline links and mobile width passed",
  );
} finally {
  await browser.close();
}
