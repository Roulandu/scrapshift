import { tuning } from "./drive";
import { LastRun } from "./last-run";
import { Induction } from "./induction";
import { caption, defaults } from "./bindings";
import { Training } from "./training";
import { tr, english } from "./language";
import { field, pads, sectors } from "./arena";
import { scoreHint, fields } from "./operations";
import {
  type Match,
  labels,
  roles,
  durability,
  slots,
  socket,
  names,
  type Effect,
} from "./match";
import {
  base,
  arena,
  clear,
  distance,
  p,
  offset,
  clamp,
  type Point,
} from "./arena";
import type { View } from "./render";
const blue = "#51ddff",
  red = "#ff6354",
  gold = "#ffc343",
  dark = "#061726db";
export class Hud {
  bindings = defaults();
  numbers = new Map<number, { amount: number; pos: Point; t: number }>();
  c: CanvasRenderingContext2D;
  deploying = false;
  hit = 0;
  critical = 0;
  defended = false;
  threats = new Map<
    number,
    { angle: number; time: number; shield: boolean; intensity: number }
  >();
  reason = "";
  confirm = "";
  confirmed = -1;
  news: { txt: string; t: number }[] = [];
  notice = "";
  until = 0;
  constructor(public canvas: HTMLCanvasElement) {
    this.c = canvas.getContext("2d")!;
    this.resize();
  }
  resize() {
    const d = Math.min(devicePixelRatio, 1.5);
    this.canvas.width = innerWidth * d;
    this.canvas.height = innerHeight * d;
    this.c.scale(d, d);
  }
  event(e: Effect, time: number) {
    if (e.type === "boom" && !e.id) this.reason = e.text || "";
    if (e.type === "overload" && !e.id) {
      this.notice = english ? "Shield overloaded" : "护盾过载";
      this.until = time + 1.35;
    }
    if (!e.id && (e.type === "spawn" || e.type === "boom"))
      this.threats.clear();
    if (e.type === "hit" && !e.id && e.dir) {
      const id = e.source ?? -1;
      const old = this.threats.get(id);
      const amount =
        (old && time - old.time < 0.15 ? old.intensity : 0) +
        (e.amount ?? 12) / 65;
      this.threats.set(id, {
        angle: Math.atan2(e.dir.x, e.dir.z),
        time,
        shield: e.surface === "shield",
        intensity: Math.min(1, amount),
      });
    }
    if (e.source === 0 && (e.type === "boom" || e.type === "break")) {
      this.confirm =
        e.type === "boom"
          ? "击毁  /  " + (e.text || "").split(" ").at(-1)
          : "拆除  /  " + names[e.gear!];
      this.confirmed = time;
      this.critical = time + 0.255;
    }
    if (e.type === "damage" && e.amount) {
      const prev = this.numbers.get(e.id);
      this.numbers.set(e.id, {
        amount: e.amount + (prev && prev.t > time ? prev.amount : 0),
        pos: e.pos,
        t: time + 0.48,
      });
    }
    if (e.type === "intercept" && !e.id) {
      this.notice = english
        ? "Flank deployed · Attacking ends protection"
        : "已切入侧翼 · 开火或撞击解除保护";
      this.until = time + 1.2;
    }
    if (e.type === "damage" && e.source === 0 && e.amount) {
      this.hit = time + 0.146;
      this.defended = e.surface === "shield";
    }
    if (e.text) {
      if (
        ["take", "score", "info", "counter"].includes(e.type) ||
        (!e.id && (e.type === "swap" || e.type === "break"))
      ) {
        this.notice = e.text;
        this.until = time + 2.4;
      } else if (e.type !== "swap")
        this.news.unshift({ txt: e.text, t: time + 3.5 });
    }
  }
  draw(g: Match, v: View, tab: boolean) {
    const c = this.c,
      w = innerWidth,
      h = innerHeight,
      x = w / 2,
      y = h / 2,
      m = g.player,
      now = g.clock,
      z = clamp(Math.min(w / 1366, h / 820), 0.68, 1.55);
    c.clearRect(0, 0, w, h);
    const rect = (x: number, y: number, w: number, h: number, col = dark) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const text = (
      s: string,
      x: number,
      y: number,
      size = 15,
      col = "white",
      align: CanvasTextAlign = "center",
      digit = false,
    ) => {
      c.textAlign = align;
      c.font =
        (digit ? "700 " : "900 ") +
        size * z +
        "px " +
        (digit || english ? '"Barlow Condensed"' : '"Noto Sans SC"') +
        ",sans-serif";
      c.fillStyle = col;
      c.shadowColor = "#000b";
      c.shadowBlur = 4;
      c.fillText(tr(s), x, y);
      c.shadowBlur = 0;
    };
    const panel = (
      a: number,
      b: number,
      width: number,
      height: number,
      accent: string,
    ) => {
      const d = 12 * z;
      c.beginPath();
      c.moveTo(a, b + d);
      c.lineTo(a + d, b);
      c.lineTo(a + width, b);
      c.lineTo(a + width, b + height - d);
      c.lineTo(a + width - d, b + height);
      c.lineTo(a, b + height);
      c.closePath();
      const grad = c.createLinearGradient(a, b, a + width, b + height);
      grad.addColorStop(0, "#031427ee");
      grad.addColorStop(1, "#0d2136c7");
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = "#c3edff55";
      c.lineWidth = 1;
      c.stroke();
      rect(a + d, b, width * 0.29, 2 * z, accent);
      c.strokeStyle = accent;
      c.lineWidth = 2 * z;
      c.beginPath();
      c.moveTo(a, b + d);
      c.lineTo(a + d, b);
      c.stroke();
    };
    const occupied: { x: number; y: number }[] = [];
    const free = (a: number, b: number) => {
      if (
        occupied.some(
          (v) => Math.abs(v.x - a) < 78 * z && Math.abs(v.y - b) < 32 * z,
        )
      )
        return false;
      occupied.push({ x: a, y: b });
      return true;
    };
    const diamond = (x: number, y: number, r: number, col: string) => {
      c.save();
      c.translate(x, y);
      c.rotate(0.785);
      rect(-r, -r, r * 2, r * 2, col);
      c.restore();
    };
    if (now - m.lastHit < 0.35) {
      const f = c.createRadialGradient(x, y, h * 0.28, x, y, w * 0.55);
      f.addColorStop(0, "#fa220000");
      f.addColorStop(1, "#ff2600b0");
      c.fillStyle = f;
      c.fillRect(0, 0, w, h);
    }
    for (const b of g.bots) {
      if (!b.id || b.dead || (b.team && !clear(m.eye, b.eye))) continue;
      const q = v.project(offset(b.pos, 0, 0, 4.18 * b.size, 0)),
        col = b.team ? red : blue;
      if (q.z <= 0 || q.z >= 1) continue;
      if (
        !free(q.x, q.y) ||
        (v.zoom > 0.6 && Math.hypot(q.x - x, q.y - y) < 50 * z)
      )
        continue;
      const n = 64 * z;
      text(b.name, q.x, q.y - 8 * z, 13, col);
      rect(q.x - n / 2, q.y, n, 5 * z);
      rect(q.x - n / 2, q.y, (n * b.hp) / b.maxHp, 4 * z, col);
    }
    const point = (a: Point, s: string, col: string) => {
      const q = v.project(a),
        behind = q.z < 0 || q.z >= 1;
      let u = clamp(q.x, 76 * z, w - 76 * z),
        r = clamp(q.y, 112 * z, h - 153 * z);
      if (behind) {
        u = q.x > x ? 80 * z : w - 80 * z;
        r = y;
      }
      if (v.zoom > 0.5 && Math.hypot(u - x, r - y) < 86 * z) r -= 105 * z;
      if (!free(u, r)) r -= 35 * z;
      diamond(u, r, 9 * z, dark);
      diamond(u, r, 6 * z, col);
      text(
        s + "  " + Math.round(distance(m.pos, a)) + " m",
        u,
        r - 17 * z,
        14,
        col,
      );
    };
    if (g instanceof Induction) {
      const q = g.goal;
      if (g.phase === 2) {
        const target = v.project(q);
        if (
          target.z > 0 &&
          target.z < 1 &&
          target.x > 0 &&
          target.x < w &&
          target.y > 0 &&
          target.y < h
        ) {
          const r = clamp(
            (h / Math.max(1, distance(v.camera(m).pos, q))) * 0.55,
            12 * z,
            67 * z,
          );
          c.strokeStyle = gold;
          c.lineWidth = 2 * z;
          c.beginPath();
          for (let n = 0; n < 4; n++) {
            const a = (n * Math.PI) / 2;
            c.moveTo(
              target.x + r * Math.cos(a + 0.3),
              target.y + r * Math.sin(a + 0.3),
            );
            c.arc(target.x, target.y, r, a + 0.3, a + 1.23);
          }
          c.stroke();
          text(
            english ? "CANNON" : "炮臂",
            target.x,
            target.y - r - 10 * z,
            13,
            gold,
          );
        } else point(q, english ? "Cannon" : "炮臂", gold);
      } else if (g.phase !== 1 && g.phase !== 4)
        point(
          offset(q, 0, 0, 1, 0),
          g.phase === 0
            ? english
              ? "Dash"
              : "冲刺"
            : g.phase === 3
              ? names.rail
              : english
                ? "Extract"
                : "撤离",
          gold,
        );
    }
    if (g.mode === 2) {
      point(offset(g.zone, 0, 0, 2.49, 0), "阵地 " + "ABC"[g.sector], gold);
      if (g.zoneTime <= 6)
        point(
          offset(g.sectorAt((g.sector + 1) % 3), 0, 0, 1.76, 0),
          "下一处",
          blue,
        );
    }
    if (g.mode === 3)
      for (const t of g.tags)
        point(
          offset(t.pos, 0, 0, 2.12, 0),
          t.team ? "赏金" : "拒收",
          t.team ? gold : blue,
        );
    if (g.mode === 4) point(offset(g.boss.pos, 0, 0, 8.7, 0), "巨像", red);
    if (g.relay && g.carrier === m && g.needsRelay) {
      for (const i of [1, 2])
        point(
          offset(sectors[i], 0, 0, 2.1, 0),
          english ? "LINK" : "充能站",
          blue,
        );
    } else if (g.mode === 0 && g.carrier === m)
      point(p(0, 2, base(0).z), "送回基地", blue);
    else if (!g.mode && !g.reset)
      point(
        offset(g.core, 0, 0, g.carrier ? 5.3 : 2.9, 0),
        g.carrier ? (g.carrier.team ? "截击" : "护送") : "能源核心",
        gold,
      );
    const backplate = v.project(offset(m.pos, m.yaw, 0, 2.69, -0.81));
    for (const d of g.drops) {
      if (distance(m.pos, d.pos) > 16 || !clear(m.eye, d.pos)) continue;
      const q = v.project(offset(d.pos, 0, 0, 1.66, 0));
      if (
        !m.dead &&
        Math.abs(q.x - backplate.x) < h * 0.3 &&
        q.y > backplate.y - h * 0.139 &&
        q.y < backplate.y + h * 0.42
      )
        continue;
      if (q.z > 0 && q.z < 1 && free(q.x, q.y) && v.zoom < 0.4) {
        diamond(q.x, q.y, 4 * z, blue);
        text(names[d.gear], q.x, q.y - 9 * z, 12);
      }
    }
    for (const [id, hit] of this.numbers) {
      if (hit.t < now) {
        this.numbers.delete(id);
        continue;
      }
      const q = v.project(hit.pos);
      if (q.z > 0 && q.z < 1)
        text(
          "−" + Math.round(hit.amount),
          q.x + 39 * z,
          q.y - (0.48 - hit.t + now) * 53 * z,
          24,
          gold,
          "left",
          true,
        );
    }
    const aim = v.aim(g);
    if (!m.dead) {
      const obstruction = (["left", "right"] as const).filter(
        (k) =>
          !["shield", "empty", "blade"].includes(m.kit[k]) &&
          g.barrel(m, k, aim.end).blocked,
      );
      if (obstruction.length)
        text(
          obstruction.map((k) => labels[k]).join(" / ") +
            (english ? " · BLOCKED" : " · 枪口受阻"),
          x,
          y - 54 * z,
          14,
          gold,
        );
      if (m.hp <= 65)
        text(
          english ? "HULL CRITICAL" : "机体危急",
          145 * z,
          h - 131 * z,
          15,
          red,
        );
    }
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    for (const [id, threat] of this.threats) {
      const age = now - threat.time;
      if (age > 0.75) {
        this.threats.delete(id);
        continue;
      }
      const angle = threat.angle - v.yaw - Math.PI / 2;
      c.save();
      c.rotate(angle);
      c.globalAlpha = clamp((0.75 - age) * 3, 0, 1);
      c.lineWidth = 3 + threat.intensity * 3;
      c.lineCap = "round";
      c.strokeStyle = threat.shield ? blue : red;
      const r = 82 + Math.max(0, 1 - age * 9) * 6;
      c.beginPath();
      c.arc(0, 0, r, -0.25, 0.25);
      c.stroke();
      c.fillStyle = threat.shield ? blue : "#ffb6a2";
      c.beginPath();
      c.moveTo(r + 11, 0);
      c.lineTo(r + 4, -5);
      c.lineTo(r + 4, 5);
      c.closePath();
      c.fill();
      c.restore();
    }
    const gap = 9 + v.spread + (2 * m.speed) / 9 - 5 * v.zoom;
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      rect(-1.5, gap, 3, 10, "#0009");
      rect(-1, gap, 2, 9, aim.target ? red : "white");
      if (now < this.hit || now < this.critical) {
        c.save();
        c.rotate(Math.PI / 4);
        const hard = now < this.critical;
        const ttl = hard
          ? (this.critical - now) / 0.255
          : (this.hit - now) / 0.146;
        c.globalAlpha = Math.min(1, ttl * 3.7);
        const start = 7 + (1 - ttl) * (hard ? 12 : 5),
          size = hard ? 15 : 9;
        rect(-1.9, start - 0.5, 3.8, size + 2, "#050912c0");
        rect(
          -1.15,
          start,
          2.3,
          size,
          hard ? "#ff6f22" : this.defended ? blue : "#fffbe6",
        );
        if (hard) rect(-1, start + size + 2, 2, 5, gold);
        c.restore();
      }
    }
    for (const a of [-1, 1]) {
      const hand = a > 0 ? "right" : "left",
        heat = m.heat[hand];
      if (heat < 37) continue;
      const q = heat / 100;
      c.beginPath();
      c.strokeStyle = q > 0.86 ? red : q > 0.69 ? gold : "#fff9";
      c.lineWidth = 1.9;
      const start = a > 0 ? 0.53 : Math.PI - 0.53;
      c.arc(0, 0, 29, start, start - a * 1.06 * q, a > 0);
      c.stroke();
    }
    const charging = Math.max(
      ...(["left", "right"] as const).map(
        (k) => m.charge[k] / (m.kit[k] === "blade" ? 0.105 : 0.32),
      ),
    );
    if (charging) {
      c.strokeStyle = blue;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 23, -Math.PI / 2, (1 - charging) * Math.PI * 2 - Math.PI / 2);
      c.stroke();
    }
    rect(-1.5, -1.5, 3, 3, "white");
    c.restore();
    if (aim.target) {
      const t = aim.target,
        k = aim.part,
        part = k === "body" ? "机体" : names[t.kit[k]];
      const ratio =
        k === "body"
          ? t.hp / t.maxHp
          : t.armor[k] /
            (t.size > 1
              ? { right: 495, left: 495, legs: 680, back: 395 }[k]
              : durability[k]);
      if (v.zoom > 0.45) {
        const at = offset(
          t.pos,
          t.yaw,
          (k === "left" ? -1.14 : k === "right" ? 1.14 : 0) * t.size,
          (k === "legs" ? 0.76 : 2.27) * t.size,
          (k === "back" ? -0.7 : 0.1) * t.size,
        );
        const q = v.project(at),
          scale = clamp(
            (h / Math.max(1, distance(at, v.camera(m).pos))) * 0.81,
            13 * z,
            142 * z,
          );
        c.save();
        c.translate(q.x, q.y);
        c.lineWidth = 2;
        c.strokeStyle = gold;
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            c.beginPath();
            c.moveTo(i * 0.45 * scale, j * scale);
            c.lineTo(i * 0.72 * scale, j * scale);
            c.lineTo(i * 0.72 * scale, j * 0.65 * scale);
            c.stroke();
          }
        c.restore();
        const hint =
          t.immune > 0
            ? english
              ? "Protected"
              : "重生保护"
            : k === "body" || t.kit[k] === "empty"
              ? ""
              : k === "back"
                ? t === g.carrier && g.relay
                  ? english
                    ? "Drop core"
                    : "击落核心"
                  : english
                    ? "Disable pack"
                    : "破坏背挂"
                : k === "legs"
                  ? english
                    ? "Slow"
                    : "减速"
                  : english
                    ? "Disarm"
                    : "卸武";
        const width = (hint ? 260 : 182) * z;
        panel(x - width / 2, y + 43 * z, width, 31 * z, gold);
        text(
          (english ? tr(part) : part) +
            "   " +
            Math.ceil(ratio * 100) +
            "%" +
            (hint ? "  /  " + hint : ""),
          x,
          y + 64 * z,
          14,
          gold,
        );
      } else text(labels[k], x, y + 41 * z, 13, gold);
    }
    if (now - this.confirmed < 1.15)
      text(this.confirm, x, y + 99 * z, 18, gold);

    if (g instanceof Induction) {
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
      text(g.prompt(this.bindings, english), x, 73 * z, 16);
      for (let j = 0; j < 6; j++)
        rect(
          x - span / 2 + 14 * z + (j * (span - 28 * z)) / 6,
          88 * z,
          (span - 28 * z) / 6 - 4 * z,
          3 * z,
          j <= g.phase ? gold : "#ffffff40",
        );
      if (this.until > now) text(this.notice, x, 134 * z, 16, gold);
    } else if (g instanceof Training) {
      if (g.crossfire) {
        const done = g.drillTime > 2.12;
        const hint = done
          ? g.volley < 2
            ? english
              ? "Volley interrupted"
              : "齐射被打断"
            : g.impacts
              ? (english ? "Hits taken" : "被电磁炮命中") +
                "  " +
                g.impacts +
                " / 2"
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
    } else {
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
      const ly = (g.mode === 4 || g.mode === 2 ? 151 : 112) * z;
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
      else if (
        g.relay &&
        !g.reset &&
        (g.priming || (g.needsRelay && g.carrier))
      ) {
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
        if (this.until > now) text(this.notice, x, 150 * z, 15, gold);
      } else if (this.until > now) text(this.notice, x, ly, 19, gold);
      else if (g.relay && g.carrier && !g.reset)
        text(
          g.carrier.team
            ? english
              ? "Break the pack to drop the core"
              : "拦截携核者 · 击断背挂可卸核"
            : g.carrier === m
              ? english
                ? "Return to the blue base"
                : "已充能 · 返回蓝色基地"
              : english
                ? "Cover the return route"
                : "已充能 · 掩护队友回基地",
          x,
          ly,
          16,
          g.carrier.team ? gold : blue,
        );
      else if (g.relay && !g.carrier && !g.reset)
        text(
          (english ? "Take core · " : "夺取核心 · ") +
            caption(this.bindings.KeyV),
          x,
          ly,
          16,
          gold,
        );
      else if (now < 6)
        text(
          g.mode === 0
            ? g.rule.hint.replace(
                " E ",
                " " + caption(this.bindings.KeyV) + " ",
              )
            : g.rule.hint,
          x,
          ly,
          17,
        );
    }
    if (field === 2 && g.heat > 6 && pads.some((q) => distance(q, m.pos) < 5))
      text("熔流警报 · 离开喷口", x, y + 139 * z, 20, red);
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
      rect(-1.6, -1.6, 3.2, 3.2, this.deploying ? blue : dark);
      c.restore();
    }
    for (const b of g.bots) {
      if (
        b.dead ||
        (b.team &&
          g.carrier !== b &&
          !g.bots.some(
            (friend) =>
              !friend.team && !friend.dead && clear(friend.eye, b.eye),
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
    if (g.needsRelay && g.carrier)
      for (const i of [1, 2]) diamond(sectors[i].x, sectors[i].z, 2.4, blue);
    if (!g.mode && !g.reset) diamond(g.core.x, g.core.z, 2.1, gold);
    for (const q of pads)
      diamond(
        q.x,
        q.z,
        1.9,
        field === 1 ? blue : field === 2 ? red : "#ff7eff",
      );
    if (g.mode === 2) {
      c.beginPath();
      c.arc(g.zone.x, g.zone.z, 5.3, 0, Math.PI * 2);
      c.strokeStyle = gold;
      c.lineWidth = 1;
      c.stroke();
    }
    for (const t of g.tags)
      diamond(t.pos.x, t.pos.z, 1.9, t.team ? gold : blue);
    for (const t of g.bombs) {
      c.beginPath();
      c.arc(t.pos.x, t.pos.z, 4.7, 0, 6.29);
      c.fillStyle = "#ff3b35ad";
      c.fill();
    }
    if (g.mode === 4) diamond(g.boss.pos.x, g.boss.pos.z, 3.3, red);
    c.restore();
    this.news = this.news.filter((a) => a.t > now).slice(0, 4);
    this.news.forEach((a, j) =>
      text(
        a.txt,
        w - 28 * z,
        ((m.human ? 83 : 39) + 24 * j) * z,
        14,
        "white",
        "right",
      ),
    );
    const bar = (
      x: number,
      y: number,
      width: number,
      n: number,
      col: string,
    ) => {
      rect(x, y, width, 6 * z, "#ffffff35");
      rect(x, y, width * clamp(n, 0, 1), 6 * z, col);
    };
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
    slots.forEach((s, j) => {
      const a = w - 259 * z,
        b = h - (116 - j * 25) * z,
        k = m.kit[s];
      text(
        ["左键", "右键", caption(this.bindings.KeyQ), "底盘"][j],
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
      const wait =
        k === "shield"
          ? m.guardLock
          : s === "legs"
            ? m.cd.dash
            : s === "back"
              ? m.cd.skill
              : m.cd[s];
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
    const key = (k: keyof typeof this.bindings) => caption(this.bindings[k]);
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
    if (d && g.canTake(m))
      hint += "　/　" + key("KeyV") + (english ? " Core" : " 夺核");
    if (
      g.relay &&
      g.canTake(m) &&
      g.linkedTeam === 1 &&
      g.attune > 0 &&
      !g.ot
    ) {
      const retained = Math.floor(100 * g.attune * g.transferShare(0));
      hint +=
        (english ? "   ·   Charge after steal " : "　·　夺核后充能 ") +
        retained +
        "%";
    }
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
    if (!m.dead && !tab && m.evadeUntil > now && g.carrier !== m) {
      const label = key("ShiftLeft") + " / LS";
      const title = english
        ? "CROSSFIRE   ·   " + label + "   Evade"
        : "遭到集火   ·   " + label + "   急闪";
      const bw = Math.min(
        w - 24,
        (242 + Math.max(0, label.length - 10) * 9) * z,
      );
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
    if (m.dead) {
      rect(0, 0, w, h, "#00152b77");
      text("机甲损毁", x, y - 25 * z, 36);
      text(this.reason, x, y + 58 * z, 16, gold);
      text("重新部署　" + Math.ceil(m.dead), x, y + 22 * z, 22, gold);
      if (insert) {
        const left = g.interceptsLeft(m.team);
        panel(
          x - 198 * z,
          y + 79 * z,
          396 * z,
          40 * z,
          this.deploying ? blue : gold,
        );
        const key = caption(this.bindings.Space) + " / A";
        text(
          english
            ? (this.deploying
                ? "Deploying forward"
                : "Hold " + key + " to intercept") +
                "   ·   Team ×" +
                left
            : (this.deploying
                ? "前线拦截已就绪"
                : "按住 " + key + " 前线拦截") +
                "   ·   全队剩余 " +
                left +
                " 次",
          x,
          y + 105 * z,
          16,
          this.deploying ? blue : gold,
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
      list(
        ["驾驶员", "定位", "击毁", "阵亡", "拆装", g.rule.action],
        0,
        "white",
      );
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
}
