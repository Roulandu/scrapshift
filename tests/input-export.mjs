// Exercise the shipped file through browser input only. No world-state injection.
import { chromium } from "./headless.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.pad = {
      index: 0,
      id: "Standard pad",
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      value: () => (window.usePad ? [window.pad] : []),
    });
  });
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]:visible')
      .first()
      .click();
  await p.goto(pathToFileURL(resolve("SCRAPSHIFT.html")).href);
  p.setDefaultTimeout(16000);
  await p.waitForSelector("#home:not([inert])");
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await click("induction");
  await click("deploy-intro");
  await p.waitForSelector("#hud:visible");
  await p.waitForTimeout(540);
  await p.evaluate(() => {
    window.usePad = true;
    pad.axes[1] = -1;
    pad.buttons[10].pressed = true;
  });
  await p.waitForTimeout(340);
  await p.evaluate(() => {
    pad.axes[1] = 0;
    pad.buttons[10].pressed = false;
    pad.buttons[7].pressed = true;
  });
  await p.waitForTimeout(950);
  await p.evaluate(() => {
    window.usePad = false;
  });
  await p.waitForTimeout(240);
  for (const key of [
    "KeyX",
    "Space",
    "KeyA",
    "KeyD",
    "ControlLeft",
    "KeyX",
    "KeyS",
    "KeyW",
  ]) {
    await p.keyboard.press(key, { delay: 52 });
    await p.waitForTimeout(65);
  }
  await p.keyboard.press("Escape");
  const file = p.waitForEvent("download");
  await click("telemetry");
  const d = JSON.parse(readFileSync(await (await file).path(), "utf8"));
  assert.equal(d.format, "scrapshift/telemetry/1");
  assert.ok(d.stats.shots > 0);
  assert.ok(
    d.trajectory.length >= 8 &&
      d.trajectory.some((r) => r[3] - d.trajectory[0][3] > 4),
  );
  assert.ok(d.trajectory.some((r) => r[2] > 0.5));
  assert.ok(
    d.inputToDrawMs.length >= 6 &&
      d.inputToDrawMs.every((v) => v >= 0 && Number.isFinite(v)),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Synthetic standard pad dash, fire, disconnect, keyboard jump and offline export passed",
    d.stats.shots,
    d.trajectory.length,
    d.inputToDrawMs,
  );
} finally {
  await b.close();
}
