import { type HudFrame, blue, red, gold, dark } from "./hud-frame";
import { LastRun } from "./last-run";
import { Induction } from "./induction";
import { caption } from "./bindings";
import { Training } from "./training";
import { english } from "./language";
import { field, pads, sectors } from "./arena";
import { scoreHint } from "./operations";
import { type Match } from "./match";
import { arena, clear } from "./arena";
import type { Hud } from "./hud";

export function introStatus(hud: Hud, frame: HudFrame, g: Induction) {
  const { w, x, now, z, rect, text, panel } = frame;
  const span = Math.min(530 * z, w - 26);
  panel(x - span / 2, 20 * z, span, 81 * z, gold);
  text(
    (english ? "EMERGENCY START" : "紧急启动") +
      "    /    0" +
      (g.phase + 1) +
      "   —   06",
    x,
    46 * z,
    14,
    gold,
  );
  text(g.prompt(hud.bindings, english), x, 73 * z, 16);
  for (let j = 0; j < 6; j++)
    rect(
      x - span / 2 + 14 * z + (j * (span - 28 * z)) / 6,
      88 * z,
      (span - 28 * z) / 6 - 4 * z,
      3 * z,
      j <= g.phase ? gold : "#ffffff40",
    );
  if (hud.until > now) text(hud.notice, x, 134 * z, 16, gold);
}

function drillHint(done: boolean, g: Training) {
  const hint = done
    ? g.volley < 2
      ? english
        ? "Volley interrupted"
        : "齐射被打断"
      : g.impacts
        ? (english ? "Hits taken" : "被电磁炮命中") + "  " + g.impacts + " / 2"
        : g.escaped
          ? english
            ? "Evaded both shots"
            : "急闪成功 · 避开双炮"
          : english
            ? "Clean dodge"
            : "避开双炮"
    : g.drillTime < 1.1
      ? english
        ? "Watch for the first volley"
        : "准备 · 等待双靶开火"
      : g.escaped
        ? english
          ? "Evading"
          : "已急闪 · 观察弹道"
        : english
          ? "Leave the marked line of fire"
          : "离开双炮瞄准线";

  return hint;
}

export function trainingStatus(frame: HudFrame, g: Training) {
  const { x, z, text, panel } = frame;
  if (g.crossfire) {
    const done = g.drillTime > 2.12;
    const hint = drillHint(done, g);
    panel(x - 174 * z, 20 * z, 348 * z, 67 * z, blue);
    text(
      english ? "WORKSHOP    /    CROSSFIRE" : "工坊试射　/　集火急闪",
      x,
      45 * z,
      15,
      blue,
    );
    text(hint, x, 72 * z, 17, g.impacts ? red : gold);
  } else {
    panel(x - 205 * z, 20 * z, 410 * z, 67 * z, blue);
    text(
      "工坊试射　/　" +
        (g.moving ? "移动靶" : "固定靶") +
        "　·　不计战绩与回收",
      x,
      45 * z,
      15,
      blue,
    );
    text(
      "伤害 " +
        Math.round(g.damage) +
        "　/　命中 " +
        g.hits +
        " / " +
        g.shots +
        "　/　拆除 " +
        g.breaks,
      x,
      72 * z,
      18,
    );
  }
  text(
    english
      ? "G   Fixed / Moving / Crossfire     T   Reset     B   Workshop"
      : "G  固定 / 移动 / 集火　　T  重置　　B  返回工坊",
    x,
    114 * z,
    15,
    "white",
  );
}

