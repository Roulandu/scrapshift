import { type HudFrame, blue, red, gold } from "./hud-frame";
import { tuning } from "./drive";
import { Induction } from "./induction";
import { caption } from "./bindings";
import { english } from "./language";
import { field } from "./arena";
import { fields } from "./operations";
import {
  type Match,
  labels,
  roles,
  durability,
  slots,
  socket,
  names,
} from "./match";
import { clamp, type Point } from "./arena";
import type { View } from "./render";
import type { Slot, Drop, Gear } from "./match";
import type { Hud } from "./hud";

export function newsFeed(hud: Hud, frame: HudFrame) {
  const { w, m, now, z, text } = frame;
  hud.news = hud.news.filter((a) => a.t > now).slice(0, 4);
  hud.news.forEach((a, j) =>
    text(
      a.txt,
      w - 28 * z,
      ((m.human ? 83 : 39) + 24 * j) * z,
      14,
      "white",
      "right",
    ),
  );
}

export function playerHealth(frame: HudFrame) {
  const { w, h, m, z, text, panel, bar } = frame;
  panel(24 * z, h - 116 * z, 245 * z, 92 * z, "#ff7d23");
  text("M-07　机体", 42 * z, h - 80 * z, 16, "white", "left");
  text(
    Math.ceil(m.hp) + " / 220",
    251 * z,
    h - 80 * z,
    25,
    "white",
    "right",
    true,
  );
  bar(42 * z, h - 70 * z, 209 * z, m.hp / 220, m.hp < 70 ? red : "white");
  text("能源", 42 * z, h - 38 * z, 12, blue, "left");
  bar(82 * z, h - 48 * z, 169 * z, m.energy / 100, blue);
  panel(w - 276 * z, h - 142 * z, 252 * z, 118 * z, "#ff7d23");
}

function cooldown(frame: HudFrame, k: Gear, s: Slot) {
  const { m } = frame;
  const wait =
    k === "shield"
      ? m.guardLock
      : s === "legs"
        ? m.cd.dash
        : s === "back"
          ? m.cd.skill
          : m.cd[s];

  return wait;
}

export function slotStatus(hud: Hud, frame: HudFrame) {
  const { w, h, m, z, rect, text, bar } = frame;
  slots.forEach((s, j) => {
    const a = w - 259 * z,
      b = h - (116 - j * 25) * z,
      k = m.kit[s];
    text(
      ["左键", "右键", caption(hud.bindings.KeyQ), "底盘"][j],
      a,
      b,
      12,
      "#98b4cc",
      "left",
    );
    text(
      ["shield", "empty"].includes(k) &&
        s === "right" &&
        ["shield", "empty"].includes(m.kit.left)
        ? "脉冲枪"
        : s === "left" && k === "empty" && m.kit.right === "shield"
          ? names.shield
          : names[k],
      a + 43 * z,
      b,
      14,
      k === "empty" ? red : "white",
      "left",
    );
    const heat = j < 2 ? m.heat[s as "right" | "left"] : 0;
    const condition = m.armor[s] / durability[s];
    bar(
      a + 145 * z,
      b - 9 * z,
      73 * z,
      condition,
      condition <= 0.25 ? red : condition <= 0.55 ? gold : blue,
    );
    const wait = cooldown(frame, k, s);
    if (wait > 0.2)
      text(wait.toFixed(1), a + 241 * z, b, 13, gold, "right", true);
    if (heat)
      rect(
        a + 145 * z,
        b,
        (73 * z * heat) / 100,
        3 * z,
        heat > 75 ? red : gold,
      );
  });
}

export function interaction(
  frame: HudFrame,
  g: Match,
  aim: ReturnType<View["aim"]>,
) {
  const { m, key } = frame;
  const d = g.nearby(m, 3.2, aim.end);
  let hint =
    g.canTake(m) && !d
      ? key("KeyV") + " / " + key("KeyE") + "　夺取能源核心"
      : d
        ? key("KeyE") +
          "　" +
          names[d.gear] +
          " · " +
          labels[socket(d.gear)] +
          (socket(d.gear) === "right" && !(g instanceof Induction)
            ? "　/　" + key("KeyC") + " 装到左臂"
            : "")
        : g.carrier === m
          ? g.needsRelay
            ? english
              ? "Relay required · Jets offline"
              : "先充能，再返回基地 · 推进器离线"
            : "携核中 · 推进器离线 · 返回蓝色基地"
          : g.reset
            ? "核心重启　" + Math.ceil(g.reset)
            : "";

  return { d, hint };
}

export function chargeHint(
  frame: HudFrame,
  d: Drop | undefined,
  g: Match,
  hint: string,
) {
  const { m, key } = frame;
  if (d && g.canTake(m))
    hint += "　/　" + key("KeyV") + (english ? " Core" : " 夺核");
  if (g.relay && g.canTake(m) && g.linkedTeam === 1 && g.attune > 0 && !g.ot) {
    const retained = Math.floor(100 * g.attune * g.transferShare(0));
    hint +=
      (english ? "   ·   Charge after steal " : "　·　夺核后充能 ") +
      retained +
      "%";
  }
  return hint;
}

export function prompt(frame: HudFrame, hint: string, d: Drop | undefined) {
  const { w, h, x, m, z, rect, text, tab } = frame;
  if (hint && !m.dead && !tab) {
    const width = Math.min(w - 18, Math.max(370, hint.length * 16 + 60) * z);
    rect(x - width / 2, h * 0.67, width, 40 * z);
    if (d) {
      const k = socket(d.gear);
      text(
        labels[k] + "  " + names[m.kit[k]] + "  →  " + names[d.gear],
        x,
        h * 0.67 - 9 * z,
        14,
        "white",
      );
    }
    text(hint, x, h * 0.67 + 27 * z, 16, gold);
  }
}

