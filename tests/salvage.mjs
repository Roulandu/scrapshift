import { chromium, trigger } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const url = pathToFileURL(resolve("SCRAPSHIFT.html")).href;
try {
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  const snap = (name) =>
    p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + name + ".jpg",
      quality: 96,
    });
  const wait = (ms) => p.waitForTimeout(ms);
  const read = (key = "settings") =>
    p.evaluate(
      (key) =>
        new Promise((res) => {
          const req = indexedDB.open("scrapshift");
          req.onsuccess = () => {
            const r = req.result
              .transaction("profile")
              .objectStore("profile")
              .get(key);
            r.onsuccess = () => res(r.result);
          };
        }),
      key,
    );
  await p.goto(url);
  await p.waitForSelector("#home:not([inert])");
  // Populate the original v1 store with the exact 3.0 field layout.
  await p.evaluate(
    () =>
      new Promise((res) => {
        const req = indexedDB.open("scrapshift");
        req.onsuccess = () => {
          const t = req.result.transaction("profile", "readwrite");
          t.objectStore("profile").put(
            {
              collections: ["tank", "shot", "jet"],
              games: 41,
              wins: 17,
              quality: 2,
              field: 0,
              mode: 0,
              sensitivity: 51,
            },
            "settings",
          );
          t.oncomplete = res;
        };
      }),
  );
  await p.reload();
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("tab-2");
  assert.equal(await p.locator(".cargo").count(), 3);
  await click("mount-2-left");
  await wait(250);
  const old = await read();
  const backup = await read("before-drive-0");
  assert.equal(backup.games, 41);
  assert.deepEqual(backup.collections, ["tank", "shot", "jet"]);
  assert.equal(backup.driveVersion, undefined);
  assert.equal(old.games, 41);
  assert.equal(old.wins, 17);
  assert.equal(old.sensitivity, 51);
  assert.equal(old.shop.designs[0].kit.left, "shot");
  assert.equal(old.shop.parts[1].source, -2);
  await click("play");
  await p.waitForSelector("#hud:visible");
  await wait(900);
  await p.keyboard.down("w");
  await p.keyboard.down("d");
  await wait(963);
  await p.keyboard.up("d");
  await wait(165);
  await p.keyboard.up("w");
  await p.keyboard.press("e");
  await wait(340);
  const now = await read();
  console.log("salvage", now.shop.parts.at(-1));
  assert.equal(now.shop.parts.length, 4);
  assert.equal(now.shop.parts[3].gear, "rail");
  assert.equal(now.shop.parts[3].source, -1);
  await snap("pickup");
  await p.keyboard.press("Escape");
  await click("home");
  await p.reload();
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("tab-2");
  await click("mount-4-right");
  await wait(850);
  await snap("vault");
  await click("mount-4-left");
  await wait(230);
  const shifted = (await read()).shop.designs[0];
  assert.deepEqual(shifted.serial, { left: 4 });
  assert.equal(shifted.kit.right, "rail");
  await click("play");
  await p.waitForSelector("#hud:visible");
  await wait(970);
  await trigger(p, true);
  await wait(445);
  await trigger(p, false);
  await snap("recovered-fire");
  await p.keyboard.press("Escape");
  await click("home");
  const other = await ctx.newPage();
  await other.goto(url);
  await other.waitForSelector("#home:not([inert])");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("preset-2");
  await wait(180);
  await other.locator("[data-do=audio]").click();
  await other.waitForSelector("#storage-warning:visible");
  assert.equal((await read()).shop.active, 2);
  assert.equal((await read()).shop.parts.length, 4);
  assert.deepEqual(errors, []);
  console.log(
    "3.0 migration, live pickup, reload, left/right transfer, next deployment and stale tab rejection all passed",
  );
} finally {
  await b.close();
}
