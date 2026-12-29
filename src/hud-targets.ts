import { type HudFrame, blue, red, gold } from "./hud-frame";
import { Induction } from "./induction";
import { tr, english } from "./language";
import { sectors } from "./arena";
import { type Match, labels, durability, names } from "./match";
import { base, clear, distance, p, offset, clamp, type Point } from "./arena";
import type { View } from "./render";
import type { Mech } from "./match";
import type { Hud } from "./hud";

export function nameplates(frame: HudFrame, g: Match) {
  const { c, w, h, x, y, m, now, z, rect, text, free, v } = frame;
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
}

function trainingTarget(frame: HudFrame, q: Point) {
  const { c, w, h, m, z, text, point, v } = frame;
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
}

export function introMarkers(frame: HudFrame, g: Match) {
  const { point } = frame;
  if (g instanceof Induction) {
    const q = g.goal;
    if (g.phase === 2) {
      trainingTarget(frame, q);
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
}

export function modeMarkers(frame: HudFrame, g: Match) {
  const { point } = frame;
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
}

export function relayMarkers(frame: HudFrame, g: Match) {
  const { m, point } = frame;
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
}

export function dropMarkers(frame: HudFrame, g: Match) {
  const { h, m, z, text, free, diamond, v } = frame;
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
}

export function damageNumbers(hud: Hud, frame: HudFrame) {
  const { now, z, text, v } = frame;
  for (const [id, hit] of hud.numbers) {
    if (hit.t < now) {
      hud.numbers.delete(id);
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
}

export function obstruction(
  frame: HudFrame,
  g: Match,
  aim: ReturnType<View["aim"]>,
) {
  const { h, x, y, m, z, text } = frame;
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
}

export function threats(hud: Hud, frame: HudFrame) {
  const { c, now, v } = frame;
  for (const [id, threat] of hud.threats) {
    const age = now - threat.time;
    if (age > 0.75) {
      hud.threats.delete(id);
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
}

export function reticle(
  hud: Hud,
  frame: HudFrame,
  aim: ReturnType<View["aim"]>,
) {
  const { c, m, now, rect, v } = frame;
  const gap = 9 + v.spread + (2 * m.speed) / 9 - 5 * v.zoom;
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    rect(-1.5, gap, 3, 10, "#0009");
    rect(-1, gap, 2, 9, aim.target ? red : "white");
    if (now < hud.hit || now < hud.critical) {
      c.save();
      c.rotate(Math.PI / 4);
      const hard = now < hud.critical;
      const ttl = hard ? (hud.critical - now) / 0.255 : (hud.hit - now) / 0.146;
      c.globalAlpha = Math.min(1, ttl * 3.7);
      const start = 7 + (1 - ttl) * (hard ? 12 : 5),
        size = hard ? 15 : 9;
      rect(-1.9, start - 0.5, 3.8, size + 2, "#050912c0");
      rect(
        -1.15,
        start,
        2.3,
        size,
        hard ? "#ff6f22" : hud.defended ? blue : "#fffbe6",
      );
      if (hard) rect(-1, start + size + 2, 2, 5, gold);
      c.restore();
    }
  }
}

export function heat(frame: HudFrame) {
  const { c, m } = frame;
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
}

function targetCorners(
  frame: HudFrame,
  t: Mech,
  k: "left" | "right" | "back" | "legs" | "body",
) {
  const { c, h, m, z, v } = frame;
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
}

function targetHint(
  t: Mech,
  k: "left" | "right" | "back" | "legs" | "body",
  g: Match,
) {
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

  return hint;
}

export function inspectTarget(
  frame: HudFrame,
  aim: ReturnType<View["aim"]>,
  g: Match,
) {
  const { x, y, z, text, panel, v } = frame;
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
      targetCorners(frame, t, k);
      const hint = targetHint(t, k, g);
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
}
