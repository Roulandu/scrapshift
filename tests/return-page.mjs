import { chromium } from "./headless.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({ viewport: { width: 1400, height: 920 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL(resolve("comparisons/return/index.html")).href);
  for (const u of await p
    .locator("a,video,img")
    .evaluateAll((nodes) => nodes.map((n) => n.href || n.src)))
    assert.ok(existsSync(fileURLToPath(u)), u);
  assert.match(await p.innerText("#warning"), /新增 13 场/);
  assert.match(await p.innerText("#insert"), /25.5%/);
  for (const [group, counts] of [
    [0, [13, 19, 5, 150]],
    [1, [7, 10, 2, 100]],
  ]) {
    await p.selectOption("#group", String(group));
    for (const [i, filter] of ["new", "saved", "both", "all"].entries()) {
      await p.selectOption("#filter", filter);
      assert.equal(await p.locator("#seed option").count(), counts[i]);
      const old = await p.inputValue("#seed");
      await p.click("#next");
      assert.notEqual(await p.inputValue("#seed"), old);
      assert.equal(await p.locator("#detail article").count(), 2);
    }
  }
  for (const btn of await p.locator("[data-src]").all()) {
    await btn.click();
    await p.locator("#target").evaluate((n) => n.decode());
    assert.equal(
      await p.getAttribute("#target", "src"),
      await btn.getAttribute("data-src"),
    );
  }
  for (const src of ["last-run.webm", "first-sortie.webm"]) {
    await p.locator("video").evaluate(async (v, src) => {
      v.src = src;
      v.muted = true;
      await v.play();
    }, src);
    await p.waitForFunction(
      () => document.querySelector("video").currentTime > 0.35,
    );
    await p.locator("video").evaluate((v) => v.pause());
  }
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "250 paired seeds, filters, shoulder shots, two offline videos, links and phone layout passed",
  );
} finally {
  await b.close();
}
