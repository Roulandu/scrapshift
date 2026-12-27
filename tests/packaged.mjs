// Test a release extracted outside the development workspace.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = process.argv[2];
assert.ok(dir, "Pass the extracted server package directory");
const env = {
  ...process.env,
  PORT: "5189",
  HOST: "127.0.0.1",
  PUBLIC_URL: "",
  ROOM_URL: "http://127.0.0.1:5189/",
};
delete env.NODE_PATH;
const child = spawn(process.execPath, ["server.cjs"], {
  cwd: resolve(dir),
  env,
  windowsHide: true,
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Server stopped");
    }),
  ]);
  const get = async (path) => {
    const res = await fetch(new URL(path, env.ROOM_URL));
    assert.equal(res.status, 200);
    return res;
  };
  assert.equal((await (await get("/health")).json()).protocol, 9);
  const html = await (await get("/")).text();
  const script = html.match(/src="([^"]+\.js)"/)[1];
  assert.ok((await (await get(script)).arrayBuffer()).byteLength > 10000);
  console.log("Standalone server, health, game HTML and JS bundle passed");
  const checks = process.argv.includes("--clients")
    ? ["rooms", "takeover", "online"]
    : ["rooms"];
  for (const check of checks) {
    const test = spawn(process.execPath, ["tests/" + check + ".mjs"], {
      env,
      windowsHide: true,
      stdio: "inherit",
    });
    const [code] = await once(test, "exit");
    assert.equal(code, 0);
  }
} finally {
  child.kill();
}