export function clockPanel(frame: HudFrame, g: Match) {
  const { x, z, rect, text, panel } = frame;
  panel(x - 147 * z, 20 * z, 294 * z, 56 * z, blue);
  for (let t of [0, 1]) {
    const s = t ? 1 : -1,
      col = t ? red : blue;
    rect(x + (t ? 63 : -147) * z, 20 * z, 84 * z, 4 * z, col);
    text("" + g.score[t], x + s * 105 * z, 64 * z, 44, col, "center", true);
  }
  const time = Math.ceil(g.time);
  text(
    g.ot
      ? "加时"
      : String(Math.floor(time / 60)).padStart(2, "0") +
          ":" +
          String(time % 60).padStart(2, "0"),
    x,
    55 * z,
    g.ot ? 18 : 32,
    g.ot ? gold : "white",
    "center",
    !g.ot,
  );
  text(
    g instanceof LastRun
      ? english
        ? "DUEL · NEXT POINT WINS"
        : "单人决胜 · 先得分者胜"
      : g.rule.name + " · " + scoreHint(g.mode),
    x,
    71 * z,
    10,
    "#c4d6e1",
  );
}

export function modeStatus(frame: HudFrame, g: Match) {
  const { x, z, rect, text, panel } = frame;
  if (g.mode === 4) {
    panel(x - 197 * z, 82 * z, 394 * z, 43 * z, red);
    text(
      "焚城者   /   " +
        (g.boss.hp < 1260 ? "过载" : "重装") +
        "    " +
        Math.ceil(g.boss.hp) +
        " HP",
      x,
      103 * z,
      15,
      "white",
    );
    rect(x - 179 * z, 111 * z, 358 * z, 6 * z, "#ffffff33");
    rect(
      x - 179 * z,
      111 * z,
      (358 * z * g.boss.hp) / g.boss.maxHp,
      6 * z,
      red,
    );
  }
  if (g.mode === 2) {
    const col = g.occupation === 0 ? blue : g.occupation === 1 ? red : gold;
    panel(x - 145 * z, 83 * z, 290 * z, 36 * z, col);
    text(
      "阵地 " +
        "ABC"[g.sector] +
        "　" +
        ["无人占领", "我方控制", "敌方控制", "争夺中"][g.occupation + 1] +
        "　" +
        g.zoneTime +
        " 秒后转移",
      x,
      106 * z,
      14,
      col,
    );
  }
}

function relayProgress(hud: Hud, frame: HudFrame, g: Match) {
  const { x, m, now, z, rect, text, panel } = frame;
  const value = g.priming ? g.unlock : g.attune;
  const title = g.priming
    ? english
      ? "Occupy the central ring"
      : "进入中央黄圈激活核心"
    : g.carrier === m
      ? english
        ? "Link at either blue relay"
        : "进入任一蓝色充能站"
      : g.carrier?.team
        ? english
          ? "Intercept the carrier"
          : "拦截携核者，阻止充能"
        : english
          ? "Escort the carrier"
          : "掩护队友前往充能站";
  panel(x - 147 * z, 82 * z, 294 * z, 42 * z, gold);
  text(title + "   " + Math.floor(value * 100) + "%", x, 105 * z, 14);
  rect(x - 132 * z, 112 * z, 264 * z, 4 * z, "#fff4");
  rect(x - 132 * z, 112 * z, 264 * z * value, 4 * z, gold);
  if (hud.until > now) text(hud.notice, x, 150 * z, 15, gold);
}

function objectiveText(hud: Hud, frame: HudFrame, g: Match, ly: number) {
  const { x, m, now, text } = frame;
  if (g.relay && g.carrier && !g.reset)
    text(carrierHint(g.carrier, m), x, ly, 16, g.carrier.team ? gold : blue);
  else if (g.relay && !g.carrier && !g.reset)
    text(
      (english ? "Take core · " : "夺取核心 · ") + caption(hud.bindings.KeyV),
      x,
      ly,
      16,
      gold,
    );
  else if (now < 6)
    text(
      g.mode === 0
        ? g.rule.hint.replace(" E ", " " + caption(hud.bindings.KeyV) + " ")
        : g.rule.hint,
      x,
      ly,
      17,
    );
}

