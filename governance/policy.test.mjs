import test from "node:test";
import assert from "node:assert/strict";
import {
  judge,
  validRed,
  reach,
  checkNames,
  compare,
  evidence,
  approve,
  validMessage,
} from "./policy.mjs";

const meta = { sha: "one", base: "zero", run: "1", attempt: "1" };
const good = {
  ...meta,
  name: "replica",
  code: 0,
  count: 1,
  output: "ok",
  skipped: 0,
};
const result = (patch = {}, opts = {}) =>
  judge(meta, ["replica"], [{ ...good, ...patch }], opts);
test("汇总要求精确候选、基线、批次和全部有效用例", () => {
  assert.equal(result().status, "pass");
  for (const patch of [
    { sha: "old" },
    { base: "old" },
    { run: "2" },
    { attempt: "2" },
    { name: "other" },
    { skipped: 1 },
    { count: 0 },
    { code: 1 },
    { output: "" },
  ])
    assert.equal(result(patch).status, "fail");
  assert.equal(judge(meta, ["replica", "rooms"], [good]).status, "fail");
  assert.equal(result({}, { stage: "red" }).status, "process");
});
test("关键交接、实际依赖和例外不能互相替代", () => {
  assert.equal(result({}, { pending: ["CHG"] }).status, "pending");
  const waiver = {
    ...meta,
    rule: "replica",
    until: "2099-01-01",
    reason: "硬件",
    risk: "未验证",
    alternative: "回放",
    approved: true,
  };
  assert.equal(result({ code: 1 }, { waivers: [waiver] }).status, "exception");
  for (const change of [
    { sha: "old" },
    { until: "2001-01-01" },
    { approved: false },
    { rule: "other" },
  ])
    assert.equal(
      result({ code: 1 }, { waivers: [{ ...waiver, ...change }] }).status,
      "fail",
    );
  assert.equal(result({ count: 0 }, { waivers: [waiver] }).status, "fail");
  assert.equal(
    approve(
      {
        author: "Roulandu",
        sha: "one",
        prediction: "中断",
        observed: "中断",
        proof: "log",
        decision: "通过",
      },
      "one",
    ),
    true,
  );
  assert.equal(approve({ author: "Roulandu", sha: "old" }, "one"), false);
});
test("红阶段只承认预登记断言失败", () => {
  const red = {
    code: 1,
    output: "AssertionError [ERR_ASSERTION]: 0 !== 1.15",
    count: 1,
    skipped: 0,
  };
  assert(validRed(red, "0 !== 1.15"));
  for (const patch of [
    { code: 0 },
    { count: 0 },
    { output: "module not found" },
    { output: "AssertionError: another" },
    { skipped: 1 },
  ])
    assert(!validRed({ ...red, ...patch }, "0 !== 1.15"));
});
test("依赖图选择消费方，丢失归属时退回全量", () => {
  const paths = { a: "core", b: "view", c: "other" };
  assert.deepEqual(reach(["b"], paths, { view: ["core"] }), ["view"]);
  assert.deepEqual(reach(["a"], paths, { view: ["core"] }), ["core", "view"]);
  assert.equal(reach(["x"], paths, {}), null);
  assert.equal(reach(["a"], paths, null), null);
});
test("中文编号及提交记录", () => {
  checkNames(["01-规则.md", "02-架构.md"]);
  for (const files of [["01-规则.md", "01-架构.md"], ["other.md"]])
    assert.throws(() => checkNames(files));
  assert.throws(() => validMessage("fix: change", new Set()));
});
test("按被测输入核对暂存证据，CI 和常规交接可待执行", () => {
  const log = {
    input: "tree",
    code: 0,
    count: 1,
    output: "passed",
    skipped: 0,
  };
  assert.doesNotThrow(() => evidence(log, "tree"));
  for (const x of [
    null,
    { ...log, input: "stale" },
    { ...log, output: "" },
    { ...log, count: 0 },
  ])
    assert.throws(() => evidence(x, "tree"));
});
test("存量债务、恶化和消除分别计算", () => {
  assert.deepEqual(compare({ a: 5, b: 3 }, { a: 5 }).removed, ["b"]);
  assert.deepEqual(compare({ a: 5 }, { a: 6, c: 1 }).worse, ["a", "c"]);
});
