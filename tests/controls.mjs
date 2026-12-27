import { chromium, trigger } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("comparisons", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-webgpu"],
});
const gpu = process.argv.includes("gpu");
const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(18000);
const errors = [];
let api = "";
p.on("pageerror", (e) => {
  if (errors.length < 6) errors.push(e.message);
});
p.on("console", (m) => {
  if (m.text().includes("Babylon.js v")) api = m.text();
  if (m.type() === "error" && errors.length < 6)
    errors.push(m.text().slice(0, 260));
});
await p.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
await p.addInitScript(() => {
  const draw = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
    if (this.canvas.id === "hud" && x === -1 && w === 2 && h === 9)
      window.reticle = y;
    return draw.call(this, x, y, w, h);
  };
});
const click = (id) =>
  p
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .click();
const snap = async (name) => {
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + name + ".jpg",
      quality: 95,
    });
};
try {
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await click("settings");
  if (gpu) await p.selectOption("[data-key=gpu]", "1");
  await p.selectOption("[data-key=quality]", "0");
  for (const [key, value] of [
    ["fine", 43],
    ["recoil", 62],
  ]) {
    await p.locator("[data-key=" + key + "]").evaluate((el, val) => {
      el.value = val;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  }
  await click("back");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  for (const [slot, count] of [
    ["right", 5],
    ["left", 5],
    ["back", 2],
    ["legs", 2],
  ])
    for (let i = 0; i < count; i++) {
      await click("next-" + slot);
      await p.waitForTimeout(90);
    }
  await click("play");
  await p.waitForFunction(() => window.reticle >= 8);
  const res = () => p.locator("#world").evaluate((el) => el.width);
  const width = await res();
  console.log(api, "low", width);
  assert.match(api, gpu ? /WebGPU/ : /WebGL2/);
  assert.ok(width < 1600);
  for (const q of ["1", "2"]) {
    await p.keyboard.press("Escape");
    await click("settings");
    await p.selectOption("[data-key=quality]", q);
    await click("back");
    await click("resume");
    await p.waitForTimeout(650);
    console.log("quality", q, "width", await res());
    assert.equal(await res(), 1600);
  }
  for (const button of ["ControlLeft", "middle"]) {
    const press = (down) =>
      button === "middle"
        ? trigger(p, down, 1)
        : p.keyboard[down ? "down" : "up"](button);
    await press(true);
    await p.waitForFunction(() => window.reticle <= 4.05);
    if (button === "middle") await snap("precision");
    await press(false);
    await p.waitForFunction(() => window.reticle >= 8.98);
  }
  await trigger(p, true);
  await p.waitForFunction(() => window.reticle > 11);
  await p.waitForTimeout(370);
  await p.waitForFunction(() => window.reticle > 13);
  await snap("firing");
  await trigger(p, false);
  await p.keyboard.down("w");
  await p.keyboard.press("ShiftLeft");
  await p.waitForTimeout(125);
  await snap("boost");
  await p.keyboard.up("w");
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await click("home");
  await p.reload({ waitUntil: "networkidle" });
  await click("settings");
  for (const [k, n] of [
    ["fine", 43],
    ["recoil", 62],
    ["quality", 2],
  ])
    assert.equal(
      await p.locator("[data-key=" + k + "]").inputValue(),
      String(n),
    );
  console.log(
    "All presets, garage modules, ADS x2, firing, pause/resume, blur, IndexedDB and offline requests checked",
  );
} finally {
  console.log("errors", errors);
  await browser.close();
}
assert.deepEqual(errors, []);
