import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  hash,
  read,
  rules,
  modules,
  graph,
  impact,
  testPath,
  suites,
  unit,
} from "./graph.mjs";
import {
  evidence,
  validMessage,
  validRed,
  approve,
  populated,
} from "./policy.mjs";
import { run, command, interpret, save, out } from "./runner.mjs";
import { records } from "./documents.mjs";

export const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 33554432,
  }).trimEnd();
export const list = (...args) =>
  git(...args)
    .split("\0")
    .filter(Boolean);
export const filesAt = (ref) => list("ls-tree", "--name-only", "-rz", ref);
const show = (ref, file) => git("show", ref + ":" + file);
export function fingerprint(ref) {
  return hash(
    list("ls-tree", "-rz", ref)
      .filter((x) => !x.split("\t")[1].startsWith("evidence/"))
      .join("\0"),
  );
}
export function range(mode) {
  const env = process.env,
    sha = git("rev-parse", "HEAD");
  const staged = ["record", "staged", "message", "impact", "quick"].includes(
    mode,
  );
  const tree = staged ? git("write-tree") : sha;
  if (env.GITHUB_ACTIONS) assert(sha === env.GITHUB_SHA, "检出版本错误");
  const before = env.PUSH_BEFORE;
  const main =
    env.GITHUB_REF === "refs/heads/main" && env.GITHUB_EVENT_NAME === "push";
  const target = git("rev-parse", "origin/main");
  const base =
    main && /^[0-9a-f]{40}$/.test(before) && !/^0+$/.test(before)
      ? before
      : target === sha && !staged
        ? git("rev-parse", "HEAD^")
        : git("merge-base", target, sha);
  if (
    !main &&
    !staged &&
    env.GITHUB_REF?.startsWith("refs/heads/") &&
    target !== sha
  )
    assert(base === target, "先同步主分支");
  git("merge-base", "--is-ancestor", rules.baseline, sha);
  const changes = list("diff", "--no-renames", "--name-only", "-z", base, tree);
  return {
    tree,
    changes,
    files: filesAt(tree),
    meta: {
      sha,
      base,
      run: env.GITHUB_RUN_ID || "local",
      attempt: env.GITHUB_RUN_ATTEMPT || "1",
    },
    input: fingerprint(tree),
  };
}
export function analyze(range, full) {
  const {
    meta: { base },
    changes,
    files,
  } = range;
  const current = graph(files);
  let prior;
  const previous = filesAt(base);
  if (previous.includes("governance/modules.json")) {
    const old = JSON.parse(show(base, "governance/modules.json"));
    const changed = new Set(changes);
    try {
      prior = graph(previous, old, (f) =>
        changed.has(f) ? show(base, f) : read(f),
      );
    } catch (e) {
      console.warn("基线依赖不完整", e.message);
    }
  }
  return { current, plan: impact(changes, [current, prior], full) };
}
export function verifyCommits(entries, range) {
  const commits = git(
    "rev-list",
    "--reverse",
    range.meta.base + ".." + range.meta.sha,
  )
    .split("\n")
    .filter(Boolean);
  const ids = new Set(entries.keys()),
    used = new Set();
  for (const sha of commits) {
    const body = git("log", "-1", "--format=%B", sha);
    const refs = validMessage(body, ids);
    for (const id of refs) {
      const r = entries.get(id);
      assert(filesAt(sha).includes(r.file), "提交缺少记录 " + id);
      used.add(id);
    }
  }
  return used;
}
export function pick(entries, range, staged) {
  const selected = [...entries.values()].filter((r) =>
    range.changes.includes(r.file),
  );
  if (!staged) {
    const ids = verifyCommits(entries, range);
    for (const id of ids)
      if (!selected.includes(entries.get(id))) selected.push(entries.get(id));
  }
  assert(selected.length, "请新增或更新 " + records + " 中的变更记录");
  return selected;
}
export function classify(rows, range, plan) {
  const paths = range.changes.filter((f) => !f.startsWith("evidence/"));
  const critical = isCritical(paths, range);
  const governance = paths.some((f) =>
    /^(governance\/|\.github\/|\.githooks\/)/.test(f),
  );
  const behavior =
    changedBuild(paths, range) ||
    paths.some((f) =>
      /^(src\/|server\/|index\.html|public\/|scripts\/offline\.mjs|.*\.config\.)/.test(
        f,
      ),
    );
  const all = (key) => new Set(rows.flatMap((r) => r[key]));
  const touched = all("modules"),
    tests = all("tests");
  for (const id of plan.affected) assert(touched.has(id), "遗漏影响模块 " + id);
  for (const name of plan.tasks) assert(tests.has(name), "遗漏必跑 " + name);
  if (rows.every((r) => r.kind === "minor"))
    assert(
      paths.every((x) => x.endsWith(".md")),
      "低风险仅适用文档",
    );
  if (critical)
    assert(
      rows.some((r) => r.critical),
      "关键契约或共享状态必须登记方案和交接",
    );
  if (behavior || rows.some((r) => r.kind === "behavior"))
    assert(
      rows.some(
        (r) => r.tdd || (r.kind === "refactor" && populated(r.protection)),
      ),
      "缺少行为红绿证据或重构保护",
    );
  if (governance)
    assert(
      rows.some((r) => r.kind === "governance"),
      "需完整的门禁变更记录",
    );
  if (critical || behavior)
    assert(
      paths.some((f) => /^(00-项目文档\/0[1-7]|README|SERVER)/.test(f)) ||
        rows.some((r) => populated(r.noDocsReason)),
      "缺少受影响说明",
    );
  return { critical, behavior, governance };
}
export function policyDelta(range) {
  const {
    meta: { base },
    changes,
  } = range;
  if (
    base === rules.baseline &&
    !filesAt(base).includes("governance/rules.json")
  )
    return [];
  const old = JSON.parse(show(base, "governance/rules.json"));
  assert(old.baseline === rules.baseline, "生效基线不可移动");
  const oldModules = JSON.parse(show(base, "governance/modules.json"));
  const delta = Object.keys(old.limit).filter(
    (k) => !(rules.limit[k] <= old.limit[k]),
  );
  for (const [id, m] of Object.entries(oldModules))
    for (const key of ["tests", "consumers", "files"])
      if ((m[key] || []).some((x) => !modules[id]?.[key]?.includes(x)))
        delta.push(id + " " + key);
  for (const f of changes)
    if (
      /^(governance\/(.*\.mjs|rules.json|debt.json|modules.json)|\.github\/|\.githooks\/)/.test(
        f,
      )
    )
      delta.push(f);
  return delta;
}
export function proofPath(id) {
  return "evidence/" + id + "/preflight.json";
}
export function checkProof(row, range) {
  const file = proofPath(row.id);
  assert(range.files.includes(file), "缺少暂存证据 " + file);
  const data = JSON.parse(read(file));
  assert(
    data.id === row.id &&
      data.command ===
        "node --test --test-reporter=spec governance/policy.test.mjs",
    "预检命令错误",
  );
  evidence(interpret("policy", data), range.input);
}
export function tdd(row, range, record) {
  const t = row.tdd;
  assert(
    unit.includes(t.test) && populated(t.expected) && populated(t.acceptance),
    "TDD 用例和预期",
  );
  const file = testPath(t.test),
    testHash = hash(read(file).trimEnd());
  const pathFor = (phase) => "evidence/" + row.id + "/" + phase + ".json";
  const red = row.stage === "red";
  if (!red) checkAncestor(t, range, file, testHash, pathFor);
  const name = pathFor(red ? "red" : "green");
  let data;
  if (!record) verifyStored(name, t, range, testHash, red);
  if (record || process.env.GITHUB_ACTIONS) {
    const result = run(command(t.test));
    data = {
      ...result,
      acceptance: t.acceptance,
      input: range.input,
      testHash,
      skipped: 0,
      count: 1,
    };
    if (record) save(path.resolve(process.env.SOURCE_ROOT || ".", name), data);
    else save(out + "/tdd-" + row.id + ".json", data);
  } else data = JSON.parse(read(name));
  assert(
    data.input === range.input &&
      data.testHash === testHash &&
      data.acceptance === t.acceptance,
    "测试快照错误",
  );
  if (red) assert(validRed(data, t.expected), "未命中预期断言");
  else evidence(interpret(t.test, data), range.input);
}
export async function approvals(rows, meta, phase, changes = []) {
  const pending = [],
    waivers = [];
  for (const row of rows) {
    if (row.critical || changes.length) await checkPlan(row, changes);
    if (phase !== "delivery") continue;
    for (const item of [
      ...(row.critical ? [{ id: row.id, issue: row.handoverIssue }] : []),
      ...(row.requires || []),
    ]) {
      if (!item.issue) {
        pending.push(item.id);
        continue;
      }
      const proof = await get(item.issue);
      if (proof.id !== item.id || !approve(proof, meta.sha))
        pending.push(item.id);
    }
    for (const number of row.exceptions || []) {
      const proof = await get(number);
      if (proof.id === row.id && proof.decision === "通过")
        waivers.push({ ...proof, approved: true });
    }
  }
  return { pending, waivers };
}

