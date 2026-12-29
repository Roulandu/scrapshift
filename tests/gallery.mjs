import { chromium } from "./headless.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".qa", { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  p.on("pageerror", (e) => console.log(e.message));
  const urls = [pathToFileURL(resolve("comparisons/index.html")).href];
  if (process.env.SITE_URL)
    urls.push(new URL("comparisons/index.html", process.env.SITE_URL).href);
  for (const url of urls) {
    await p.goto(url);
    await p.locator("button[data-scene=garage]").click();
    await p.locator("input").focus();
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.locator("input").inputValue(), "40");
    await p.evaluate(() =>
      Promise.all(Array.from(document.images, (img) => img.decode())),
    );
    assert.ok(
      (await p.locator("#old").getAttribute("src")).endsWith("v4-garage.jpg"),
    );
    for (const key of ["before", "v2", "v3", "v4"]) {
      await p.selectOption("#base", key);
      for (const scene of ["garage", "combat"]) {
        await p.locator("button[data-scene=" + scene + "]").click();
        await p.evaluate(() =>
          Promise.all([
            document.querySelector("#old").decode(),
            document.querySelector("#new").decode(),
          ]),
        );
        assert.equal(
          await p.locator("#old").getAttribute("src"),
          key + "-" + scene + ".jpg",
        );
        assert.equal(
          await p.locator("#new").getAttribute("src"),
          "after-" + scene + ".jpg",
        );
      }
    }
    console.log("All four baselines and both scenes decoded");
    await p.evaluate(() =>
      Promise.all(Array.from(document.images, (img) => img.decode())),
    );
    console.log(
      url,
      await p.locator("img").count(),
      "images decoded, slider OK",
    );
  }
  // Chromium isolates file: origins. Read the same decoded local video as
  // a page-owned Blob for canvas export, without disabling origin checks.
  if (p.url().startsWith("file:")) {
    const video = p.locator("video").first();
    assert.equal(await video.getAttribute("src"), "action.webm");
    await p.waitForFunction(
      () => document.querySelector("video").readyState >= 1,
    );
    const upload = await p.evaluateHandle(() => {
      const input = document.createElement("input");
      input.type = "file";
      return input;
    });
    await upload.asElement().setInputFiles(resolve("comparisons/action.webm"));
    await upload.evaluate(async (input) => {
      const player = document.querySelector("video");
      player.src = URL.createObjectURL(input.files[0]);
      await new Promise((resolve, reject) => {
        player.onloadedmetadata = resolve;
        player.onerror = () =>
          reject(Error("Local video could not be decoded"));
      });
    });
    await upload.dispose();
  }
  const sheet = await p.evaluate(async () => {
    const v = document.querySelector("video");
    v.muted = true;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 225 * 3;
    const ctx = c.getContext("2d");
    if (!Number.isFinite(v.duration)) {
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = 1e6;
      });
    }
    const length = v.duration;
    for (let i = 0; i < 9; i++) {
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = (length * (i + 0.45)) / 9;
      });
      ctx.drawImage(v, (i % 3) * 400, Math.floor(i / 3) * 225, 400, 225);
    }
    return [length, c.toDataURL("image/jpeg", 0.9).split(",")[1]];
  });
  console.log("video length", sheet[0]);
  assert.ok(sheet[0] > 15 && sheet[0] < 32);
  writeFileSync(".qa/sheet.jpg", Buffer.from(sheet[1], "base64"));
} finally {
  await b.close();
}
