import { comparePolicy } from "./baseline.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  read,
  json,
  quality,
  validateRegistry,
  rules,
  modules,
} from "./graph.mjs";
import { documents } from "./documents.mjs";
import { judge, validMessage } from "./policy.mjs";
import {
  git,
  range,
  analyze,
  pick,
  policyDelta,
  proofPath,
  checkProof,
  classify,
  tdd,
  approvals,
} from "./history.mjs";
import {
  execute,
  run,
  command,
  interpret,
  reportRows,
  save,
  out,
} from "./runner.mjs";
import { installHooks, inIndex } from "./index.mjs";

const [mode = "quick", ...extra] = process.argv.slice(2);
const env = process.env;
const ci = env.GITHUB_ACTIONS === "true";
const full = mode === "full" || env.CHECK_FULL === "true";
const help =
  "quick 快检 | impact 影响 | record 生成暂存证据 | staged 预检 | ci 候选 | full 全量 | delivery 交付 | install/doctor 安装或检查 hooks";
function ensureLock() {
  const lock = json("package-lock.json").packages,
    pkg = json("package.json");
  assert.equal(process.versions.node.split(".")[0], rules.platforms.node);
  for (const key of ["dependencies", "devDependencies"]) {
    assert.deepEqual(pkg[key], lock[""][key], "依赖与锁文件不一致");
    for (const name of Object.keys(pkg[key])) {
      const found = fileURLToPath(
        new URL("../node_modules/" + name + "/package.json", import.meta.url),
      );
      const installed = fs.existsSync(found)
        ? found
        : path.join(
            env.SOURCE_ROOT || ".",
            "node_modules",
            name,
            "package.json",
          );
      assert.equal(
        json(installed).version,
        lock["node_modules/" + name].version,
        "依赖未同步 " + name,
      );
    }
  }
  for (const [name, p] of Object.entries(lock))
    if (name)
      assert(
        p.resolved?.startsWith("https://registry.npmjs.org/") && p.integrity,
        "非锁定依赖 " + name,
      );
}
async function checkStatic(ctx, current) {
  ensureLock();
  validateRegistry(ctx.files);
  const data = await quality(ctx.files, current, json("governance/debt.json"));
  save(out + "/quality.json", data);
  console.log(
    "存量问题",
    Object.keys(data.debt).length,
    "预警",
    Object.keys(data.warn).length,
    "已消除",
    data.removed.length,
  );
  assert(!data.worse.length, "新增或恶化 " + data.worse.join("、"));
}
function recordProof(selected, ctx) {
  const result = interpret("policy", run(command("policy")));
  assert.equal(result.code, 0, result.output);
  for (const r of selected) {
    const proof = { id: r.id, input: ctx.input, ...result };
    save(path.resolve(env.SOURCE_ROOT || ".", proofPath(r.id)), proof);
    console.log("请暂存", proofPath(r.id));
  }
}
async function remoteDelivery(sha) {
  assert(!git("status", "--porcelain"), "只允许干净检出");
  const api = "https://api.github.com/repos/Roulandu/scrapshift";
  const get = async (url) => {
    const auth = env.GITHUB_TOKEN || env.GH_TOKEN;
    const res = await fetch(api + url, {
      redirect: "error",
      headers: auth ? { Authorization: "Bearer " + auth } : {},
    });
    assert(res.ok, "GitHub 验收查询失败 " + res.status);
    return res.json();
  };
  const head = await get("/commits/main");
  assert.equal(head.sha, sha, "待交付版本不在主线");
  const query = await get(
    "/actions/workflows/quality.yml/runs?branch=main&head_sha=" +
      sha +
      "&event=push",
  );
  const last = query.workflow_runs[0];
  assert(
    last?.conclusion === "success" && last.head_sha === sha,
    "未找到该版本成功的主线验收",
  );
  const { jobs } = await get(
    "/actions/runs/" + last.id + "/attempts/" + last.run_attempt + "/jobs",
  );
  for (const name of ["verify", "scrapshift-delivery"])
    assert(
      jobs.some(
        (j) =>
          j.name === name && j.conclusion === "success" && j.head_sha === sha,
      ),
      "缺失有效任务 " + name,
    );
  const { artifacts } = await get("/actions/runs/" + last.id + "/artifacts");
  for (const prefix of ["decision", "evidence"])
    assert(
      artifacts.some(
        (a) =>
          !a.expired &&
          a.size_in_bytes > 0 &&
          a.name === prefix + "-" + sha + "-" + last.run_attempt,
      ),
      "归档缺失或已过期",
    );
  console.log("主线验收通过", last.html_url);
  if (extra.includes("--package")) verifiedSource(sha);
}
function verifiedSource(sha) {
  const target = path.resolve(".qa", "accepted-" + sha + ".zip");
  fs.mkdirSync(".qa", { recursive: true });
  assert(!fs.existsSync(target), "已存在同版本归档 " + target);
  git("archive", "--format=zip", "--output=" + target, sha);
  console.log("已导出已验收的源码快照", target);
}
async function summary(ctx, selected, names, stage) {
  const { meta } = ctx;
  const plan = json(out + "/plan.json");
  assert.deepEqual(plan.meta, meta, "验收批次不符");
  assert.deepEqual(plan.names, names, "必跑任务不符");
  assert.equal(plan.input, ctx.input, "测试输入不符");
  const manual = await approvals(selected, meta, "delivery", policyDelta(ctx));
  const rows = reportRows(meta, names, full);
  const result = judge(meta, names, rows, { stage, ...manual });
  const record = {
    meta,
    stage,
    ...result,
    raw: rows.map(({ name, code, count, skipped, digest }) => ({
      name,
      code,
      count,
      skipped,
      digest,
    })),
    url: plan.url,
  };
  save(out + "/decision.json", record);
  console.log(JSON.stringify(record, null, 2));
  if (env.GITHUB_STEP_SUMMARY)
    fs.appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      "## 交付判定 " +
        result.status +
        "\n\n" +
        meta.sha +
        "\n\n" +
        rows
          .map(
            (x) =>
              "- " + x.name + " · 退出码 " + x.code + " · " + x.count + " 项",
          )
          .join("\n") +
        "\n",
    );
  assert.equal(env.VERIFY_RESULT, "success", "生产任务未成功");
  assert(
    ["pass", "exception"].includes(result.status),
    "禁止交付 " + result.status,
  );
}
async function main() {
  if (mode === "--help" || extra.includes("--help")) return console.log(help);
  if (["install", "doctor"].includes(mode))
    return installHooks(mode === "install");
  assert(
    [
      "quick",
      "impact",
      "staged",
      "record",
      "message",
      "ci",
      "delivery",
      "full",
    ].includes(mode),
    help,
  );
  if (!ci && mode === "delivery")
    return remoteDelivery(git("rev-parse", "HEAD"));
  if (
    !env.INDEX_CHECK &&
    ["record", "staged", "message", "impact"].includes(mode)
  )
    return inIndex(mode, extra);
  if (!ci && !env.INDEX_CHECK && ["ci", "full"].includes(mode)) {
    assert(!git("status", "--porcelain"), "请先提交或在隔离副本运行");
    return inIndex(mode, extra);
  }
  return verifyTree();
}
async function verifyTree() {
  fs.mkdirSync(out, { recursive: true });
  const ctx = range(mode),
    { current, plan } = analyze(ctx, full);
  if (mode === "impact") return console.log(JSON.stringify(plan, null, 2));
  const entries = documents(ctx.files);
  if (mode === "message")
    return validMessage(
      read(extra[0]),
      new Set(pick(entries, ctx, true).map((r) => r.id)),
    );
  if (mode !== "delivery") await checkStatic(ctx, current);
  if (mode === "quick") {
    for (const name of ["policy", "integration"]) {
      const result = interpret(name, run(command(name)));
      assert.equal(result.code, 0, result.output);
      console.log(result.output);
    }
    const type = run([
      path.resolve("node_modules/typescript/bin/tsc"),
      "--noEmit",
    ]);
    assert.equal(type.code, 0, type.output);
    return;
  }
  return checkChange(ctx, entries, plan);
}
async function checkChange(ctx, entries, plan) {
  const local = ["staged", "record"].includes(mode);
  const selected = pick(entries, ctx, local);
  classify(selected, ctx, plan);
  const delta = policyDelta(ctx);
  if (mode !== "delivery")
    delta.push(...((await comparePolicy(ctx, plan, delta)) || []));
  const stage = selected.some((x) => x.stage === "red")
    ? "red"
    : selected.some((x) => x.stage === "checkpoint")
      ? "checkpoint"
      : "candidate";
  if (mode !== "delivery")
    await approvals(selected, ctx.meta, "preflight", delta);
  for (const r of selected) {
    if (r.tdd && mode !== "delivery") tdd(r, ctx, mode === "record");
    if (mode !== "record") checkProof(r, ctx);
  }
  if (mode === "record") return recordProof(selected, ctx);
  if (local) return console.log("通过暂存预检", ctx.input);
  const names =
    stage === "red"
      ? ["policy"]
      : [
          "policy",
          "integration",
          "audit",
          "release",
          ...plan.tasks,
          ...(full ? ["soak"] : []),
        ];
  if (mode === "delivery") return summary(ctx, selected, names, stage);
  return testCandidate(ctx, plan, selected, names, stage);
}
async function testCandidate(ctx, plan, selected, names, stage) {
  const url = ci
    ? env.GITHUB_SERVER_URL +
      "/" +
      env.GITHUB_REPOSITORY +
      "/actions/runs/" +
      ctx.meta.run
    : "local";
  save(out + "/plan.json", {
    ...plan,
    names,
    stage,
    url,
    meta: ctx.meta,
    input: ctx.input,
    ids: selected.map((r) => r.id),
    node: process.version,
    platform: process.platform,
  });
  const rows = await execute(ctx.meta, names, full);
  const result = judge(ctx.meta, names, rows, { stage });
  if (!ci && env.SOURCE_ROOT)
    fs.cpSync(out, path.join(env.SOURCE_ROOT, out), { recursive: true });
  if (result.status === "fail" && !selected.some((r) => r.exceptions?.length))
    throw Error("失败任务 " + result.failures.join(","));
  console.log(stage === "red" ? "红阶段验证通过，禁止交付" : result.status);
}
try {
  await main();
} catch (e) {
  console.error(e.stack);
  if (ci) {
    const file = out + (mode === "delivery" ? "/decision.json" : "/error.json");
    if (!fs.existsSync(file))
      save(file, { status: "fail", sha: env.GITHUB_SHA, error: e.message });
  }
  process.exitCode = 1;
}
