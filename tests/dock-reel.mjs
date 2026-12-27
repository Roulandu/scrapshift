import { writeFileSync, appendFileSync, renameSync, statSync } from "node:fs";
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
      input: "tests/dock-reel.ts",
      output: { codeSplitting: false },
    },
  },
});
const js = out.output.find((x) => x.type === "chunk").code;
const gpu = process.argv.includes("gpu");
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--autoplay-policy=no-user-gesture-required"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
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
  mkdirSync(".qa", { recursive: true });
  mkdirSync("comparisons/drive", { recursive: true });
  const name = ".qa/dock-reel-verified.webm";
  writeFileSync(name, Buffer.alloc(0));
  await p.exposeFunction("saveChunk", (c) =>
    appendFileSync(name, Buffer.from(c, "base64")),
  );
  await p.addScriptTag({ type: "module", content: js });
  await p.waitForFunction(() => window.reel !== undefined);
  await p.evaluate(async () => {
    await window.reel;
  });
  await p.waitForTimeout(800);
  const result = await p.evaluate(async () => (await window.reel)());
  assert.deepEqual(errors, []);
  assert.ok(result.events.some((x) => x[1] === "score"));
  console.log(result);
  writeFileSync(
    "comparisons/drive/dock-reel.json",
    JSON.stringify(result, null, 2),
  );
  assert.ok(statSync(name).size > 1000000);
  renameSync(name, "comparisons/drive/dock-reel.webm");
} finally {
  await b.close();
}
