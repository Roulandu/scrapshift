import {actions,defaults,binding,caption,keys,valid,Pad,type Action} from "./bindings";
const pad=new Pad();
let capture:Action|undefined;
let stick={x:0,z:0};
import {Recorder} from "./recorder";
let recorder=new Recorder();
import { Online } from "./online";
import { Training } from "./training";
import { tr, localize, language, english } from "./language";
import { fields, rules, teamLabel, scoreHint } from "./operations";
import { selectField } from "./arena";
import horizons from "../assets/horizons.webp?inline";
import "./style.css";
import "./bench.css";
import { Vault } from "./vault";
import { Bench } from "./workbench";
import {
  profile,
  choices,
  summary,
  recover,
  fit,
  scheme,
  factory,
  backup,
  parseBackup,
  type Profile,
  type Paint,
} from "./workshop";
import {
  createElement,
  Bot,
  Settings,
  Swords,
  Users,
  ChevronRight,
  ChevronsRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Gamepad2,
  MapPin,
  X,
  ChevronLeft,
} from "lucide";
import R from "@dimforge/rapier3d-compat";
import { Hud } from "./hud";
import { Sound } from "./sound";
import {
  Mech,
  Match,
  labels,
  names,
  slots,
  step,
  type Gear,
  type Slot,
  type Input,
} from "./match";
import { clamp } from "./arena";
import type { View } from "./render";
const icons = {
  Bot,
  Settings,
  Swords,
  Users,
  ChevronRight,
  ChevronsRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Gamepad2,
  MapPin,
  X,
  ChevronLeft,
};
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const canvas = $("#world") as HTMLCanvasElement,
  home = $("#home"),
  overlay = $("#overlay"),
  loading = $("#load");
const sound = new Sound();
let hud = new Hud($("#hud") as HTMLCanvasElement);
let state = "home",
  panel = "",
  view: View,
  match: Match,
  preview: Mech;
let options = profile();
let bench = new Bench();
const active = () => options.shop.designs[options.shop.active];
const vault = new Vault((msg) => {
  const warning = $("#storage-warning");
  warning.hidden = false;
  warning.textContent = tr(msg);
});
home.inert = true;
void vault.open().then((p) => {
  options = p;
  language(options.english);
  refresh();
  home.inert = false;
  net.invite();
});
function save() {
  vault.write(options);
  refresh();
}
function refresh() {
  $("#location").textContent =
    fields[options.field].name +
    "　/　" +
    teamLabel(options.mode) +
    " · " +
    rules[options.mode].name +
    "　›";
  $("#load small").textContent =
    fields[options.field].name + "　/　" + rules[options.mode].name;
  localize($("#location"));
  localize($("#load"));
  sound.volume = options.muted ? 0 : options.volume / 100;
  $("[data-do=audio]").replaceChildren(
    createElement(options.muted || !options.volume ? VolumeX : Volume2),
  );
  $("#level").textContent =
    "LV. " + String(1 + Math.floor(options.games / 3)).padStart(2, "0");
  $(".xp div").style.width = 12 + (options.games % 3) * 32 + "%";
}
function decorate() {
  document
    .querySelectorAll<HTMLElement>("[data-icon]")
    .forEach((e) =>
      e.replaceWith(createElement(icons[e.dataset.icon as keyof typeof icons])),
    );
}
decorate();
refresh();
for (let i = 0; i < 46; i++) {
  const f = document.createElement("i");
  f.style.cssText =
    "left:" +
    Math.random() * 96 +
    "%;animation-delay:-" +
    Math.random() * 9 +
    "s;animation-duration:" +
    (4 + Math.random() * 8) +
    "s";
  $("#dust").append(f);
}
const btn = (id: string, name: string, primary = false) =>
  '<button class="' +
  (primary ? "primary" : "secondary") +
  '" data-do="' +
  id +
  '">' +
  name +
  "</button>";
