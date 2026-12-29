import { actions, caption, keys, type Action } from "./bindings";
import { english } from "./language";
import { fields, rules, teamLabel, scoreHint } from "./operations";
import horizons from "../assets/horizons.webp?inline";
import { app, btn, modal, overlay } from "./app-session";
function objective() {
  const r = rules[app.options.mode];
  const key = caption(app.options.bindings.KeyV);
  if (app.options.mode !== 0) return r;
  const dock = app.options.field === 0;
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
export function operations() {
  const loc = fields[app.options.field],
    rule = objective();
  const tiles = fieldTiles();
  const list = modeTiles();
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
      teamLabel(app.options.mode) +
      "　/　" +
      Math.floor(rule.duration / 60) +
      " 分" +
      (rule.duration % 60 ? " 30 秒" : "") +
      "　/　" +
      scoreHint(app.options.mode) +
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
export function guide() {
  const key = (a: Action) => caption(app.options.bindings[a]);
  const guideKeys = guideControls(key);
  modal(
    "guide",
    "操作指南",
    "<p>" +
      rules[app.options.mode].name +
      " · " +
      objective().hint +
      "。" +
      objective().detail +
      " " +
      fields[app.options.field].brief +
      (app.options.field === 0 && app.options.mode === 0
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
export function keyMenu() {
  app.capture = undefined;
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
            caption(app.options.bindings[k]) +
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
export function settings() {
  const slider = makeSlider();
  const select = makeSelect();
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
function fieldTiles() {
  const tiles = fields
    .map(
      (f, i) =>
        '<button class="terrain" data-do="field-' +
        i +
        '" aria-pressed="' +
        (i === app.options.field) +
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
  return tiles;
}
function modeTiles() {
  const list = rules
    .map(
      (r, i) =>
        '<button aria-pressed="' +
        (i === app.options.mode) +
        '" data-do="mode-' +
        i +
        '"><i>0' +
        (i + 1) +
        "</i>" +
        r.name +
        "</button>",
    )
    .join("");
  return list;
}
function guideControls(key: (a: Action) => string) {
  const guideKeys = [
    [
      ["KeyW", "KeyA", "KeyS", "KeyD"].map((k) => key(k as Action)).join(""),
      "移动",
    ],
    [
      caption(app.options.bindings.KeyX),
      english ? "Swap shoulder" : "切换肩侧",
    ],
    [
      caption(app.options.bindings.KeyV),
      english ? "Priority core" : "优先夺核",
    ],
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
  return guideKeys;
}
function makeSlider() {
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
    app.options[k] +
    '" min="0" max="100"><b>' +
    app.options[k] +
    "</b></label>";
  return slider;
}
function makeSelect() {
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
          (app.options[k] === i ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>";
  return select;
}
