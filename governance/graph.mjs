import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseSync } from "rolldown/experimental";
import * as prettier from "prettier";
import { compare, reach } from "./policy.mjs";

export const read = (file) => fs.readFileSync(file, "utf8");
export const json = (file) => JSON.parse(read(file));
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const rules = json("governance/rules.json");
export const modules = json("governance/modules.json");
export const unit =
  "crossfire last-run rally-checks induction drive simulation operations geometry workshop replica".split(
    " ",
  );
export const browser = ["pointer-isolation", "delivery", "language", "gallery"];
export const network = ["rooms", "takeover", "online"];
export const suites = [...unit, ...browser, ...network];
export const testPath = (name) =>
  "tests/" + name + (unit.includes(name) ? ".ts" : ".mjs");
const source = /^(src|server|scripts)\/.*\.(ts|mjs|css|ps1)$/;
export function ownersOf(files, registry) {
  const owners = {};
  for (const [k, m] of Object.entries(registry)) {
    for (const pattern of m.files) {
      const paths = pattern.endsWith("*")
        ? files.filter((f) => f.startsWith(pattern.slice(0, -1)))
        : [pattern];
      for (const f of paths) {
        assert(!owners[f], "重复归属 " + f);
        owners[f] = k;
      }
    }
  }
  return owners;
}
export function ast(file, code) {
  const result = parseSync(file, code);
  assert(
    !result.errors.length,
    file + " " + result.errors.map((x) => x.message),
  );
  return result.program;
}
export function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  if (node.type) visit(node);
  for (const part of Object.values(node))
    if (typeof part === "object") walk(part, visit);
}
export function graph(files, registry = modules, load = read) {
  const owners = ownersOf(files, registry),
    edges = {},
    imports = {},
    problems = {};
  let incomplete = false;
  for (const [name, m] of Object.entries(registry)) {
    edges[name] = [];
    for (const c of m.consumers || []) assert(registry[c], "未知消费方 " + c);
  }
  for (const f of files.filter(
    (x) => source.test(x) && /\.(ts|mjs)$/.test(x),
  )) {
    const owner = owners[f];
    if (!owner) {
      incomplete = true;
      continue;
    }
    const m = registry[owner],
      tree = ast(f, load(f));
    imports[f] = [];
    const state = { incomplete: false };
    scanTree(
      tree,
      { files, registry, f, m, owners, imports, edges, problems, owner },
      state,
    );
    if (state.incomplete) incomplete = true;
  }
  for (const [k, m] of Object.entries(registry))
    for (const c of m.consumers || [])
      if (!edges[c].includes(k)) edges[c].push(k);
  const visiting = new Set(),
    done = new Set();
  function visit(f) {
    if (visiting.has(f)) {
      problems["循环 " + f] = 1;
      return;
    }
    if (done.has(f)) return;
    visiting.add(f);
    for (const next of imports[f] || []) visit(next);
    visiting.delete(f);
    done.add(f);
  }
  for (const f of Object.keys(imports).sort()) visit(f);
  return { owners, edges, problems, incomplete };
}
export function impact(changes, graphs, full = false) {
  const affected = new Set(),
    reasons = [];
  const paths = changes.filter(
    (f) =>
      !f.startsWith("00-项目文档/") &&
      !f.startsWith("evidence/") &&
      !rules.legacy.includes(f),
  );
  if (full) reasons.push("全量验收");
  for (const g of graphs) {
    const hit = g && !g.incomplete && reach(paths, g.owners, g.edges);
    if (!hit) reasons.push("归属或依赖不完整");
    else for (const k of hit) affected.add(k);
  }
  if (
    paths.some((f) =>
      /^(governance|scripts|\.github|\.githooks|tests|package|tsconfig|index\.html|src\/(protocol|workshop|match)\.ts)/.test(
        f,
      ),
    )
  )
    reasons.push("共享契约、测试、构建或门禁变化");
  const names = reasons.length ? Object.keys(modules) : [...affected];
  const tasks = reasons.length
    ? suites
    : [...new Set(names.flatMap((k) => modules[k]?.tests || suites))];
  return { changes, affected: names, reasons: [...new Set(reasons)], tasks };
}
export function validateRegistry(files, registry = modules) {
  const owners = ownersOf(files, registry);
  for (const [k, m] of Object.entries(registry)) {
    assert(
      m.owner &&
        m.purpose &&
        m.platform &&
        m.entry.length &&
        m.tests.length &&
        files.includes(m.doc),
      k + " 模块信息",
    );
    for (const f of [...m.entry, ...m.files.filter((x) => !x.endsWith("*"))])
      assert(files.includes(f) && owners[f] === k, "无效入口 " + f);
    for (const t of m.tests)
      assert(
        suites.includes(t) && files.includes(testPath(t)),
        "无效用例 " + t,
      );
    for (const d of m.depends) assert(registry[d], "未知依赖 " + d);
  }
  for (const f of files.filter((x) => source.test(x)))
    assert(owners[f], "未登记 " + f);
}
export function metric(levels, id, key, value, config = rules) {
  if (value > config.limit[key]) levels.debt[id + " " + key] = value;
  else if (value > config.warn[key]) levels.warn[id + " " + key] = value;
}
const control =
  /^(IfStatement|For.*Statement|WhileStatement|DoWhileStatement|SwitchStatement|TryStatement)$/;
