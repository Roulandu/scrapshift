import { chromium, trigger } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const gpu = process.argv.includes("gpu");
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-webgpu"],
});
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 460));
  });
  p.on("console", (m) => {
    if (m.type() === "error" && errors.length < 8) {
      console.log(m.text().slice(0, 400));
      errors.push(m.text().slice(0, 80));
    }
    if (m.text().includes("Babylon.js v")) console.log(m.text());
  });
  await p.route(/^https?:/, (r) => {
    errors.push(r.request().url());
    r.abort();
  });
  p.setDefaultTimeout(12000);
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  const wait = (ms) => p.waitForTimeout(ms);
  const snap = async (n) => {
    if (!gpu)
      await p.screenshot({ path: "comparisons/" + n + ".jpg", quality: 96 });
  };
  const profile = () =>
    p.evaluate(
      () =>
        new Promise((res) => {
          const q = indexedDB.open("scrapshift");
          q.onsuccess = () => {
            const r = q.result
              .transaction("profile")
              .objectStore("profile")
              .get("settings");
            r.onsuccess = () => res(r.result);
          };
        }),
    );
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  await wait(450);
  await snap("home");
  await click("settings");
  await p.selectOption("[data-key=quality]", "2");
  if (gpu) await p.selectOption("[data-key=gpu]", "1");
  await click("back");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await wait(1550);
  await snap("workshop");
  await click("detail");
  await wait(270);
  await snap("armor");
  await click("preset-2");
  await click("tab-4");
  await click("helmet-2");
  await click("shoulder-2");
  await click("number-up");
  await click("tab-1");
  await click("scheme-2");
  await click("detail");
  await wait(400);
  await snap("ranger");
  await click("tab-4");
  await click("helmet-1");
  await click("shoulder-1");
  await click("number-down");
  await click("number-down");
  await wait(400);
  await snap("cyclops");
  await click("tab-0");
  await click("preset-1");
  await click("stock-rail");
  await click("station-left");
  await click("stock-rail");
  await click("next-back");
  await click("next-legs");
  await click("front");
  await click("tab-1");
  await click("scheme-3");
  await wait(570);
  await snap("coating");
  await click("clean");
  await p.locator("[data-dye=light]").fill("#ff5522");
  await click("rear");
  await wait(320);
  await snap("pack");
  await click("tab-3");
  const dl = p.waitForEvent("download");
  await click("export");
  const file = await dl;
  await file.saveAs(".qa/export.json");
  await click("tab-0");
  await click("reset-design");
  await wait(160);
  assert.equal((await profile()).shop.designs[1].kit.right, "gat");
  await click("undo");
  await wait(140);
  const o = await profile();
  assert.equal(o.shop.active, 1);
  assert.equal(o.shop.designs[2].helmet, 1);
  assert.equal(o.shop.designs[2].shoulder, 1);
  assert.equal(o.shop.designs[2].number, 6);
  assert.deepEqual(o.shop.designs[1].kit, {
    right: "rail",
    left: "rail",
    back: "pod",
    legs: "tank",
  });
  assert.equal(o.shop.designs[1].paint.light, "#ff5522");
  assert.ok(o.shop.designs[1].paint.clean);
  await click("preset-2");
  await click("tab-3");
  const choose = async (path) => {
    const f = p.waitForEvent("filechooser");
    await click("import");
    await (await f).setFiles(path);
  };
  await choose({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"auth":0}'),
  });
  await p.waitForSelector('.changes span:text-is("备份无效，已保留当前进度")');
  assert.equal((await profile()).shop.active, 2);
  await choose(".qa/export.json");
  await click("confirm-import");
  await wait(180);
  assert.equal((await profile()).shop.active, 1);
  await p.reload();
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  assert.equal(
    await p.locator(".plans [aria-pressed=true]").textContent(),
    "方案 02",
  );
  assert.match(
    await p.locator(".station[data-slot=left]").innerText(),
    /电磁炮/,
  );
  await click("play");
  await p.waitForSelector("#hud:visible");
  await wait(1200);
  await snap("custom-game");
  await trigger(p, true);
  await wait(630);
  await trigger(p, false);
  await p.keyboard.press("Escape");
  await click("home");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("preset-0");
  await p.setViewportSize({ width: 1280, height: 720 });
  await wait(370);
  await snap("compact");
  await p.setViewportSize({ width: 900, height: 700 });
  await wait(320);
  await snap("small");
  await p.setViewportSize({ width: 1600, height: 900 });
  await click("tab-2");
  await wait(200);
  await snap("empty");
  assert.deepEqual(errors, []);
  console.log(
    "Previews, loadouts, paint, dual rail, reset, undo, export, invalid import rejection, restore, persistence, launch and return OK",
  );
} finally {
  await b.close();
}