function isCritical(paths, range) {
  return paths
    .filter((f) =>
      /^src\/(protocol|workshop|vault|match|operations)\.ts$|^server\/rooms\.ts$/.test(
        f,
      ),
    )
    .some((f) => {
      if (!range.files.includes(f) || !filesAt(range.meta.base).includes(f))
        return true;
      return (
        git(
          "diff",
          "-w",
          "--ignore-blank-lines",
          range.meta.base,
          range.tree,
          "--",
          f,
        ).length > 0
      );
    });
}

const get = async (number) => {
  assert(Number.isInteger(number) && number > 0, "需要 GitHub Issue 编号");
  const auth = process.env.GITHUB_TOKEN;
  const res = await fetch(
    "https://api.github.com/repos/Roulandu/scrapshift/issues/" + number,
    { headers: auth ? { Authorization: "Bearer " + auth } : {} },
  );
  assert(res.ok, "无法读取验收记录 " + number);
  const obj = await res.json();
  assert(obj.user.login === "Roulandu" && !obj.pull_request, "非负责人记录");
  return {
    ...JSON.parse(obj.body),
    author: obj.user.login,
    source: obj.html_url,
  };
};

async function checkPlan(row, changes) {
  const plan = await get(row.planIssue);
  assert(
    plan.id === row.id &&
      plan.version === row.version &&
      populated(row.version) &&
      plan.decision === "通过" &&
      populated(plan.proof),
    "方案未确认",
  );
  if (changes.length)
    assert(
      changes.every((x) => plan.scope?.includes(x)),
      "策略改动未授权",
    );
}

