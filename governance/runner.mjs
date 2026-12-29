import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright";
import { unit, network, testPath, hash, read, rules } from "./graph.mjs";
export const out = ".qa/governance";
export function save(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(body, null, 2) + "\n");
}
export function run(args, options = {}) {
  const r = spawnSync(process.execPath, args, {
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
    timeout: 600000,
    ...options,
  });
  const output = [r.stdout, r.stderr, r.error?.message, r.signal]
    .filter(Boolean)
    .join("\n")
    .replaceAll(process.cwd(), ".")
    .trim();
  return {
    command: ["node", ...args].join(" "),
    cwd: ".",
    node: process.version,
    code: r.status ?? -1,
    output,
  };
}
const markers = {
  crossfire: "double volley passed",
  "last-run": "Duel -1 timeout",
  "rally-checks": "stick response passed",
  induction: "0, 1, 2, 3, 4, 5",
  drive: "reticle vs core selection passed",
  simulation: "independent random streams OK",
  operations: "rotation and timeout checks passed",
  geometry: "M-07 LOD 1",
  workshop: "enemy capture credited once",
  replica: "core key replicated on both teams",
  rooms: "host permissions OK",
  takeover: "expired token rejected after",
  online: "reconnect, succession OK",
  "pointer-isolation": "pause and release OK",
  delivery: "export without storage passed",
  language: "all workshop tabs passed",
  gallery: "video length",
  browser: "errors []",
  release: "Offline build ready",
  audit: '"vulnerabilities"',
  soak: "50 complete matches",
  policy: "pass 7",
  integration: "pass 5",
};
export function command(name, full = false) {
  if (name === "policy" || name === "integration")
    return [
      "--test",
      "--test-reporter=spec",
      "governance/" + name + ".test.mjs",
    ];
  if (name === "audit")
    return [process.env.npm_execpath, "audit", "--audit-level=high", "--json"];
  if (name === "release") return [process.env.npm_execpath, "run", "release"];
  if (name === "soak") return ["scripts/verify.mjs"];
  return [
    ...(unit.includes(name) ? ["--import", "tsx"] : []),
    testPath(name),
    ...(full && name === "online" ? ["full"] : []),
  ];
}
export function interpret(name, r, full = false) {
  const success =
    markers[name] &&
    r.output.includes(markers[name]) &&
    (name !== "online" ||
      !full ||
      r.output.includes("second deployment passed")) &&
    (name !== "rooms" ||
      r.output.includes("Protocols 5, 6, 7 and 8 explicitly rejected"));
  const isTest = ["integration", "policy"].includes(name);
  const count = isTest
    ? Number(r.output.match(/tests (\d+)/)?.[1] || 0)
    : Number(!!success);
  const skipped = isTest
    ? Number(r.output.match(/skipped (\d+)/)?.[1] ?? 1)
    : 0;
  return { ...r, count, skipped, code: r.code === 0 && !success ? -2 : r.code };
}
async function startServer(env) {
  const server = spawn(process.execPath, ["server.cjs"], {
    env,
    windowsHide: true,
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 80; i++) {
      await wait(150);
      assert(server.exitCode === null, "服务启动失败");
      const res = await fetch(env.ROOM_URL + "health", {
        signal: AbortSignal.timeout(1000),
      }).catch(() => null);
      if (!res?.ok) continue;
      const health = await res.json();
      assert(
        health.ok && health.protocol === rules.platforms.protocol,
        "协议不匹配",
      );
      return server;
    }
    throw Error("联机健康检查超时");
  } catch (e) {
    server.kill();
    throw e;
  }
}
export async function execute(meta, names, full = false) {
  const env = {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "15263",
    ROOM_URL: "http://127.0.0.1:15263/",
    DRIVE_RESULTS: out + "/",
    CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath(),
  };
  delete env.GITHUB_TOKEN;
  delete env.GH_TOKEN;
  const rows = [];
  let server;
  try {
    for (const name of names) {
      if (network.includes(name) && !server) server = await startServer(env);
      console.log("▶", name);
      const started = new Date().toISOString();
      const result = run(command(name, full), {
        env,
        timeout: name === "soak" ? 7200000 : 720000,
      });
      const row = { ...meta, name, started, ...interpret(name, result, full) };
      rows.push(row);
      save(out + "/" + name + ".json", row);
      console.log(
        name,
        row.code,
        row.output.slice(row.code === 0 ? -150 : -1500),
      );
    }
  } finally {
    server?.kill();
  }
  return rows;
}
export function reportRows(meta, names, full) {
  return names.map((name) => {
    const file = out + "/" + name + ".json";
    assert(fs.existsSync(file), "缺报告 " + file);
    const r = JSON.parse(read(file));
    assert(
      r.name === name &&
        r.command === ["node", ...command(name, full)].join(" "),
      "命令不匹配 " + name,
    );
    const parsed = interpret(name, r, full);
    assert(
      parsed.count === r.count && parsed.skipped === r.skipped,
      "用例数不匹配",
    );
    return { ...parsed, digest: hash(read(file)) };
  });
}
