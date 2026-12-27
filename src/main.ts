import { LastRun } from "./last-run";
import { Induction } from "./induction";
import {
  actions,
  defaults,
  binding,
  caption,
  keys,
  valid,
  Pad,
  type Action,
} from "./bindings";
import { Intent } from "./intent";
const intent = new Intent();
const pad = new Pad();
let capture: Action | undefined;
let stick = { x: 0, z: 0 };
import { Recorder } from "./recorder";
let recorder = new Recorder();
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
  $("#sortie").textContent = options.induction
    ? english
      ? "Replay sortie"
      : "重温首战"
    : english
      ? "First sortie"
      : "紧急启动";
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
  capture = undefined;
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
function objective() {
  const r = rules[options.mode];
  const key = caption(options.bindings.KeyV);
  if (options.mode !== 0) return r;
  const dock = options.field === 0;
  return {
    ...r,
    hint: english
      ? dock
        ? "Prime the core · Link at either relay · Return home"
        : "Take the core with " + key + " and return to base"
      : dock
        ? "激活核心 · 侧翼充能 · 送回基地"
        : "按 " + key + " 拿取核心，返回蓝色基地",
    detail: dock
      ? english
        ? "Hold the gold ring. Use " +
          key +
          " to pick up, charge in either blue relay, then return home. Steals keep 50% of charge, 70% when down one, 90% when down two."
        : "占住中央黄圈，按 " +
          key +
          " 夺核。到任一侧蓝圈充能，再送回己方基地。换队保留 50% 充能，抢夺方落后 1 / 2 分时保留 70% / 90%。"
      : r.detail,
  };
}
function operations() {
  const loc = fields[options.field],
    rule = objective();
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
  const key = (a: Action) => caption(options.bindings[a]);
  const guideKeys = [
    [
      ["KeyW", "KeyA", "KeyS", "KeyD"].map((k) => key(k as Action)).join(""),
      "移动",
    ],
    [caption(options.bindings.KeyX), english ? "Swap shoulder" : "切换肩侧"],
    [caption(options.bindings.KeyV), english ? "Priority core" : "优先夺核"],
    ["鼠标", "转向与瞄准"],
    [(english ? "MMB" : "中键") + " / " + key("ControlLeft"), "按住精瞄"],
    ["左键", "右臂开火"],
    ["右键", "左臂武器 / 持盾"],
    [key("ShiftLeft"), english ? "Dash / Evade" : "冲刺 / 集火急闪"],
    [key("Space"), "跳跃 / 长按飞行"],
    [key("KeyE"), "夺核 / 右臂换装"],
    [key("KeyC"), "安装到左臂"],
    [key("KeyQ"), "垂直喷射 / 导弹"],
    [key("KeyF"), "近战撞击"],
    [key("KeyR"), "强制散热"],
    [key("Tab"), "战况与耐久"],
    ["Esc", "暂停 / 设置"],
  ];
  modal(
    "guide",
    "操作指南",
    "<p>" +
      rules[options.mode].name +
      " · " +
      objective().hint +
      "。" +
      objective().detail +
      " " +
      fields[options.field].brief +
      (options.field === 0 && options.mode === 0
        ? english
          ? " Break the carrier’s pack to drop the core. When prompted, hold " +
            key("Space") +
            " / A to respawn on the flank. Under crossfire, tap " +
            key("ShiftLeft") +
            " / LS to evade, even without jets."
          : " 击断背挂能让携核者掉核。复活时若有拦截提示，按住 " +
            key("Space") +
            " / A 从侧翼出击。遭到集火时按 " +
            key("ShiftLeft") +
            " / LS 急闪，无需背包。"
        : "") +
      '</p><div class="keys">' +
      guideKeys
        .map(([k, t]) => '<div class="row"><kbd>' + k + "</kbd>" + t + "</div>")
        .join("") +
      "</div><p>" +
      (english
        ? "Aim for a limb to disable it. Fit the drop with " +
          key("KeyE") +
          ". LMB fires emergency pulses if both guns are lost."
        : "瞄准部件将其打断，靠近后按 " +
          key("KeyE") +
          " 换装。双臂失效时用左键发射脉冲。") +
      "</p><p>" +
      (english
        ? "Gamepad · Sticks to move and aim · RT/LT fire · LB focus · LS dash · RS shoulder · A jump · B ram · X equip · Y vent · RB back · D-pad up core / down left arm"
        : "手柄 · 双摇杆移动和瞄准 · RT/LT 开火 · LB 精瞄 · 按左摇杆冲刺，右摇杆换肩 · A 跳跃 · B 撞击 · X 换装 · Y 散热 · RB 背部 · 方向上夺核，下换左臂") +
      "</p>",
    "FIELD MANUAL",
  );
}
function keyMenu() {
  capture = undefined;
  modal(
    "keys",
    english ? "Key bindings" : "按键设置",
    '<div class="keys rebind">' +
      keys
        .map(
          (k) =>
            '<div class="row"><button class="secondary" data-do="bind-' +
            k +
            '">' +
            caption(options.bindings[k]) +
            "</button>" +
            actions[k][+english] +
            "</div>",
        )
        .join("") +
      "</div><p>" +
      (english
        ? "Select a key, then press a new key. Esc cancels. G/T/B are reserved for the range."
        : "点按键后输入新键，重复绑定会交换。Esc 取消，G、T、B 为靶场保留键。") +
      "</p>" +
      btn("defaults", english ? "Restore defaults" : "恢复默认按键") +
      btn("settings", "完成", true),
    "PILOT  /  INPUT",
  );
}
function settings() {
  const slider = (
    k:
      | "sensitivity"
      | "vertical"
      | "chase"
      | "lens"
      | "volume"
      | "shake"
      | "recoil"
      | "fine",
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
  const select = (
    k: "quality" | "gpu" | "classic" | "dynamic" | "difficulty",
    title: string,
    items: string[],
  ) =>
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
    select(
      "classic",
      english ? "Handling (offline)" : "驾驶模式（离线）",
      english ? ["Inertia", "Classic 5.0"] : ["惯性驾驶", "经典 5.0"],
    ) +
      select(
        "difficulty",
        english ? "Offline AI" : "单机难度",
        english
          ? ["Rookie", "Standard", "Elite", "Expert"]
          : ["新手", "普通", "精英", "专家"],
      ) +
      btn("keys", english ? "Key bindings" : "按键设置") +
      slider("sensitivity", english ? "Horizontal sensitivity" : "水平灵敏度") +
      slider("vertical", english ? "Vertical sensitivity" : "垂直灵敏度") +
      slider("chase", english ? "Camera distance" : "跟随距离") +
      slider("lens", english ? "Field of view" : "视野范围") +
      select(
        "dynamic",
        english ? "Dynamic FOV" : "动态视野",
        english ? ["Off", "On"] : ["关闭", "开启"],
      ) +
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
      | "sensitivity"
      | "vertical"
      | "chase"
      | "lens"
      | "dynamic"
      | "classic"
      | "difficulty"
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
  if (k === "difficulty" && match && !net.live)
    match.difficulty = options.difficulty;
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
  recorder.pending = undefined;
  intent.clear();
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
      btn("resume", "继续战斗", true) +
      btn("telemetry", english ? "Export local run data" : "导出本局数据") +
      (match instanceof Training
        ? btn("garage", "返回工坊")
        : match instanceof LastRun
          ? btn(
              match.lane === 1 ? "run-east" : "run-west",
              english ? "Restart duel" : "重试决胜局",
            )
          : "") +
      btn("settings", "游戏设置") +
      btn("guide", "操作指南") +
      btn("home", "返回主菜单"),
    net.live ? "ONLINE　/　" + net.id : "PAUSED",
    false,
  );
  if (net.live) ($("#share") as HTMLInputElement).value = net.url;
}
function back() {
  if (panel === "brief") {
    menu();
    return;
  }
  if (panel === "keys") {
    capture = undefined;
    settings();
    return;
  }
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
  if (match instanceof LastRun) {
    const won = match.winner === 0;
    const lane = match.lane === 1;
    const stat = (name: string, v: string) =>
      '<div class="row">' + name + "<b>" + v + "</b></div>";
    const tip = won
      ? english
        ? "You recovered the core. Try the other flank with the same build."
        : "核心已回收。换一侧出击，试试不同的拦截路线。"
      : match.expired
        ? english
          ? "Time expired. Return the linked core to the blue base within 90 seconds."
          : "行动超时。夺核后在蓝圈完成充能，90 秒内送回基地。"
        : match.firstSteal == null
          ? english
            ? "Shoot the pack before R-13 turns. Close the gap and steal the core."
            : "趁 R-13 没转身，瞄准背挂。核心落地后冲刺接近，优先夺核。"
          : !match.secured
            ? english
              ? "Secure either relay after stealing. A contested relay charges slowly."
              : "换队后充能会减半。抢核后进入任一充能站，尽量避开争夺。"
            : english
              ? "Use cover on the way home. The carrier cannot dash."
              : "携核时无法冲刺。回程走掩体侧面，避开电磁炮的射线。";
    modal(
      "run-result",
      won
        ? english
          ? "Core secured"
          : "逆转成功"
        : match.expired
          ? english
            ? "Time expired"
            : "行动超时"
          : english
            ? "Core lost"
            : "拦截失败",
      "<p>" +
        tip +
        "</p>" +
        stat(
          english ? "Time / First steal" : "用时 / 首次夺核",
          match.clock.toFixed(1) +
            " s　/　" +
            (match.firstSteal == null
              ? "—"
              : match.firstSteal.toFixed(1) + " s"),
        ) +
        stat(
          english ? "Packs shot off / Reversals" : "卸核 / 夺械反杀",
          recorder.stats.forcedDrops + " / " + recorder.stats.counters,
        ) +
        stat(
          english ? "Kills / Deaths" : "击毁 / 阵亡",
          match.player.kills + " / " + match.player.deaths,
        ) +
        btn(
          lane ? "run-east" : "run-west",
          english ? "Retry same lane" : "同路线再战",
          true,
        ) +
        btn(
          lane ? "run-west" : "run-east",
          english ? "Switch flank" : "换侧挑战",
        ) +
        btn("telemetry", english ? "Export run data" : "导出本局数据") +
        btn("home", "返回主菜单"),
      "02　 /　 LAST DELIVERY　 ·　 " + (lane ? "EAST" : "WEST"),
      false,
    );
    return;
  }
  if (match instanceof Induction) {
    if (match.winner === 0) {
      if (!options.induction) {
        const t = recover(options.shop, "rail", 3, 0, 1);
        t.pilot = "R-13";
        t.sortie = true;
        if (!options.collections.includes("rail"))
          options.collections.push("rail");
      }
      options.induction = true;
    }
    save();
    const won = match.winner === 0;
    modal(
      "debrief",
      won
        ? english
          ? "Extraction complete"
          : "撤离成功"
        : english
          ? "Sortie failed"
          : "行动失败",
      "<p>" +
        (won
          ? english
            ? "R-13 destroyed. Your workshop is ready."
            : "R-13 已击毁。回到机库，在仓库中查看回收的电磁炮。"
          : english
            ? "Try again and keep the cannon in your sights."
            : "瞄准敌机画面左侧的电磁炮，小心靠近后再换装。") +
        "</p>" +
        '<div class="row">' +
        (english ? "Time" : "行动用时") +
        "<b>" +
        Math.round(match.clock) +
        ' s</b></div><div class="row">' +
        (english ? "Disarms / Reversals" : "拆卸 / 夺械反杀") +
        "<b>" +
        recorder.stats.breaks +
        " / " +
        recorder.stats.counters +
        "</b></div>" +
        (won
          ? btn(
              "garage",
              english ? "Return to workshop" : "带战利品回工坊",
              true,
            )
          : btn("deploy-intro", english ? "Retry" : "重新出击", true)) +
        btn(
          "run-brief",
          english ? "02 · Last Delivery" : "02　末班运送 · 决胜局",
        ) +
        btn("telemetry", english ? "Export local run data" : "导出本局数据") +
        btn("home", "返回主菜单"),
      "01   /   EMERGENCY START",
      false,
    );
    return;
  }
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
        [
          english ? "Disarms / Stolen / Reversals" : "拆除 / 夺装 / 反杀",
          [
            recorder.stats.breaks,
            recorder.stats.stolen,
            recorder.stats.counters,
          ].join(" · "),
        ],
        [match.rule.action, m.captures],
      ]
        .map(([k, v]) => '<div class="row">' + k + "<b>" + v + "</b></div>")
        .join("") +
      "<p>本局入库 " +
      loot.length +
      " 件　" +
      loot.slice(-4).map(summary).join("　") +
      "</p>" +
      btn("telemetry", english ? "Export local run data" : "导出本局数据") +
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
async function runBrief() {
  if (state !== "garage") await launch(false);
  if (state !== "garage") return;
  view.angle = 2.44;
  const kit = active().kit;
  modal(
    "brief",
    english ? "Last Delivery" : "末班运送",
    '<div class="dispatch"><strong>' +
      (english
        ? "SHIPYARD　/　DUEL　·　2–2"
        : "拆船厂　/　单人决胜　·　2 比 2") +
      "</strong><p>" +
      (english
        ? "R-13 has the core. Shoot its pack or destroy it. Steal with "
        : "R-13 正在充能。击断背挂或击毁敌机，按 ") +
      caption(options.bindings.KeyV) +
      (english
        ? ", finish linking at either relay and return to the blue base within 90 seconds. Practice only."
        : " 夺核。到任一蓝色中继站充满后，90 秒内送回蓝色基地。不计战绩与入库。") +
      '</p><div class="row">' +
      (english ? "Your loadout" : "当前方案") +
      "<b>" +
      tr(names[kit.right]) +
      " / " +
      tr(names[kit.left]) +
      "</b></div></div>" +
      btn(
        "run-east",
        english ? "East · Shotgun cache" : "东侧出击　/　霰弹炮补给",
        true,
      ) +
      btn(
        "run-west",
        english ? "West · Blade cache" : "西侧出击　/　激光刀补给",
      ) +
      btn("garage", "返回工坊"),
    "02　 /　 LAST DELIVERY",
  );
  overlay.className = "garage briefing";
}
async function briefing() {
  await launch(false);
  if (state !== "garage") return;
  view.angle = 2.58;
  modal(
    "brief",
    english ? "Emergency Start" : "紧急启动",
    '<div class="dispatch"><strong>' +
      (english ? "TIDAL DOCKS · RECOVERY TEAM" : "潮汐拆船厂　/　07 号回收组") +
      "</strong><p>" +
      (english
        ? "R-13 has gone rogue. Its railgun is our way out. Disable the arm, mount the gun and make it back to the blue ring."
        : "警戒机 R-13 失控，封锁了船坞。打断它的炮臂，装上电磁炮，用它打开撤离通道。") +
      '</p><div class="row">' +
      (english ? "Issued loadout" : "本次配发") +
      "<b>M-07　/　" +
      (english ? "Gatling + Shield" : "加特林 + 能量盾") +
      '</b></div><div class="row">' +
      (english ? "First recovery" : "首次回收") +
      "<b>R-13　/　" +
      (english ? "Railgun" : "电磁炮") +
      "</b></div></div>" +
      btn("deploy-intro", english ? "Deploy" : "启动机甲", true) +
      btn(
        "run-brief",
        english ? "02 · Last Delivery · Duel" : "02　末班运送 · 决胜局",
      ) +
      btn("play", english ? "Skip to skirmish" : "跳过教学，直接对战"),
    "FIRST SORTIE   /   01",
  );
  overlay.className = "garage briefing";
}
async function launch(
  play: boolean,
  practice = false,
  online = false,
  intro = false,
  lane?: 1 | -1,
) {
  if (state === "load") return;
  state = "load";
  hide();
  loading.hidden = false;
  refresh();
  if (play && !online) lock();
  try {
    const location = play && !practice && !intro && !lane ? options.field : 0;
    if (lane)
      $("#load small").textContent = english ? "Last Delivery" : "末班运送";
    if (intro)
      $("#load small").textContent = english ? "Emergency Start" : "紧急启动";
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
    view.config = options;
    view.shoulder = 1;
    view.sideBlend = 1;
    view.reset();
    match?.dispose();
    match = lane
      ? new LastRun(active().kit, lane)
      : intro
        ? new Induction(options.induction)
        : practice
          ? new Training(active().kit)
          : new Match(undefined, play ? options.mode : 0, { ...active().kit });
    if (!online) match.difficulty = options.difficulty;
    if (match instanceof LastRun) {
      view.yaw = match.player.yaw;
      view.pitch = -0.052;
    }
    if (play && !practice && !lane) {
      const key = online ? net.id + "/" + net.room?.round : "";
      if (!online || key !== joined) options.shop.match++;
      joined = key;
      save();
    } else if (!practice && !lane) bench = new Bench();
    recorder = new Recorder();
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
  if (id === "telemetry") {
    recorder.export(
      match,
      match instanceof Training && match.crossfire
        ? "range/crossfire"
        : match instanceof LastRun
          ? match.lane === 1
            ? "last-run/east"
            : "last-run/west"
          : undefined,
    );
    return;
  }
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
  if (id === "induction") void briefing();
  if (id === "run-brief") void runBrief();
  if (id === "run-east" || id === "run-west")
    void launch(true, false, false, false, id === "run-east" ? 1 : -1);
  if (id === "deploy-intro") void launch(true, false, false, true);
  if (id === "practice") void launch(true, true);
  if (id === "play" || id === "garage") void launch(id === "play");
  if (id === "keys") keyMenu();
  if (id === "defaults") {
    options.bindings = defaults();
    save();
    keyMenu();
  }
  if (id.startsWith("bind-")) {
    keyMenu();
    capture = id.slice(5) as Action;
    $('[data-do="' + id + '"]').textContent = "…";
  }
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
  if (capture && panel === "keys") {
    e.preventDefault();
    if (e.code === "Escape") {
      keyMenu();
      return;
    }
    if (!valid(e.code) || e.repeat) return;
    const other = binding(options.bindings, e.code);
    if (other) options.bindings[other] = options.bindings[capture];
    options.bindings[capture] = e.code;
    save();
    keyMenu();
    return;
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
    if (e.code === "KeyG") match.cycle();
    if (e.code === "KeyT" || e.code === "KeyG") {
      intent.clear();
      recorder = new Recorder();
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
  const key = binding(options.bindings, e.code);
  if (!key) return;
  e.preventDefault();
  if (!e.repeat) {
    pressed.add(key);
    recorder.press();
  }
  held.add(key);
};
window.onkeyup = (e) => {
  held.delete(binding(options.bindings, e.code) ?? e.code);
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
  view.pitch = clamp(
    view.pitch -
      (e.movementY * f * (0.0006 + options.vertical * 0.000039)) /
        (0.0006 + options.sensitivity * 0.000039),
    -1.15,
    0.85,
  );
};
function input(): Input {
  const check = (k: string) =>
    held.has(k) || pad.previous.has(k) || pressed.has(k);
  const a = clamp(+check("KeyD") - +check("KeyA") + stick.x, -1, 1),
    b = clamp(+check("KeyW") - +check("KeyS") + stick.z, -1, 1),
    yaw = view.yaw,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const i = {
    x: a * c + b * s,
    z: b * c - a * s,
    yaw,
    aim: view.aim(match).end,
    classic: !net.live && !!options.classic,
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
  const command = intent.read(match, i, pressed);
  pressed.clear();
  return command;
}
function processEvents() {
  for (const e of match.events) {
    if (!e.id && ["boom", "spawn", "swap", "break"].includes(e.type))
      intent.clear();
    if (!e.id && ((e.type === "swap" && e.gear) || e.type === "spawn"))
      view.livery(
        active(),
        options.shop.parts,
        match.player.kit,
        e.type === "spawn" ? undefined : match.player.registered,
      );
    recorder.log(e, match.clock);
    view.event(e);
    sound.effect(e, match.player);
    hud.event(e, match.clock);
    if (
      !e.id &&
      e.type === "swap" &&
      !(match instanceof Induction) &&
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
  const next = pad.read(dt, pressed);
  stick = next;
  view.yaw += next.yaw;
  view.pitch = clamp(view.pitch + next.pitch, -1.15, 0.85);
  if (pressed.delete("KeyX")) view.swapShoulder(match);
  view.config = options;
  hud.bindings = options.bindings;
  hud.deploying = held.has("Space") || pad.previous.has("Space");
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
  hud.draw(match, view, held.has("Tab") || pad.previous.has("Tab"));
  recorder.draw(match, pressed.size === 0);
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
