import { chromium } from "./headless.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  const dir = "comparisons/guard/";
  const stats = JSON.parse(readFileSync(dir + "stats.json", "utf8"));
  await p.goto(pathToFileURL(resolve(dir + "index.html")).href);
  for (const u of await p
    .locator("a, img, video,script[src]")
    .evaluateAll((nodes) => nodes.map((n) => n.href || n.src)))
    assert.ok(existsSync(fileURLToPath(u)), u);
  await p.locator("#charge").fill("60");
  assert.match(await p.innerText("#transfer"), /30%.*42%.*54%/);
  assert.match(
    await p.innerText("#summary"),
    new RegExp(
      "打破 " + stats.changes[2] + " 局零封，新增 " + stats.changes[1],
    ),
  );
  for (const [g, count] of [
    ["0", 150],
    ["2", 200],
    ["4", 350],
  ]) {
    await p.selectOption("#group", g);
    await p.selectOption("#filter", "-1");
    assert.equal(await p.locator("#seed option").count(), count);
    assert.match(
      await p.innerText("#insert"),
      new RegExp(String(stats.series[+g + 1].total)),
    );
    for (const v of ["1", "2", "3"]) {
      await p.selectOption("#filter", v);
      const n = await p.locator("#seed option").count();
      if (g === "4") assert.equal(n, stats.changes[+v]);
      if (!n) continue;
      await p.click("#next");
      assert.equal(await p.locator("#detail article").count(), 2);
      await p.locator("button.line").first().click();
      assert.match(await p.innerText("#readout"), /观察结束/);
    }
  }
  await p.locator("video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 0.5,
  );
  await p.locator("video").evaluate((v) => v.pause());
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "350 paired games, transfer rule, 3 groups, new/persistent/resolved sweeps, event timing, media, offline links, narrow viewport passed",
  );
} finally {
  await browser.close();
}