function measurements(f, code, tree, levels) {
  const lines = code
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !/^(\*|\/\/|\/\*)/.test(s));
  metric(levels, f, "lines", lines.length);
  const counts = {};
  walk(tree, (n) => {
    if (
      !/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(
        n.type,
      )
    )
      return;
    const name =
      n.id?.name ||
      code
        .slice(Math.max(0, n.start - 70), n.start)
        .split("\n")
        .pop()
        .trim()
        .slice(-35) ||
      "callback";
    const id = f + " " + name + "#" + (counts[name] = (counts[name] || 0) + 1);
    const body = code.slice(n.start, n.end);
    metric(
      levels,
      id,
      "function",
      body.split("\n").filter((l) => l.trim() && !l.trim().startsWith("//"))
        .length,
    );
    let cc = 1,
      depth = 0;
    function inspect(x, d) {
      if (
        !x ||
        typeof x !== "object" ||
        /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(
          x.type,
        )
      )
        return;
      if (control.test(x.type)) depth = Math.max(depth, ++d);
      if (
        /^(IfStatement|For.*Statement|WhileStatement|DoWhileStatement|ConditionalExpression|LogicalExpression|CatchClause)$/.test(
          x.type,
        ) ||
        (x.type === "SwitchCase" && x.test)
      )
        cc++;
      for (const y of Object.values(x))
        if (typeof y === "object") inspect(y, d);
    }
    inspect(n.body, 0);
    metric(levels, id, "complexity", cc);
    metric(levels, id, "nesting", depth);
  });
}
export async function quality(files, g, baseline) {
  const levels = { warn: {}, debt: { ...g.problems } },
    copies = new Map();
  for (const f of files
    .filter((f) =>
      /^(src|tests|server|scripts|governance)\/.*\.(ts|mjs|css)$/.test(f),
    )
    .sort()) {
    const code = read(f);
    const formatted = await prettier.format(code, { filepath: f });
    const flines = formatted.split("\n");
    if (formatted !== code)
      levels.debt[f + " format"] =
        code
          .split("\n")
          .reduce((sum, x, i) => sum + (flines[i] !== x ? 1 : 0), 0) +
          Math.abs(code.split("\n").length - formatted.split("\n").length) || 1;
    if (f.endsWith(".css")) continue;
    const tree = ast(f, code);
    measurements(f, code, tree, levels);
    const lines = code
      .split("\n")
      .map((x) => x.trim())
      .filter((x) => x.length > 5 && !x.startsWith("//"));
    for (let i = 0; i + 12 <= lines.length; i++) {
      const key = hash(lines.slice(i, i + 12).join("\n")).slice(0, 16);
      if (copies.has(key))
        levels.debt["重复 " + key + " " + copies.get(key) + " " + f] = 1;
      else copies.set(key, f);
    }
  }
  return { ...levels, ...compare(baseline, levels.debt) };
}

function scanTree(tree, context, state) {
  const { f, m, problems } = context;
  walk(tree, (n) => {
    if (
      m.platform === "core" &&
      n.type === "Identifier" &&
      /^(window|document|indexedDB|localStorage|navigator)$/.test(n.name)
    )
      problems[f + " 使用平台接口 " + n.name] = 1;
    if (
      ![
        "ImportDeclaration",
        "ExportNamedDeclaration",
        "ExportAllDeclaration",
        "ImportExpression",
      ].includes(n.type)
    )
      return;
    if (!n.source) return;
    const spec = n.source.value;
    if (!spec) {
      state.incomplete = true;
      return;
    }
    if (!spec.startsWith(".")) {
      if (m.platform === "core" && /^(node:|@babylonjs|ws$)/.test(spec))
        problems[f + " 引入 " + spec] = 1;
      return;
    }
    return addEdge(n, spec, context, state);
  });
}
function addEdge(n, spec, context, state) {
  const { files, registry, f, m, owners, imports, edges, problems, owner } =
    context;
  const raw = path.posix.join(path.posix.dirname(f), spec.split("?")[0]);
  if (raw.startsWith("assets/")) {
    assert(files.includes(raw), raw);
    return;
  }
  const to = [raw, raw + ".ts", raw + ".mjs", raw + "/index.ts"].find((x) =>
    files.includes(x),
  );
  if (!to || !owners[to]) {
    state.incomplete = true;
    problems[f + " 未解析 " + spec] = 1;
    return;
  }
  const target = owners[to];
  if (
    n.importKind !== "type" &&
    n.exportKind !== "type" &&
    !(
      n.specifiers?.length && n.specifiers.every((x) => x.importKind === "type")
    )
  )
    imports[f].push(to);
  if (owner === target) return;
  if (!edges[owner].includes(target)) edges[owner].push(target);
  if (!m.depends.includes(target) || !registry[target].entry.includes(to))
    problems[f + " 越界 " + to] = 1;
}
