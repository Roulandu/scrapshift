import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  read,
  graph,
  impact,
  modules,
  validateRegistry,
  metric,
} from "./graph.mjs";
import { documents, links, generated } from "./documents.mjs";
import { run, interpret } from "./runner.mjs";
import { judge, validRed } from "./policy.mjs";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
test("真实协议生产者和副本消费者的隔离回归", () => {
  const g = graph(files);
  const hit = impact(["src/protocol.ts"], [g]);
  assert(
    hit.tasks.includes("replica") &&
      hit.affected.includes("server") &&
      hit.affected.includes("client"),
  );
  const root = fs.mkdtempSync(path.resolve(".qa", "contract-"));
  try {
    for (const name of ["src", "tests"])
      fs.cpSync(name, path.join(root, name), { recursive: true });
    const file = path.join(root, "src/protocol.ts");
    const original = read(file);
    fs.writeFileSync(
      file,
      original.replace("evadeUntil: num(b.evadeUntil)", "evadeUntil: 0"),
    );
    const trial = (name) =>
      run(["--import", "tsx", "tests/" + name + ".ts"], { cwd: root });
    assert.equal(trial("crossfire").code, 0);
    const red = trial("replica");
    assert(
      validRed({ ...red, count: 1, skipped: 0 }, "0 !== 1.15"),
      red.output,
    );
    const meta = {
      sha: "isolated",
      base: "before",
      run: "fixture",
      attempt: "1",
    };
    assert.equal(
      judge(
        meta,
        ["replica"],
        [{ ...meta, ...red, name: "replica", count: 1, skipped: 0 }],
      ).status,
      "fail",
    );
    fs.writeFileSync(file, original);
    assert.equal(interpret("replica", trial("replica")).code, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("入口、平台、循环与跨模块访问", () => {
  const broken = structuredClone(modules);
  broken.battle.entry.push("src/missing.ts");
  assert.throws(() => validateRegistry(files, broken));
  const g = graph(files, modules, (f) =>
    f === "src/arena.ts"
      ? 'import "./main"; document.title="x";\n' + read(f)
      : read(f),
  );
  for (const key of ["越界", "平台", "循环"])
    assert(Object.keys(g.problems).some((x) => x.includes(key)));
});
test("导航、旧路径、断链和生成差异", () => {
  assert(documents(files).size);
  assert.throws(() => links("README.md", "[失效](missing.md)", files));
  assert.throws(
    () => documents(files, (f) => (f === generated ? "old" : read(f))),
    /过期/,
  );
});
test("局部、未知路径、配置及缺失依赖", () => {
  const g = graph(files);
  assert.deepEqual(impact(["src/vault.ts"], [g]).affected.sort(), [
    "app",
    "save",
  ]);
  for (const [file, data] of [
    ["other", g],
    ["src/match.ts", null],
    ["package.json", g],
  ]) {
    const p = impact([file], [data]);
    assert(
      p.reasons.length &&
        p.tasks.includes("takeover") &&
        p.tasks.includes("replica"),
    );
  }
});
test("质量边界及未执行套件", () => {
  const levels = { warn: {}, debt: {} };
  for (const n of [400, 401, 600, 601]) metric(levels, String(n), "lines", n);
  assert.deepEqual(Object.values(levels.warn), [401, 600]);
  assert.deepEqual(Object.values(levels.debt), [601]);
  assert.notEqual(interpret("rooms", { code: 0, output: "0 tests" }).code, 0);
});
