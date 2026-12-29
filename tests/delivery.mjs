import { configureGraphics, software, chromium } from "./headless.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".qa", { recursive: true });
const server = await preview({
  logLevel: "error",
  preview: { host: "127.0.0.1", port: 4290, open: false },
});
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  await ctx.route(/^https?:/, (r) => {
    if (r.request().url().startsWith(url)) return r.continue();
    errors.push(r.request().url());
    return r.abort();
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const session = await ctx.newCDPSession(p);
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]:visible')
      .first()
      .click();
  p.setDefaultTimeout(software ? 60000 : 14000);
  await p.goto(url);
  await configureGraphics(p);
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await p.waitForTimeout(1200);
  const heap = [];
  for (let cycle = 0; cycle < 5; cycle++) {
    await p.evaluate(async () => {
      const click = (id) =>
        document.querySelector('#overlay [data-do="' + id + '"]').click();
      const render = () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      for (let j = 0; j < 10; j++) {
        click("tab-0");
        for (const k of ["left", "right", "back", "legs"]) click("next-" + k);
        click("tab-1");
        click("scheme-" + (j % 8));
        click(j % 2 ? "wear" : "clean");
        click("tab-4");
        click("number-up");
        click("helmet-" + (j % 3));
        click("shoulder-" + (j % 3));
        await render();
      }
    });
    await session.send("HeapProfiler.collectGarbage");
    heap.push(
      Math.round(
        (await session.send("Runtime.getHeapUsage")).usedSize / 1048576,
      ),
    );
  }
  console.log(
    "50 render cycles, 450 persisted edits, JS heap after GC (MiB)",
    heap,
  );
  assert.ok(heap[4] < heap[1] + 16);
  const saved = () =>
    p.evaluate(
      () =>
        new Promise((res, rej) => {
          const r = indexedDB.open("scrapshift");
          r.onerror = () => rej(r.error);
          r.onsuccess = () => {
            const q = r.result
              .transaction("profile")
              .objectStore("profile")
              .get("settings");
            q.onsuccess = () => {
              r.result.close();
              res(q.result);
            };
            q.onerror = () => rej(q.error);
          };
        }),
    );
  assert.equal(await p.locator(".IDplate strong").innerText(), "57");
  let snapshot = await saved();
  const begin = Date.now();
  console.log(
    "Immediate snapshot",
    snapshot?.revision,
    snapshot?.shop?.designs?.[0]?.number,
  );
  while (
    snapshot?.shop?.designs?.[0]?.number !== 57 &&
    Date.now() - begin < 16000
  ) {
    await p.waitForTimeout(60);
    snapshot = await saved();
  }
  console.log(
    "Committed snapshot",
    snapshot?.revision,
    snapshot?.shop?.designs?.[0]?.number,
    "delay ms",
    Date.now() - begin,
  );
  assert.equal(snapshot?.shop?.designs?.[0]?.number, 57);
  await p.reload();
  await p.waitForSelector("#home:not([inert])");
  await click("garage");
  await p.waitForSelector("#overlay.garage");
  await click("tab-4");
  assert.equal(await p.locator(".IDplate strong").innerText(), "57");
  await click("play");
  await p.waitForSelector("#hud:visible");
  await p.waitForTimeout(650);
  await p.keyboard.press("Escape");
  await click("home");
  await p.close();
  const fallback = await ctx.newPage();
  await fallback.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw Error("Storage unavailable");
      },
    }),
  );
  await fallback.goto(url);
  await fallback.waitForSelector("#storage-warning:visible");
  const activeIcon = await fallback.locator("[data-do=audio] svg").innerHTML();
  await fallback.locator("[data-do=audio]").click();
  const mutedIcon = await fallback.locator("[data-do=audio] svg").innerHTML();
  assert.notEqual(mutedIcon, activeIcon);
  await fallback.waitForFunction(
    () => !!JSON.parse(localStorage.getItem("scrapshift.backup"))?.muted,
  );
  await fallback.reload();
  await fallback.waitForSelector("#home:not([inert])");
  assert.equal(
    await fallback.locator("[data-do=audio] svg").innerHTML(),
    mutedIcon,
  );
  await fallback.close();
  const noStorage = await ctx.newPage();
  await noStorage.addInitScript(() => {
    for (const key of ["localStorage", "indexedDB"])
      Object.defineProperty(window, key, {
        get() {
          throw Error("private mode");
        },
      });
  });
  await noStorage.goto(url);
  await configureGraphics(noStorage);
  await noStorage.waitForSelector("#storage-warning:visible");
  await noStorage.locator("[data-do=garage]").click();
  await noStorage.waitForSelector("#overlay.garage");
  await noStorage.locator("[data-do=next-left]").click();
  await noStorage.locator("[data-do=tab-3]").click();
  const save = noStorage.waitForEvent("download");
  await noStorage.locator("[data-do=export]").click();
  assert.match((await save).suggestedFilename(), /SCRAPSHIFT-.*json/);
  assert.deepEqual(errors, []);
  console.log(
    "Static build, no external resources, persisted edits, fallback and export without storage passed",
  );
} finally {
  await browser.close();
  await server.close();
}
