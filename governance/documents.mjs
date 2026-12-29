import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { parse } from "yaml";
import { read, modules, rules } from "./graph.mjs";
import { checkNames, populated } from "./policy.mjs";

export const root = "00-项目文档/";
export const records = root + "08-变更与治理/01-变更记录/";
export const generated = root + "02-架构设计/02-模块边界与依赖规则.md";
export const gates = root + "06-测试与质量/03-质量门禁与例外规则.md";
export function tables() {
  return {
    [generated]: [
      "# 模块边界与依赖规则",
      "",
      "由 governance/modules.json 生成。执行 npm run docs:sync 更新。入口以外的文件仅供本模块使用，允许依赖列之外一律禁止。核心层不得调用 DOM、浏览器存储或 Node 平台接口。",
      "",
      "|模块及责任人|职责与平台|公开入口|允许依赖|必跑用例|",
      "|---|---|---|---|---|",
      ...Object.entries(modules).map(
        ([id, m]) =>
          "|" +
          [
            id + " · " + m.owner,
            m.purpose + " · " + m.platform,
            m.entry.join("、"),
            m.depends.join("、") || "无",
            m.tests.join("、"),
          ].join("|") +
          "|",
      ),
      "",
    ].join("\n"),
    [gates]: [
      "# 质量门禁与例外规则",
      "",
      "由 governance/rules.json 生成，执行 npm run docs:sync 更新。自动项由 governance/check.mjs 调用，人工项由仓库负责人核对。",
      "",
      "|编号|规则|触发条件|阶段|执行人或入口|通过条件|证据|失败处理|",
      "|---|---|---|---|---|---|---|---|",
      ...Object.entries(rules.checks).map(
        ([id, values]) =>
          "|" +
          [
            id,
            ...values,
            id === "HUM-01"
              ? "负责人签发的验收记录"
              : id === "TDD-01"
                ? "变更记录关联的红绿日志"
                : id === "CHG-01"
                  ? "evidence 及 Git 历史"
                  : "Actions 归档中的报告和日志",
            id === "HUM-01" ? "待验收" : "阻断并补证重跑",
          ].join("|") +
          "|",
      ),
      "",
      "规模预警只提示。例外不能覆盖缺失的证据、错误的版本、未执行任务或无法核实的来源。详见 [开发流程](../05-开发规范/01-开发流程与完成标准.md)。",
      "",
    ].join("\n"),
  };
}
export function links(file, body, files) {
  for (const m of body.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const ref = m[1].split(/[?#]/)[0];
    if (!ref || /^(https?:|mailto:)/.test(ref)) continue;
    const dest = path.posix.join(
      path.posix.dirname(file),
      decodeURIComponent(ref),
    );
    assert(files.includes(dest), file + " 断链 " + dest);
  }
}
export function documents(files, load = read) {
  const docs = files.filter((f) => f.startsWith(root));
  const groups = {},
    entries = new Map(),
    nav = load(root + "00-文档导航.md");
  for (const f of docs) {
    const parts = f.slice(root.length).split("/");
    parts.forEach((name, i) =>
      (groups[parts.slice(0, i).join("/")] ??= new Set()).add(name),
    );
    assert(f.endsWith(".md"), "仅接收编号 Markdown");
    assert(
      f.endsWith("00-文档导航.md") ||
        nav.includes("(" + f.slice(root.length) + ")"),
      "导航缺失 " + f,
    );
    const body = load(f);
    links(f, body, files);
    if (!f.startsWith(records)) continue;
    addRecord(f, body, entries);
  }
  for (const set of Object.values(groups)) checkNames([...set]);
  for (const [file, content] of Object.entries(tables()))
    assert(load(file) === content, "生成文件过期 " + file);
  for (const file of rules.legacy)
    assert(
      files.includes(file) && nav.includes("../" + file),
      "旧文档未映射 " + file,
    );
  assert(
    load("AGENTS.md").includes(root + "00-文档导航.md") &&
      load("AGENTS.md").includes("npm run check"),
    "Agent 入口",
  );
  for (const name of files.filter((x) => !x.includes("/") && x.endsWith(".md")))
    assert(
      name === "AGENTS.md" || rules.legacy.includes(name),
      "新增文档请编号入树 " + name,
    );
  workflow(load);
  return entries;
}
function workflow(load) {
  const wf = parse(load(".github/workflows/quality.yml"));
  assert(
    wf.on.push &&
      Object.hasOwn(wf.on, "workflow_dispatch") &&
      !wf.on.pull_request &&
      wf.jobs.delivery.if === "always()" &&
      wf.jobs.delivery.needs.includes("verify") &&
      wf.permissions.contents === "read",
    "CI 触发或汇总缺失",
  );
}
if (process.argv[2] === "generate") {
  for (const [file, content] of Object.entries(tables())) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}

function addRecord(f, body, entries) {
  const m = body.match(/~~~json\s*([\s\S]*?)~~~/);
  assert(m?.[1], "缺少结构化变更数据 " + f);
  const r = JSON.parse(m[1]);
  assert(
    r.id === "CHG-" + path.basename(f).slice(0, 12) &&
      !entries.has(r.id) &&
      /^CHG-\d{8}-\d{3}$/.test(r.id),
    "编号错误 " + f,
  );
  const fields =
    r.kind === "minor"
      ? ["scope", "reason", "acceptance"]
      : [
          "scope",
          "reason",
          "acceptance",
          "design",
          "preserve",
          "docs",
          "recovery",
          "risk",
          "validation",
        ];
  for (const key of fields) assert(populated(r[key]), r.id + " 缺少 " + key);
  assert(
    ["candidate", "red", "checkpoint"].includes(r.stage) &&
      Array.isArray(r.modules) &&
      Array.isArray(r.tests),
    "变更阶段及影响清单",
  );
  entries.set(r.id, { ...r, file: f });
}
