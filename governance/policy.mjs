import assert from "node:assert/strict";

export const populated = (x) => typeof x === "string" && x.trim().length > 0;
export function checkNames(files) {
  const ids = new Set();
  for (const file of files) {
    const m =
      /^(\d{2}|\d{4}|\d{8}-\d{3})-[\w\u4e00-\u9fff]*[\u4e00-\u9fff][\w\u4e00-\u9fff-]*(?:\.md)?$/u.exec(
        file,
      );
    assert(m && !ids.has(m[1]), "文件名或编号冲突 " + file);
    ids.add(m[1]);
  }
}
export function validMessage(message, ids) {
  const [title, ...lines] = message.trim().split(/\r?\n/);
  assert(
    /^[\u4e00-\u9fff]{2,8}\([^)]+\)：.*[\u4e00-\u9fff]/u.test(title),
    "需要中文类型(范围)：摘要",
  );
  for (const field of [
    "原因",
    "修改范围",
    "主要修改",
    "验证",
    "防回归",
    "变更记录",
  ]) {
    const i = lines.findIndex((x) => x.startsWith(field + "："));
    const value =
      i >= 0 &&
      (lines[i].split("：").slice(1).join("：").trim() || lines[i + 1]?.trim());
    assert(
      value && !/^(待填|无|TODO|[- ]+|.{2,5}：)$/.test(value),
      "缺少 " + field,
    );
  }
  const refs = message.match(/CHG-\d{8}-\d{3}/g) || [];
  assert(refs.length && refs.every((x) => ids.has(x)), "缺少对应变更记录");
  return refs;
}
export function validRed(row, expected) {
  return (
    populated(expected) &&
    row?.code === 1 &&
    row.count === 1 &&
    row.skipped === 0 &&
    /AssertionError|ERR_ASSERTION/.test(row.output) &&
    row.output.includes(expected) &&
    !/MODULE_NOT_FOUND|SyntaxError|Cannot find module|ENOENT|ERR_MODULE/.test(
      row.output,
    )
  );
}
export function reach(files, owners, edges) {
  if (!edges || files.some((f) => !owners[f])) return null;
  const seen = new Set(files.map((f) => owners[f]));
  for (const target of seen)
    for (const [name, deps] of Object.entries(edges))
      if (deps.includes(target)) seen.add(name);
  return [...seen];
}
export function compare(before, after) {
  return {
    worse: Object.keys(after).filter((k) => after[k] > (before[k] ?? 0)),
    removed: Object.keys(before).filter((k) => !(k in after)),
    improved: Object.keys(after).filter((k) => after[k] < before[k]),
  };
}
export function evidence(row, input) {
  assert(
    row &&
      row.input === input &&
      row.code === 0 &&
      row.count > 0 &&
      row.skipped === 0 &&
      populated(row.output),
    "提交前证据过期、空白或未暂存",
  );
}
export function approve(record, sha) {
  return (
    record?.author === "Roulandu" &&
    record.sha === sha &&
    record.decision === "通过" &&
    [record.prediction, record.observed, record.proof].every(populated)
  );
}
export function judge(
  meta,
  required,
  rows,
  { pending = [], stage = "candidate", waivers = [] } = {},
) {
  const failures = [],
    exceptions = [];
  if (
    !required.length ||
    !["sha", "base", "run", "attempt"].every((k) => populated(meta[k]))
  )
    failures.push("缺少候选信息或任务");
  for (const name of required) {
    const found = rows.filter((r) => r.name === name),
      r = found[0];
    if (invalid(found, r, meta)) {
      failures.push(name);
      continue;
    }
    if (r.code === 0) continue;
    const exc = waivers.find(
      (w) =>
        w.rule === name &&
        w.sha === meta.sha &&
        w.approved === true &&
        [w.reason, w.alternative, w.risk].every(populated) &&
        Date.parse(w.until) > Date.now(),
    );
    if (exc) exceptions.push(name);
    else failures.push(name);
  }
  return {
    status: failures.length
      ? "fail"
      : stage !== "candidate"
        ? "process"
        : pending.length
          ? "pending"
          : exceptions.length
            ? "exception"
            : "pass",
    failures,
    pending,
    exceptions,
  };
}

function invalid(found, r, meta) {
  return (
    found.length !== 1 ||
    !Object.keys(meta).every((k) => r[k] === meta[k]) ||
    !(r.count > 0) ||
    r.skipped !== 0 ||
    !populated(r.output) ||
    !Number.isInteger(r.code)
  );
}
