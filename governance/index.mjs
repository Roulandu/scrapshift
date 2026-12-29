import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { git } from "./history.mjs";
import { read } from "./graph.mjs";

export function installHooks(install) {
  if (install) git("config", "--local", "core.hooksPath", ".githooks");
  assert.equal(
    git("config", "--get", "core.hooksPath"),
    ".githooks",
    "请执行 npm run hooks:install",
  );
  for (const h of ["pre-commit", "commit-msg"]) {
    const file = ".githooks/" + h;
    assert(fs.existsSync(file) && read(file).startsWith("#!/bin/sh\n"));
    assert(
      git("ls-files", "--stage", file).startsWith("100755"),
      "hook 缺少执行权限",
    );
  }
  assert.equal(process.versions.node.split(".")[0], "24", "请使用 Node 24");
  console.log("Git hooks、Node 和脚本入口正常", process.version);
}
export function inIndex(mode, extra) {
  fs.mkdirSync(".qa", { recursive: true });
  const here = process.cwd(),
    dir = fs.mkdtempSync(path.resolve(".qa", "index-"));
  try {
    assert(
      !git("ls-files", "--stage")
        .split("\n")
        .some((x) => x.startsWith("120000 ")),
      "不接收符号链接",
    );
    git(
      "checkout-index",
      "--all",
      "--prefix=" + dir.replaceAll("\\", "/") + "/",
    );
    assert(
      read("package-lock.json") === read(path.join(dir, "package-lock.json")),
      "锁文件与索引不一致",
    );
    const env = {
      ...process.env,
      SOURCE_ROOT: here,
      GIT_DIR: git("rev-parse", "--absolute-git-dir"),
      GIT_WORK_TREE: dir,
      INDEX_CHECK: "1",
    };
    if (env.GIT_INDEX_FILE)
      env.GIT_INDEX_FILE = path.resolve(env.GIT_INDEX_FILE);
    if (mode === "message") extra = [path.resolve(extra[0])];
    const child = spawnSync(
      process.execPath,
      ["governance/check.mjs", mode, ...extra],
      { cwd: dir, env, stdio: "inherit", windowsHide: true },
    );
    assert.equal(child.status, 0, "暂存树预检失败");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
