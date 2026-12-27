import { chromium, trigger } from "./headless.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-webgpu"],
});
const gpu = process.argv.includes("gpu"),
  seconds = Number(process.env.SECONDS_TEST || 60);
const p = await b.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
});
const errors = [],
  external = [];
let api = "";
p.on("pageerror", (e) => {
  if (errors.length < 8) errors.push(e.stack.slice(0, 560));
});
p.on("console", (m) => {
  if (m.text().includes("Babylon.js v")) api = m.text();
  if (m.type() === "error" && errors.length < 8)
    errors.push(m.text().slice(0, 420));
});
await p.route("**/*", (r) => {
  const url = r.request().url();
  if (/^https?:/.test(url)) {
    external.push(url.slice(0, 84));
    return r.abort();
  }
  return r.continue();
});
const click = (id) =>
  p
    .locator("[data-do=" + id + "]:visible")
    .first()
    .click();
try {
  await p.goto(
    pathToFileURL(resolve(process.env.PERF_GAME || "SCRAPSHIFT.html")).href,
  );
  await click("settings");
  await p.selectOption("[data-key=quality]", "2");
  if (gpu) await p.selectOption("[data-key=gpu]", "1");
  await click("back");
  await click("play");
  p.on("console", (m) => {
    if ((m.type() === "error" || m.type() === "warning") && errors.length < 6)
      console.log(m.text().slice(0, 480));
  });
  await p.waitForSelector("#home[hidden]", {
    state: "attached",
    timeout: 16000,
  });
  await p.waitForTimeout(2300);
  console.log(api, errors);
  const adapter = await p.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    return gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
  });
  await trigger(p, true);
  await p.evaluate(() => {
    window.sample = [];
    window.active = false;
    function frame(now) {
      const active =
        document.querySelector("#overlay").hidden &&
        document.querySelector("#load").hidden;
      if (window.active && active) window.sample.push(now - window.prev);
      window.active = active;
      window.prev = now;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  let rounds = 0,
    elapsed = 0;
  for (let i = 0; elapsed < seconds && i < seconds * 2 + 10; i++) {
    if (errors.length > 0) break;
    if (await p.locator("#overlay [data-do=play]").isVisible()) {
      await trigger(p, false);
      await click("play");
      await trigger(p, true);
      rounds++;
    }
    if (i % 8 === 1) await p.keyboard.down("ControlLeft");
    if (i % 8 === 4) await p.keyboard.up("ControlLeft");
    if (i % 13 === 5) await p.keyboard.press("Space");
    if (i % 13 === 7) await p.keyboard.press("KeyR");
    if (i % 13 === 9) await p.keyboard.down("w");
    if (i % 13 === 11) await p.keyboard.up("w");
    await p.waitForTimeout(1000);
    elapsed = await p.evaluate(
      () => window.sample.reduce((a, b) => a + b, 0) / 1000,
    );
    if (i % 10 === 4) console.log("seconds", elapsed, "matches", rounds);
  }
  const times = await p.evaluate(() => window.sample);
  times.sort((a, b) => a - b);
  const n = times.length,
    quant = (x) => +times[Math.floor(n * x)]?.toFixed(2);
  const slow = times.slice(Math.floor(0.99 * n));
  const report = {
    build: process.env.PERF_BUILD || "local",
    viewport: p.viewportSize(),
    quality: "high",
    adapter,
    api,
    seconds: elapsed,
    frames: n,
    averageFPS: +(n / elapsed).toFixed(2),
    low1pct: +((1000 * slow.length) / slow.reduce((a, b) => a + b, 0)).toFixed(
      1,
    ),
    msAverage: +((1000 * elapsed) / n).toFixed(2),
    msMedian: quant(0.5),
    ms95: quant(0.95),
    ms99: quant(0.99),
    framesOver33ms: times.filter((t) => t > 33.4).length,
    rounds,
    errors,
    external,
  };
  console.log(report);
  writeFileSync(
    (process.env.DRIVE_RESULTS || "comparisons/") +
      (process.env.PERF_PREFIX || "") +
      (gpu ? "webgpu" : "webgl") +
      "-performance.json",
    JSON.stringify(report, null, 2),
  );
  assert.equal(errors.length + external.length, 0);
  assert.ok(elapsed >= seconds);
  assert.match(api, gpu ? /WebGPU/ : /WebGL2/);
} catch (e) {
  console.log(api, errors, external);
  throw e;
} finally {
  await b.close();
}