export function objectiveStatus(
  hud: Hud,
  frame: HudFrame,
  g: Match,
  ly: number,
) {
  const { x, now, text } = frame;
  if (g.mode === 4 && g.bombs.length)
    text(
      "轨道轰炸　" +
        Math.max(0, g.bombs[0].at - now).toFixed(1) +
        " s　离开红圈",
      x,
      ly,
      19,
      red,
    );
  else if (g.relay && !g.reset && (g.priming || (g.needsRelay && g.carrier))) {
    relayProgress(hud, frame, g);
  } else if (hud.until > now) text(hud.notice, x, ly, 19, gold);
  else objectiveText(hud, frame, g, ly);
}

function minimapPilots(frame: HudFrame, g: Match) {
  const { c, diamond, v } = frame;
  for (const b of g.bots) {
    if (
      b.dead ||
      (b.team &&
        g.carrier !== b &&
        !g.bots.some(
          (friend) => !friend.team && !friend.dead && clear(friend.eye, b.eye),
        ))
    )
      continue;
    if (!b.id) {
      c.save();
      c.translate(b.pos.x, b.pos.z);
      c.rotate(-v.yaw);
      c.fillStyle = "white";
      c.beginPath();
      c.moveTo(0, 4);
      c.lineTo(-2.7, -2);
      c.lineTo(2.7, -2);
      c.fill();
      c.restore();
    } else diamond(b.pos.x, b.pos.z, 1.6, b.team ? red : blue);
  }
}

function minimapGoals(frame: HudFrame, g: Match) {
  const { c, diamond } = frame;
  if (g.needsRelay && g.carrier)
    for (const i of [1, 2]) diamond(sectors[i].x, sectors[i].z, 2.4, blue);
  if (!g.mode && !g.reset) diamond(g.core.x, g.core.z, 2.1, gold);
  for (const q of pads)
    diamond(q.x, q.z, 1.9, field === 1 ? blue : field === 2 ? red : "#ff7eff");
  if (g.mode === 2) {
    c.beginPath();
    c.arc(g.zone.x, g.zone.z, 5.3, 0, Math.PI * 2);
    c.strokeStyle = gold;
    c.lineWidth = 1;
    c.stroke();
  }
  for (const t of g.tags) diamond(t.pos.x, t.pos.z, 1.9, t.team ? gold : blue);
  for (const t of g.bombs) {
    c.beginPath();
    c.arc(t.pos.x, t.pos.z, 4.7, 0, 6.29);
    c.fillStyle = "#ff3b35ad";
    c.fill();
  }
  if (g.mode === 4) diamond(g.boss.pos.x, g.boss.pos.z, 3.3, red);
}

export function miniMap(hud: Hud, frame: HudFrame, g: Match) {
  const { c, m, z, rect, panel } = frame;
  const mw = 142 * z,
    mh = 174 * z;
  panel(22 * z, 22 * z, mw, mh, blue);
  c.save();
  c.translate(22 * z + mw / 2, 22 * z + mh / 2);
  c.scale(1.84 * z, -1.84 * z);
  rect(-32, -44, 64, 88, "#56718b55");
  for (const b of arena)
    rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, "#869cb1");
  for (const s of [-1, 1]) rect(-5, 35 * s - 2, 10, 4, s < 0 ? blue : red);
  const insert = m.dead ? g.interceptPoint(m) : undefined;
  if (insert) {
    c.save();
    c.translate(insert.x, insert.z);
    c.rotate(Math.PI / 4);
    rect(-2.8, -2.8, 5.6, 5.6, gold);
    rect(-1.6, -1.6, 3.2, 3.2, hud.deploying ? blue : dark);
    c.restore();
  }
  minimapPilots(frame, g);
  minimapGoals(frame, g);
  c.restore();

  return insert;
}

function carrierHint(carrier: Match["player"], m: Match["player"]) {
  return carrier.team
    ? english
      ? "Break the pack to drop the core"
      : "拦截携核者 · 击断背挂可卸核"
    : carrier === m
      ? english
        ? "Return to the blue base"
        : "已充能 · 返回蓝色基地"
      : english
        ? "Cover the return route"
        : "已充能 · 掩护队友回基地";
}