function modal(
  id: string,
  title: string,
  content: string,
  en: string,
  close = true,
) {
  capture=undefined;
  panel = id;
  overlay.hidden = false;
  overlay.className = id === "garage" ? "garage" : "";
  overlay.innerHTML =
    '<section class="panel">' +
    (close
      ? '<button aria-label="关闭" class="close" data-do="back"><i data-icon="X"></i></button>'
      : "") +
    "<small>" +
    en +
    "</small><h2>" +
    title +
    "</h2>" +
    content +
    "</section>";
  decorate();
  localize(overlay);
}
function hide() {
  overlay.hidden = true;
  overlay.className = "";
  panel = "";
}
let joined = "";
const net = new Online({
  design: active,
  settings: () => options,
  home: menu,
  screen: () => {
    state = "online";
    panel = "online";
    unlock();
    home.hidden = false;
    hud.canvas.hidden = true;
    getNetwork().hidden = true;
  },
  start: async (map, mode) => {
    options.field = map;
    options.mode = mode;
    await launch(true, false, true);
    return state === "warm" ? match : undefined;
  },
  ready: () => {
    if (state === "warm") {
      state = "play";
      last = performance.now();
      hide();
    }
  },
  result: () => {
    processEvents();
    result();
  },
});
function getNetwork() {
  return $("#network");
}
function menu() {
  if (net.live) net.disconnect();
  state = "home";
  home.hidden = false;
  hud.canvas.hidden = true;
  hide();
  view?.reset();
  unlock();
}
function operations() {
  const loc = fields[options.field],
    rule = rules[options.mode];
  const tiles = fields
    .map(
      (f, i) =>
        '<button class="terrain" data-do="field-' +
        i +
        '" aria-pressed="' +
        (i === options.field) +
        '" style="--tint:' +
        f.color +
        ";--sy:" +
        (i - 1) * 50 +
        '%"><i>0' +
        (i + 1) +
        "　/　" +
        f.tag +
        "</i><strong>" +
        f.name +
        "</strong><em>" +
        f.code +
        "</em></button>",
    )
    .join("");
  const list = rules
    .map(
      (r, i) =>
        '<button aria-pressed="' +
        (i === options.mode) +
        '" data-do="mode-' +
        i +
        '"><i>0' +
        (i + 1) +
        "</i>" +
        r.name +
        "</button>",
    )
    .join("");
  modal(
    "operations",
    "战术部署",
    '<div class="terrains">' +
      tiles +
      '</div><p class="geography">' +
      loc.brief +
      '</p><div class="modes">' +
      list +
      "</div><article><small>" +
      rule.code +
      "　/　" +
      teamLabel(options.mode) +
      "　/　" +
      Math.floor(rule.duration / 60) +
      " 分" +
      (rule.duration % 60 ? " 30 秒" : "") +
      "　/　" +
      scoreHint(options.mode) +
      "</small><h3>" +
      rule.hint +
      "</h3><p>" +
      rule.detail +
      '</p></article><div class="actions">' +
      btn("shuffle", "随机组合") +
      btn("play", "部署至" + loc.name + "　›", true) +
      "</div>",
    "COMBAT OPERATIONS　 /　 04 × 05",
  );
  overlay.className = "operations";
  overlay.style.setProperty("--skies", "url(" + horizons + ")");
}
function guide() {
  const guideKeys = [
    [keys.slice(0,4).map(k=>caption(options.bindings[k])).join(""), "移动"],
    [caption(options.bindings.KeyX),english?"Swap shoulder":"切换肩侧"],
    [caption(options.bindings.KeyV),english?"Priority core":"优先夺核"],
    ["鼠标", "转向与瞄准"],
    ["中键 / 左 Ctrl", "按住精瞄"],
    ["左键", "右臂开火"],
    ["右键", "左臂武器 / 持盾"],
    ["Shift", "喷射冲刺"],
    ["空格", "跳跃 / 长按飞行"],
    ["E", "夺核 / 右臂换装"],
    ["C", "安装到左臂"],
    ["Q", "垂直喷射 / 导弹"],
    ["F", "近战撞击"],
    ["R", "强制散热"],
    ["Tab", "战况与耐久"],
    ["Esc", "暂停 / 设置"],
  ];
  modal(
    "guide",
    "操作指南",
    "<p>" +
      rules[options.mode].name +
      " · " +
      rules[options.mode].hint +
      "。" +
      rules[options.mode].detail +
      " " +
      fields[options.field].brief +
      '</p><div class="keys">' +
      guideKeys
        .map(([k, t]) => '<div class="row"><kbd>' + k + "</kbd>" + t + "</div>")
        .join("") +
      "</div><p>瞄准敌方四肢或背部拆下装备。靠近掉落物，按 E 拾取，背包与底盘会自动匹配部位。双臂失效时用左键发射脉冲。</p>",
    "FIELD MANUAL",
  );
}
function keyMenu(){
  capture=undefined;
  modal("keys",english?"Key bindings":"按键设置",'<div class="keys rebind">'+keys.map(k=>'<div class="row"><button class="secondary" data-do="bind-'+k+'">'+caption(options.bindings[k])+'</button>'+actions[k][+english]+'</div>').join("")+'</div><p>'+(english?"Select a key, then press a new key. Esc cancels. G/T/B are reserved for the range.":"点按键后输入新键，重复绑定会交换。Esc 取消，G、T、B 为靶场保留键。")+'</p>'+btn("defaults",english?"Restore defaults":"恢复默认按键")+btn("settings","完成",true),"PILOT  /  INPUT");
}
function settings() {
  const slider = (
    k: "sensitivity" | "vertical" | "chase" | "lens" | "volume" | "shake" | "recoil" | "fine",
    title: string,
  ) =>
    '<label class="row">' +
    title +
    '<input type="range" data-key="' +
    k +
    '" value="' +
    options[k] +
    '" min="0" max="100"><b>' +
    options[k] +
    "</b></label>";
  const select = (k: "quality" | "gpu" | "classic" | "dynamic", title: string, items: string[]) =>
    '<label class="row">' +
    title +
    '<select data-key="' +
    k +
    '">' +
    items
      .map(
        (t, i) =>
          '<option value="' +
          i +
          '" ' +
          (options[k] === i ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>";
  modal(
    "settings",
    "游戏设置",
    select("classic",english?"Handling (offline)":"驾驶模式（离线）",english?["Inertia","Classic 5.0"]:["惯性驾驶","经典 5.0"])+
      btn("keys",english?"Key bindings":"按键设置")+
      slider("sensitivity", english?"Horizontal sensitivity":"水平灵敏度") +
      slider("vertical", english?"Vertical sensitivity":"垂直灵敏度") +
      slider("chase", english?"Camera distance":"跟随距离") +
      slider("lens", english?"Field of view":"视野范围") +
      select("dynamic",english?"Dynamic FOV":"动态视野",english?["Off","On"]:["关闭","开启"])+
      slider("fine", "精瞄灵敏度") +
      slider("recoil", "镜头后坐") +
      slider("shake", "镜头震动") +
      slider("volume", "音效音量") +
      select("quality", "画面质量", ["流畅", "自适应", "高清"]) +
      select("gpu", "渲染器", ["WebGL 2", "WebGPU 优先"]) +
      "<p>画质即时生效。更换渲染器后，请刷新页面。WebGPU 不可用时将尝试 WebGL 2。</p>" +
      btn("back", "完成", true),
    "SYSTEM CONFIG",
  );
}
overlay.oninput = (e) => {
  const el = e.target as HTMLInputElement,
    k = el.dataset.key as
      | "sensitivity" | "vertical" | "chase" | "lens" | "dynamic" | "classic"
      | "shake"
      | "volume"
      | "quality"
      | "gpu"
      | "fine"
      | "recoil";
  if (!k) return;
  options[k] = Number(el.value);
  if (el.nextElementSibling) el.nextElementSibling.textContent = el.value;
  if (k === "volume") {
    options.muted = false;
    sound.play(484, 235, 0.064, 0.22);
  }
  if (k === "quality") view?.settings(options.quality);
  save();
};
function garage() {
  const h = overlay.querySelector(".panel")?.scrollTop || 0;
  const focus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement.dataset.do
      : null;
  panel = "garage";
  overlay.hidden = false;
  overlay.className = "garage";
  overlay.innerHTML =
    '<section class="panel" aria-label="机甲工坊">' +
    bench.render(options) +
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
function paintPreview() {
  preview.kit = { ...active().kit };
  view.livery(active(), options.shop.parts);
}
function commit(text = "方案已应用", slot?: Slot) {
  paintPreview();
  bench.notice = text;
  if (slot) {
    const r = view.rigs[0];
    r.pending = slot;
    r.lock = 0.28;
    sound.effect({ id: 0, type: "swap", pos: preview.pos }, preview);
  }
  save();
  garage();
}
function remember() {
  if (bench.history.length >= 25) bench.history.shift();
  bench.history.push(structuredClone(active()));
}
let pending: Profile | undefined;
function download() {
  const a = document.createElement("a");
  a.download =
    "SCRAPSHIFT-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  a.href = URL.createObjectURL(
    new Blob([backup(options)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function inspectBackup(file: File) {
  try {
    const load = parseBackup(await file.text());
    if (state !== "garage") return;
    pending = load;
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
    if (state === "garage") {
      bench.notice = "备份无效，已保留当前进度";
      garage();
    }
  }
}
overlay.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (!el.dataset.dye || state !== "garage" || panel !== "garage") return;
  remember();
  active().paint[el.dataset.dye as "main" | "trim" | "light"] = el.value;
  commit("自定义涂装已应用");
});
function assemble(id: string) {
  const sh = options.shop,
    d = active();
  const [cmd, key, side] = id.split("-");
  if (cmd === "export") {
    download();
    return;
  }
  if (cmd === "import") {
    const el = document.createElement("input");
    el.type = "file";
    el.accept = ".json";
    el.onchange = () => {
      if (el.files?.[0]) void inspectBackup(el.files[0]);
    };
    el.click();
    return;
  }
  if (id === "confirm-import" && pending) {
    options = pending;
    options.english = english;
    pending = undefined;
    bench = new Bench();
    view.settings(options.quality);
    commit("备份已恢复");
    return;
  }
  if (cmd === "preset") {
    sh.active = Number(key);
    bench.history = [];
    commit("方案 0" + (sh.active + 1) + " 已启用");
    return;
  }
  if (cmd === "undo" && bench.history.length) {
    sh.designs[sh.active] = bench.history.pop()!;
    commit("已撤销");
    return;
  }
  if (id === "reset-design") {
    remember();
    sh.designs[sh.active] = factory();
    commit("本方案已重置，可撤销");
    return;
  }
  if (cmd === "tab") {
    bench.tab = Number(key);
    bench.notice = "";
    garage();
    return;
  }
  if (cmd === "filter") {
    bench.filter = ["all", "right", "back", "legs"][Number(key)];
    bench.page = 0;
    garage();
    return;
  }
  if (id === "newer" || id === "older") {
    bench.page += id === "older" ? -1 : 1;
    garage();
    return;
  }
  if (cmd === "helmet" || cmd === "shoulder" || cmd === "number") {
    remember();
    if (cmd === "number") d.number = (d.number + (key === "up" ? 1 : 99)) % 100;
    else d[cmd] = Number(key);
    view.orbit = false;
    view.angle = cmd === "helmet" ? 2.97 : cmd === "number" ? 3.33 : 2.59;
    view.hangarZoom = cmd === "helmet" ? 1.94 : 1.07;
    view.hangarTilt = 0.66;
    commit("机身已更新");
    return;
  }
  if (cmd === "scheme" || cmd === "wear" || cmd === "clean") {
    remember();
    if (cmd === "scheme")
      d.paint = { ...scheme(Number(key)), clean: d.paint.clean };
    else d.paint.clean = cmd === "clean";
    commit("涂装已应用");
    return;
  }
  if (["front", "rear", "detail", "orbit"].includes(cmd)) {
    view.orbit = cmd === "orbit" ? !view.orbit : false;
    if (cmd !== "orbit") {
      view.hangarTilt = cmd === "detail" ? 0.4 : 0;
      view.hangarZoom = cmd === "detail" ? 1.64 : 0;
      view.angle = cmd === "rear" ? 0.21 : cmd === "front" ? Math.PI : 2.72;
    }
    return;
  }
  if (["prev", "next", "stock", "station", "mount"].includes(cmd)) {
    const s =
      cmd === "stock" ? bench.slot : ((cmd === "mount" ? side : key) as Slot);
    bench.slot = s;
    if (cmd === "station") {
      bench.tab = 0;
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
    view.orbit = false;
    if (s === "back") view.angle = 0.25;
    else if (s === "left") view.angle = 3.66;
    else view.angle = 2.78;
    commit(labels[s] + "已安装 " + (t ? summary(t) : names[gear]), s);
  }
}
const held = new Set<string>(),
  pressed = new Set<string>();
function unlock() {
  sound.ambience();
  if (document.pointerLockElement) document.exitPointerLock();
  held.clear();
  pressed.clear();
}
function lock() {
  canvas.focus({ preventScroll: true });
  try {
    canvas.requestPointerLock?.()?.catch(() => {});
  } catch {}
}
function pause() {
  net.stopInput();
  state = "pause";
  unlock();
  modal(
    "pause",
    net.live ? "联机对局仍在进行" : "战斗暂停",
    (net.live
      ? "<p>" +
        (english
          ? "AI will take over while you are away. Invite a friend to take a free seat."
          : "离开操作约 2.5 秒后由 AI 代驾。好友可通过链接中途加入空位。") +
        '</p><div class="netjoin"><input id="share" readonly aria-label="Invite link"><button class="secondary" data-net="copy">' +
        (english ? "Copy invite" : "复制邀请链接") +
        '</button></div><div id="netError" role="status"></div>'
      : "") +
      btn("resume", "继续战斗", true) + btn("telemetry",english?"Export local run data":"导出本局数据") +
      (match instanceof Training ? btn("garage", "返回工坊") : "") +
      btn("settings", "游戏设置") +
      btn("guide", "操作指南") +
      btn("home", "返回主菜单"),
    net.live ? "ONLINE　/　" + net.id : "PAUSED",
    false,
  );
  if (net.live) ($("#share") as HTMLInputElement).value = net.url;
}
function back() {
  if(panel==="keys"){capture=undefined;settings();return}
  if (state === "online" || state === "warm") {
    net.exit();
    return;
  }
  if (panel === "import") {
    pending = undefined;
    garage();
  } else if (panel === "garage") menu();
  else if (panel === "pause") resume();
  else if (state === "pause") pause();
  else if (state === "home") hide();
}
function result() {
  getNetwork().hidden = true;
  state = "result";
  view.optics.focus(view.quality > 0);
  view.engine.beginFrame();
  view.scene.render();
  view.engine.endFrame();
  unlock();
  options.games++;
  options.wins += +(match.winner === 0);
  save();
  const m = match.player;
  const loot = options.shop.parts.filter((t) => t.match === options.shop.match);
  modal(
    "result",
    match.winner ? "战斗失利" : "战斗胜利",
    "<p>" +
      fields[options.field].name +
      "　/　" +
      match.rule.name +
      "</p><h2>" +
      match.score.join("　:　") +
      "</h2>" +
      [
        ["击毁", m.kills],
        ["被击毁", m.deaths],
        ["安装模块", m.salvage],
        [english?"Disarms / Stolen / Reversals":"拆除 / 夺装 / 反杀", [recorder.stats.breaks, recorder.stats.stolen, recorder.stats.counters].join(" · ")],
        [match.rule.action, m.captures],
      ]
        .map(([k, v]) => '<div class="row">' + k + "<b>" + v + "</b></div>")
        .join("") +
      "<p>本局入库 " +
      loot.length +
      " 件　" +
      loot.slice(-4).map(summary).join("　") +
      "</p>" +
      (net.live
        ? btn("return-room", "返回房间", true) + btn("home", "返回主菜单")
        : btn("garage", "前往机甲工坊") +
          '<div class="actions">' +
          btn("home", "主菜单") +
          btn("operations", "更换战场") +
          btn("play", "再来一局", true) +
          "</div>"),
    "MATCH REPORT",
    false,
  );
}
function resume() {
  state = "play";
  hide();
  last = performance.now();
  lock();
}
let last = performance.now(),
  acc = 0,
  samples = 0,
  sampleTime = 0;
async function launch(play: boolean, practice = false, online = false) {
  if (state === "load") return;
  state = "load";
  hide();
  loading.hidden = false;
  refresh();
  if (play && !online) lock();
  try {
    const location = play && !practice ? options.field : 0;
    if (practice) $("#load small").textContent = tr("工坊试射");
    selectField(location);
    if (view && view.location !== location) {
      view = view.rebuild();
      view.settings(options.quality);
    }
    if (!view) {
      const { create } = await import("./render");
      await R.init();
      view = await create(canvas, !!options.gpu);
      view.settings(options.quality);
    }
    view.config=options;view.shoulder=1;view.sideBlend=1;
    view.reset();
    match?.dispose();
    match = practice
      ? new Training(active().kit)
      : new Match(undefined, play ? options.mode : 0, { ...active().kit });
    if (play && !practice) {
      const key = online ? net.id + "/" + net.room?.round : "";
      if (!online || key !== joined) options.shop.match++;
      joined = key;
      save();
    } else if (!practice) bench = new Bench();
    recorder=new Recorder();
    hud = new Hud(hud.canvas);
    hud.canvas.hidden = !play;
    home.hidden = true;
    preview = new Mech(0);
    paintPreview();
    view.orbit = false;
    view.angle = 2.796;
    view.hangarZoom = 0;
    view.hangarTilt = 0;
    view.draw(match, 0, 0, play ? undefined : preview);
    state = online ? "warm" : play ? "play" : "garage";
    if (!play) garage();
    last = performance.now();
    acc = sampleTime = samples = 0;
  } catch (e) {
    console.error(e);
    menu();
    modal(
      "error",
      "无法启动 3D 战场",
      "<p>请启用浏览器硬件加速，并检查 WebGL 2 支持。</p>" +
        btn("back", "返回", true),
      "ENGINE ERROR",
    );
  } finally {
    loading.hidden = true;
  }
}
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-do]");
  if (!b) return;
  const id = b.dataset.do!;
  if(id==="telemetry"){recorder.export(match);return}
  sound.start();
  sound.play(640, 285, 0.12, 0.22);
  if (state === "garage") assemble(id);
  if (id === "language") {
    options.english = !english;
    if (!vault.usable || vault.conflict) {
      language(!english);
      refresh();
      return;
    }
    save();
    void vault.queue.then(() => window.location.reload());
    return;
  }
  if (id === "online") {
    net.open();
    return;
  }
  if (id === "return-room") {
    net.draw();
    return;
  }
  if (id === "operations") {
    if (state === "result") menu();
    operations();
  }
  if (id.startsWith("field-") || id.startsWith("mode-") || id === "shuffle") {
    if (id === "shuffle") {
      options.field = (options.field + 1 + Math.floor(Math.random() * 3)) % 4;
      options.mode = (options.mode + 1 + Math.floor(Math.random() * 4)) % 5;
    } else if (id.startsWith("field-"))
      options.field = Number(id.split("-")[1]);
    else options.mode = Number(id.split("-")[1]);
    save();
    operations();
  }
  if (id === "audio") {
    options.muted = !options.muted;
    if (!options.volume) {
      options.volume = 48;
      options.muted = false;
    }
    save();
  }
  if (id === "full") {
    (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch(() => {});
  }
  if (id === "practice") void launch(true, true);
  if (id === "play" || id === "garage") void launch(id === "play");
  if(id==="keys")keyMenu();
  if(id==="defaults"){options.bindings=defaults();save();keyMenu()}
  if(id.startsWith("bind-")){keyMenu();capture=id.slice(5) as Action;$('[data-do="'+id+'"]').textContent="…"}
  if (id === "settings") settings();
  if (id === "guide") guide();
  if (id === "home") menu();
  if (id === "back") back();
  if (id === "resume") resume();
});
document.onfullscreenchange = () =>
  $("[data-do=full]").replaceChildren(
    createElement(document.fullscreenElement ? Minimize : Maximize),
  );
window.onresize = () => {
  view?.resize();
  hud.resize();
};
window.onblur = () => {
  if (state === "play") pause();
};
document.onvisibilitychange = () => {
  if (document.hidden && state === "play") pause();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && state === "play") pause();
};
window.onkeydown = (e) => {
  if(capture&&panel==="keys"){
    e.preventDefault();
    if(e.code==="Escape"){keyMenu();return}
    if(!valid(e.code)||e.repeat)return;
    const other=binding(options.bindings,e.code);
    if(other)options.bindings[other]=options.bindings[capture];
    options.bindings[capture]=e.code;save();keyMenu();return;
  }
  if (e.code === "Escape" && !e.repeat) {
    if (state === "play") pause();
    else back();
    return;
  }
  if (state !== "play") return;
  if (e.ctrlKey || ["Space", "Tab", "AltLeft", "ControlLeft"].includes(e.code))
    e.preventDefault();
  if (!e.repeat && match instanceof Training) {
    if (e.code === "KeyG") match.moving = !match.moving;
    if (e.code === "KeyT") {
      match.resetRange();
      view.reset();
      view.livery(active(), options.shop.parts);
    }
    if (e.code === "KeyB") {
      unlock();
      void launch(false);
      return;
    }
  }
  const key=binding(options.bindings,e.code);if(!key)return;
  e.preventDefault();if (!e.repeat) {pressed.add(key);recorder.press()}
  held.add(key);
};
window.onkeyup = (e) => {
  held.delete(binding(options.bindings,e.code)??e.code);
};
canvas.oncontextmenu = (e) => e.preventDefault();
window.addEventListener(
  "pointerdown",
  (e) => {
    if (state !== "play" || e.target !== canvas || e.button > 2) return;
    e.preventDefault();
    if (!document.pointerLockElement) lock();
    if (net.running && e.button !== 1) {
      const hand = e.button === 2 ? "left" : "right",
        gun = match.player.kit[hand];
      if (
        !match.player.dead &&
        match.player.cd[hand] <= 0 &&
        gun !== "empty" &&
        gun !== "shield"
      ) {
        // Immediate trigger take-up; muzzle, recoil and damage wait for the server.
        sound.play(890, 316, 0.043, 0.112, e.button === 2 ? -0.34 : 0.34, true);
        view.rigs[0].spin[e.button === 2 ? 1 : 0] = 0.28;
      }
    }
    recorder.press();
    held.add("M" + e.button);
    pressed.add("M" + e.button);
  },
  true,
);
window.addEventListener("pointerup", (e) => held.delete("M" + e.button), true);
window.addEventListener(
  "pointercancel",
  () => {
    for (const k of ["M0", "M1", "M2"]) held.delete(k);
  },
  true,
);
canvas.onwheel = (e) => {
  if (state === "garage") {
    e.preventDefault();
    view.hangarZoom = clamp(view.hangarZoom - e.deltaY * 0.0026, -1.2, 2.31);
  }
};
window.onmousemove = (e) => {
  if (state === "garage" && e.buttons === 1 && e.target === canvas) {
    view.orbit = false;
    view.angle += e.movementX * 0.013;
    view.hangarTilt = clamp(view.hangarTilt + e.movementY * 0.012, -0.87, 3.11);
    return;
  }
  if (
    state !== "play" ||
    (!document.pointerLockElement &&
      (e.target !== canvas || (net.live && !e.buttons)))
  )
    return;
  const f =
    (0.0006 + options.sensitivity * 0.000039) *
    (1 - view.zoom * (1 - options.fine * 0.009 - 0.1));
  view.yaw += e.movementX * f;
  view.pitch = clamp(view.pitch - e.movementY * f*(.0006+options.vertical*.000039)/(.0006+options.sensitivity*.000039), -1.15, 0.85);
};
function input(): Input {
  const check = (k: string) => held.has(k) || pad.previous.has(k)||pressed.has(k);
  const a = clamp(+check("KeyD") - +check("KeyA")+stick.x,-1,1),
    b = clamp(+check("KeyW") - +check("KeyS")+stick.z,-1,1),
    yaw = view.yaw,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const i = {
    x: a * c + b * s,
    z: b * c - a * s,
    yaw,
    aim: view.aim(match).end,
    classic: !net.live&&!!options.classic,
    focus: check("ControlLeft") || check("M1"),
    right: check("M0"),
    left: check("M2"),
    jump: pressed.has("Space"),
    boost: check("Space"),
    dash: pressed.has("ShiftLeft") || pressed.has("ShiftRight"),
    use: pressed.has("KeyE") || pressed.has("KeyC") || pressed.has("KeyV"),
    coreOnly: pressed.has("KeyV"),
    alt: pressed.has("KeyC"),
    ram: pressed.has("KeyF"),
    vent: pressed.has("KeyR"),
    skill: pressed.has("KeyQ"),
  };
  pressed.clear();
  return i;
}
function processEvents() {
  for (const e of match.events) {
    if (!e.id && ((e.type === "swap" && e.gear) || e.type === "spawn"))
      view.livery(
        active(),
        options.shop.parts,
        match.player.kit,
        e.type === "spawn" ? undefined : match.player.registered,
      );
    recorder.log(e,match.clock);
    view.event(e);
    sound.effect(e, match.player);
    hud.event(e, match.clock);
    if (
      !e.id &&
      e.type === "swap" &&
      e.recovered &&
      e.gear &&
      e.source != null
    ) {
      const t = recover(
        options.shop,
        e.gear,
        e.source,
        options.field,
        options.mode,
      );
      if (net.live && e.source >= 0) {
        const owner = match.bots[e.source];
        if (owner.human) t.pilot = owner.name;
      }
      if (!options.collections.includes(t.gear))
        options.collections.push(t.gear);
      hud.event(
        { type: "info", id: 0, pos: e.pos, text: "已入库　" + summary(t) },
        match.clock,
      );
      save();
    }
  }
  sound.ambience(match.player, true);
  match.events.length = 0;
}
function frame(now: number) {
  requestAnimationFrame(frame);
  if (net.live && state === "pause" && net.game) {
    processEvents();
    sound.ambience();
    return;
  }
  if (state !== "garage" && state !== "play" && state !== "warm") return;
  const dt = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  if (state === "garage") {
    view.draw(match, dt, 0, preview);
    return;
  }
  if (state === "warm") {
    view.draw(match, dt, 0);
    return;
  }
  const next=pad.read(dt,pressed);stick=next;
  view.yaw+=next.yaw;view.pitch=clamp(view.pitch+next.pitch,-1.15,.85);
  if(pressed.delete("KeyX"))view.shoulder*=-1;
  view.config=options;
  hud.bindings=options.bindings;
  view.recoil = options.recoil / 100;
  if (net.live) net.tick(dt, view.yaw, input, pressed.size > 0);
  else {
    acc += dt;
    while (acc >= step) {
      match.tick(input());
      acc -= step;
    }
  }
  processEvents();
  view.draw(match, dt, options.shake / 100);
  hud.draw(match, view, held.has("Tab"));
  recorder.draw(match);
  if (match.winner >= 0) result();
  if (options.quality === 1) {
    samples++;
    sampleTime += dt;
    if (sampleTime > 2) {
      const fps = samples / sampleTime,
        scale = clamp(
          view.scale + (fps < 47 ? 0.18 : fps > 58 ? -0.08 : 0),
          1,
          1.78,
        );
      if (scale !== view.scale) {
        view.adapt(scale);
      }
      samples = sampleTime = 0;
    }
  }
}
requestAnimationFrame(frame);