function changedBuild(paths, range) {
  if (!paths.includes("package.json")) return false;
  const a = JSON.parse(show(range.meta.base, "package.json"));
  const b = JSON.parse(read("package.json"));
  return (
    ["build", "build:server", "offline", "start", "release"].some(
      (k) => a.scripts[k] !== b.scripts[k],
    ) || JSON.stringify(a.dependencies) !== JSON.stringify(b.dependencies)
  );
}

function verifyStored(name, t, range, testHash, red) {
  const stored = JSON.parse(read(name));
  assert(
    stored.input === range.input &&
      stored.testHash === testHash &&
      stored.acceptance === t.acceptance,
    "缺少对应的提交前测试证据",
  );
  if (red) assert(validRed(stored, t.expected), "红证据不符");
  else evidence(interpret(t.test, stored), range.input);
}

function checkAncestor(t, range, file, testHash, pathFor) {
  assert(/^[0-9a-f]{40}$/.test(t.snapshot), "缺少红阶段提交");
  git("merge-base", "--is-ancestor", t.snapshot, range.meta.sha);
  assert(hash(show(t.snapshot, file)) === testHash, "红绿断言不一致");
  const old = JSON.parse(show(t.snapshot, pathFor("red")));
  assert(
    old.testHash === testHash &&
      old.input === fingerprint(t.snapshot) &&
      old.acceptance === t.acceptance &&
      validRed(old, t.expected),
    "红证据错误",
  );
  assert.deepEqual(JSON.parse(read(pathFor("red"))), old, "红日志被修改");
}
