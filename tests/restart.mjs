// Stress the normal UI loop with accelerated frame timestamps. Keep the simulation step unchanged.
import { chromium } from "./headless.mjs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const session = await p.context().newCDPSession(p);
  await p.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window);
    let time = performance.now();
    window.requestAnimationFrame = (fn) =>
      frame((t) => {
        time = Math.max(t, time + 240);
        fn(time);
      });
  });
  const errors = [];
  p.on("pageerror", (e) => {
    if (!errors.length) errors.push(e.message);
  });
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  const usage = [];
  for (let i = 0; i < 20; i++) {
    await p.locator("[data-do=play]:visible").click();
    await p.waitForSelector("[data-do=resume]", { state: "hidden" });
    await p.waitForSelector("#overlay .panel [data-do=play]", {
      timeout: 35000,
    });
    await session.send("HeapProfiler.collectGarbage");
    const heap = await session.send("Runtime.getHeapUsage");
    const mb = Math.round(heap.usedSize / 1048576);
    console.log("Match", i + 1, mb, "MiB JS heap after GC");
    usage.push(mb);
  }
  assert.ok(usage.at(-1) < usage[9] + 15);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
