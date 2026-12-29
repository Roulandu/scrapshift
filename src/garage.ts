import { localize, english } from "./language";
import { Bench } from "./workbench";
import {
  choices,
  summary,
  fit,
  scheme,
  factory,
  backup,
  parseBackup,
  type Profile,
} from "./workshop";
import { labels, names, type Gear, type Slot } from "./match";
import {
  sound,
  app,
  active,
  save,
  decorate,
  btn,
  modal,
  overlay,
} from "./app-session";
export function garage() {
  const h = overlay.querySelector(".panel")?.scrollTop || 0;
  const focus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement.dataset.do
      : null;
  app.panel = "garage";
  overlay.hidden = false;
  overlay.className = "garage";
  overlay.innerHTML =
    '<section class="panel" aria-label="机甲工坊">' +
    app.bench.render(app.options) +
    '</section><div class="views"><span>拖动环视　滚轮缩放</span><button data-do="front">正面</button><button data-do="rear">背部</button><button data-do="detail">特写</button><button data-do="orbit">环视</button></div>';
  decorate();
  localize(overlay);
  const box = overlay.querySelector(".panel")!;
  box.scrollTop = h;
  if (focus)
    overlay
      .querySelector<HTMLElement>('[data-do="' + focus + '"]')
      ?.focus({ preventScroll: true });
}
export function paintPreview() {
  app.preview.kit = { ...active().kit };
  app.view.livery(active(), app.options.shop.parts);
}
function commit(text = "方案已应用", slot?: Slot) {
  paintPreview();
  app.bench.notice = text;
  if (slot) {
    const r = app.view.rigs[0];
    r.pending = slot;
    r.lock = 0.28;
    sound.effect({ id: 0, type: "swap", pos: app.preview.pos }, app.preview);
  }
  save();
  garage();
}
function remember() {
  if (app.bench.history.length >= 25) app.bench.history.shift();
  app.bench.history.push(structuredClone(active()));
}
function download() {
  const a = document.createElement("a");
  a.download =
    "SCRAPSHIFT-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  a.href = URL.createObjectURL(
    new Blob([backup(app.options)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function inspectBackup(file: File) {
  try {
    const load = parseBackup(await file.text());
    if (app.state !== "garage") return;
    app.pending = load;
    modal(
      "import",
      "恢复存档",
      "<p>备份含 " +
        load.games +
        " 局战绩、" +
        load.shop.parts.length +
        " 件战利品和 3 套方案。恢复后会替换当前本机进度与设置。建议先导出现有存档。</p>" +
        btn("export", "导出现有存档") +
        btn("confirm-import", "确认替换本机存档", true) +
        btn("back", "取消"),
      "RESTORE PROFILE",
    );
  } catch {
    if (app.state === "garage") {
      app.bench.notice = "备份无效，已保留当前进度";
      garage();
    }
  }
}
overlay.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (!el.dataset.dye || app.state !== "garage" || app.panel !== "garage")
    return;
  remember();
  active().paint[el.dataset.dye as "main" | "trim" | "light"] = el.value;
  commit("自定义涂装已应用");
});
export function assemble(id: string) {
  const sh = app.options.shop,
    d = active();
  const [cmd, key, side] = id.split("-");
  if (backupAction(cmd, id)) return;
  if (selectDesign(cmd, key, id, sh)) return;
  if (browseParts(cmd, key, id)) return;
  if (customize(cmd, key, d)) return;
  if (cameraAction(cmd)) return;
  equipPart(cmd, key, side, sh, d);
}
function backupAction(cmd: string, id: string) {
  if (cmd === "export") {
    download();
    return true;
  }
  if (cmd === "import") {
    const el = document.createElement("input");
    el.type = "file";
    el.accept = ".json";
    el.onchange = () => {
      if (el.files?.[0]) void inspectBackup(el.files[0]);
    };
    el.click();
    return true;
  }
  if (id === "confirm-import" && app.pending) {
    app.options = app.pending;
    app.options.english = english;
    app.pending = undefined;
    app.bench = new Bench();
    app.view.settings(app.options.quality);
    commit("备份已恢复");
    return true;
  }
  return false;
}
function selectDesign(
  cmd: string,
  key: string,
  id: string,
  sh: Profile["shop"],
) {
  if (cmd === "preset") {
    sh.active = Number(key);
    app.bench.history = [];
    commit("方案 0" + (sh.active + 1) + " 已启用");
    return true;
  }
  if (cmd === "undo" && app.bench.history.length) {
    sh.designs[sh.active] = app.bench.history.pop()!;
    commit("已撤销");
    return true;
  }
  if (id === "reset-design") {
    remember();
    sh.designs[sh.active] = factory();
    commit("本方案已重置，可撤销");
    return true;
  }
  return false;
}
function browseParts(cmd: string, key: string, id: string) {
  if (cmd === "tab") {
    app.bench.tab = Number(key);
    app.bench.notice = "";
    garage();
    return true;
  }
  if (cmd === "filter") {
    app.bench.filter = ["all", "right", "back", "legs"][Number(key)];
    app.bench.page = 0;
    garage();
    return true;
  }
  if (id === "newer" || id === "older") {
    app.bench.page += id === "older" ? -1 : 1;
    garage();
    return true;
  }
  return false;
}
function customize(cmd: string, key: string, d: ReturnType<typeof active>) {
  if (cmd === "helmet" || cmd === "shoulder" || cmd === "number") {
    remember();
    if (cmd === "number") d.number = (d.number + (key === "up" ? 1 : 99)) % 100;
    else d[cmd] = Number(key);
    app.view.orbit = false;
    app.view.angle = cmd === "helmet" ? 2.97 : cmd === "number" ? 3.33 : 2.59;
    app.view.hangarZoom = cmd === "helmet" ? 1.94 : 1.07;
    app.view.hangarTilt = 0.66;
    commit("机身已更新");
    return true;
  }
  if (cmd === "scheme" || cmd === "wear" || cmd === "clean") {
    remember();
    if (cmd === "scheme")
      d.paint = { ...scheme(Number(key)), clean: d.paint.clean };
    else d.paint.clean = cmd === "clean";
    commit("涂装已应用");
    return true;
  }
  return false;
}
function cameraAction(cmd: string) {
  if (["front", "rear", "detail", "orbit"].includes(cmd)) {
    app.view.orbit = cmd === "orbit" ? !app.view.orbit : false;
    if (cmd !== "orbit") {
      app.view.hangarTilt = cmd === "detail" ? 0.4 : 0;
      app.view.hangarZoom = cmd === "detail" ? 1.64 : 0;
      app.view.angle = cmd === "rear" ? 0.21 : cmd === "front" ? Math.PI : 2.72;
    }
    return true;
  }
  return false;
}
function equipPart(
  cmd: string,
  key: string,
  side: string,
  sh: Profile["shop"],
  d: ReturnType<typeof active>,
) {
  if (["prev", "next", "stock", "station", "mount"].includes(cmd)) {
    const s =
      cmd === "stock"
        ? app.bench.slot
        : ((cmd === "mount" ? side : key) as Slot);
    app.bench.slot = s;
    if (cmd === "station") {
      app.bench.tab = 0;
      garage();
      return;
    }
    const list = choices[s],
      t = cmd === "mount" ? sh.parts[Number(key) - 1] : undefined;
    const gear =
      t?.gear ??
      (cmd === "stock"
        ? (key as Gear)
        : list[
            (list.indexOf(d.kit[s]) + (cmd === "prev" ? -1 : 1) + list.length) %
              list.length
          ]);
    remember();
    fit(d, s, gear, t);
    app.view.orbit = false;
    if (s === "back") app.view.angle = 0.25;
    else if (s === "left") app.view.angle = 3.66;
    else app.view.angle = 2.78;
    commit(labels[s] + "已安装 " + (t ? summary(t) : names[gear]), s);
  }
}