export function controls(frame: HudFrame, g: Match) {
  const { w, h, x, m, now, z, text, key, v, tab } = frame;
  if (
    !m.dead &&
    !tab &&
    !(g instanceof Induction) &&
    w > 920 &&
    v.zoom < 0.1 &&
    now < 9
  )
    text(
      key("ControlLeft") +
        "  精瞄    /    " +
        key("ShiftLeft") +
        "  冲刺    /    " +
        key("KeyX") +
        (english ? "  Shoulder" : "  换肩") +
        "    /    " +
        key("KeyR") +
        "  散热    /    ESC  暂停",
      x,
      h - 35 * z,
      13,
    );
}

export function evadeAlert(frame: HudFrame, g: Match) {
  const { w, x, y, m, now, z, rect, text, panel, key, tab } = frame;
  if (!m.dead && !tab && m.evadeUntil > now && g.carrier !== m) {
    const label = key("ShiftLeft") + " / LS";
    const title = english
      ? "CROSSFIRE   ·   " + label + "   Evade"
      : "遭到集火   ·   " + label + "   急闪";
    const bw = Math.min(w - 24, (242 + Math.max(0, label.length - 10) * 9) * z);
    const top = y - 151 * z;
    panel(x - bw / 2, top, bw, 34 * z, blue);
    text(title, x, top + 22 * z, 15, "#abf4ff");
    rect(
      x - bw / 2,
      top + 32 * z,
      (bw - 12 * z) * clamp((m.evadeUntil - now) / tuning.evadeWindow, 0, 1),
      3 * z,
      blue,
    );
  }
}

export function spawnProtection(frame: HudFrame) {
  const { h, x, m, z, rect, text, tab } = frame;
  if (m.forwardSpawn && m.immune > 0 && !m.dead && !tab) {
    const width = 174 * z;
    rect(x - width / 2, h * 0.598, width, 4 * z, "#061726db");
    rect(x - width / 2, h * 0.598, (width * m.immune) / 2, 4 * z, blue);
    text(
      english ? "Protection · attack to cancel" : "投送保护 · 攻击解除",
      x,
      h * 0.598 - 8 * z,
      13,
      blue,
    );
  }
}

export function respawn(
  hud: Hud,
  frame: HudFrame,
  insert: Point | undefined,
  g: Match,
) {
  const { w, h, x, y, m, z, rect, text, panel } = frame;
  if (m.dead) {
    rect(0, 0, w, h, "#00152b77");
    text("机甲损毁", x, y - 25 * z, 36);
    text(hud.reason, x, y + 58 * z, 16, gold);
    text("重新部署　" + Math.ceil(m.dead), x, y + 22 * z, 22, gold);
    if (insert) {
      const left = g.interceptsLeft(m.team);
      panel(
        x - 198 * z,
        y + 79 * z,
        396 * z,
        40 * z,
        hud.deploying ? blue : gold,
      );
      const key = caption(hud.bindings.Space) + " / A";
      text(
        english
          ? (hud.deploying
              ? "Deploying forward"
              : "Hold " + key + " to intercept") +
              "   ·   Team ×" +
              left
          : (hud.deploying ? "前线拦截已就绪" : "按住 " + key + " 前线拦截") +
              "   ·   全队剩余 " +
              left +
              " 次",
        x,
        y + 105 * z,
        16,
        hud.deploying ? blue : gold,
      );
      text(
        english
          ? "Release for base · Firing or ramming ends forward protection"
          : "松开从基地出发 · 前线投送后开火或撞击会解除保护",
        x,
        y + 142 * z,
        14,
      );
    }
  }
}

function scoreRows(
  g: Match,
  list: (a: string[], j: number, col: string) => void,
) {
  g.bots
    .filter((b) => Number.isFinite(b.dead))
    .forEach((b, j) =>
      list(
        [
          b.name,
          b.human
            ? english
              ? "Pilot"
              : "真人"
            : b.size > 1
              ? "首领"
              : roles[j],
          "" + b.kills,
          "" + b.deaths,
          "" + b.salvage,
          "" + b.captures,
        ],
        j + 1,
        b.team ? red : blue,
      ),
    );
}

export function scoreboard(frame: HudFrame, g: Match) {
  const { x, y, m, z, rect, text, tab } = frame;
  if (tab && !(g instanceof Induction)) {
    rect(x - 320 * z, y - 213 * z, 640 * z, 426 * z, "#041220f5");
    text(fields[field].name + "　/　" + g.rule.name, x, y - 165 * z, 26);
    const list = (a: string[], j: number, col: string) =>
      a.forEach((s, i) =>
        text(
          s,
          x + [-230, -130, -35, 55, 140, 234][i] * z,
          y + (j * 38 - 116) * z,
          16,
          col,
        ),
      );
    list(["驾驶员", "定位", "击毁", "阵亡", "拆装", g.rule.action], 0, "white");
    scoreRows(g, list);
    text(
      slots
        .map(
          (s) =>
            labels[s] +
            " " +
            Math.round((m.armor[s] * 100) / durability[s]) +
            "%",
        )
        .join("　　"),
      x,
      y + 171 * z,
      16,
    );
  }
}
