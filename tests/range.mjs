import { build } from "vite";
import { chromium } from "./headless.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("comparisons", { recursive: true });
const out = await build({
  logLevel: "error",
  build: {
    write: false,
    assetsInlineLimit: 5000000,
    modulePreload: false,
    rolldownOptions: {
      input: "tests/range.ts",
      output: { codeSplitting: false },
    },
  },
});
const js = out.output.find((x) => x.type === "chunk").code;
const gpu = process.argv.includes("gpu");
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-webgpu"],
});
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 240));
  });
  if (gpu) {
    await p.route("https://localhost/**", (r) =>
      r.fulfill({ body: "<!DOCTYPE html>", contentType: "text/html" }),
    );
    await p.goto("https://localhost/");
    await p.evaluate(() => (window.gpuTest = true));
  }
  await p.setContent(
    "<style>canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id=world></canvas><canvas id=hud></canvas>",
  );
  await p.addScriptTag({ type: "module", content: js });
  await p.waitForFunction(() => window.range !== undefined);
  const action = (key) =>
    p.evaluate(async (key) => (await window.range)[key](), key);
  for (let j = 0; j < 6; j++) {
    await p.evaluate(async () => (await window.range).draw(4));
    await p.waitForTimeout(180);
  }
  const target = await action("acquire");
  console.log("target", target);
  assert.deepEqual(target.slice(0, 2), [3, "right"]);
  assert.ok(target[2]);
  assert.ok(target[3] > 0.95);
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "range-aim.jpg",
      quality: 95,
    });
  const anchor = await action("anchor");
  console.log("ADS pivot deviation, target, part, shoulder", anchor);
  assert.ok(anchor[0] < 0.005);
  assert.deepEqual(anchor.slice(1), [3, "right", -1]);
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "range-left.jpg",
      quality: 95,
    });
  const back = await action("returnShoulder");
  assert.ok(back[0] === 1 && Math.abs(back[1]) < 0.001);
  assert.deepEqual(await action("flex"), [true, true, true]);
  const broken = await action("fire");
  console.log("detached", broken);
  assert.deepEqual(broken, ["empty", true, true, true, true]);
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "range-break.jpg",
      quality: 95,
    });
  const flight = await action("flight");
  console.log("airborne", flight);
  assert.ok(flight[0] > 2.25 && flight[1]);
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "range-flight.jpg",
      quality: 95,
    });
  const swapped = await action("collect");
  console.log("salvaged", swapped);
  assert.equal(swapped[0], "rail");
  assert.match(swapped[1], /rail/);
  assert.ok(swapped.slice(2).every(Boolean));
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "range-rail.jpg",
      quality: 95,
    });
  const thrust = await action("thrust");
  console.log(
    "WebGPU, heat enabled, frames refracted, heat after release",
    thrust,
  );
  assert.deepEqual(thrust, [gpu, true, 4, false]);
  assert.deepEqual(await action("recycle"), [false, true, true, true]);
  console.log(
    "20 reset cycles released unused painted meshes and retained active arms",
  );
  const camera = await action("cameraRoute");
  assert.ok(
    camera.near[0] < 0.24 && camera.near[1] > -14.2 && camera.near[2] < 1,
  );
  assert.ok(camera.releasing > camera.near[0] && camera.releasing < 1);
  assert.ok(camera.boom === 1 && camera.visible === 1);
  assert.ok(
    camera.right > 1.9 && camera.left < -1.9 && camera.aim < camera.wide * 0.7,
  );
  console.log(
    "Wall occlusion, fade, recovery, shoulders and ADS passed",
    camera,
  );
  assert.deepEqual(await action("impactCheck"), [true, true, true, true, true]);
  assert.deepEqual(await action("intercept"), [true, 3]);
  if (!gpu)
    await p.screenshot({
      path: (process.env.DRIVE_RESULTS || "comparisons/") + "intercept.jpg",
      quality: 95,
    });
  console.log(
    "Local hit hold, directional impact, immunity, shield confirmation, intercept preview passed",
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
