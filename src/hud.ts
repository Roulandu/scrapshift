import {
  newsFeed,
  playerHealth,
  slotStatus,
  interaction,
  chargeHint,
  prompt,
  controls,
  evadeAlert,
  spawnProtection,
  respawn,
  scoreboard,
} from "./hud-pilot";
import {
  introStatus,
  trainingStatus,
  clockPanel,
  modeStatus,
  objectiveStatus,
  miniMap,
} from "./hud-objectives";
import {
  nameplates,
  introMarkers,
  modeMarkers,
  relayMarkers,
  dropMarkers,
  damageNumbers,
  obstruction,
  threats,
  reticle,
  heat,
  inspectTarget,
} from "./hud-targets";
import { hudFrame, red, gold } from "./hud-frame";
import { Induction } from "./induction";
import { defaults } from "./bindings";
import { Training } from "./training";
import { english } from "./language";
import { field, pads } from "./arena";
import { type Match, names, type Effect } from "./match";
import { distance, type Point } from "./arena";
import type { View } from "./render";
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
    incoming(this, e, time);
    outgoing(this, e, time);
    notices(this, e, time);
  }
  draw(g: Match, v: View, tab: boolean) {
    const frame = hudFrame(this, g, v, tab);
    const { c, x, y, z, rect, now, text, m } = frame;
    nameplates(frame, g);
    introMarkers(frame, g);
    modeMarkers(frame, g);
    relayMarkers(frame, g);
    dropMarkers(frame, g);
    damageNumbers(this, frame);
    const aim = v.aim(g);
    obstruction(frame, g, aim);
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    threats(this, frame);
    reticle(this, frame, aim);
    heat(frame);
    rect(-1.5, -1.5, 3, 3, "white");
    c.restore();
    inspectTarget(frame, aim, g);
    if (now - this.confirmed < 1.15)
      text(this.confirm, x, y + 99 * z, 18, gold);

    if (g instanceof Induction) {
      introStatus(this, frame, g);
    } else if (g instanceof Training) {
      trainingStatus(frame, g);
    } else {
      clockPanel(frame, g);
      const ly = (g.mode === 4 || g.mode === 2 ? 151 : 112) * z;
      modeStatus(frame, g);
      objectiveStatus(this, frame, g, ly);
    }
    if (field === 2 && g.heat > 6 && pads.some((q) => distance(q, m.pos) < 5))
      text("熔流警报 · 离开喷口", x, y + 139 * z, 20, red);
    const insert = miniMap(this, frame, g);
    newsFeed(this, frame);
    playerHealth(frame);
    slotStatus(this, frame);
    let { d, hint } = interaction(frame, g, aim);
    hint = chargeHint(frame, d, g, hint);
    prompt(frame, hint, d);
    controls(frame, g);
    evadeAlert(frame, g);
    spawnProtection(frame);
    respawn(this, frame, insert, g);
    scoreboard(frame, g);
  }
}

function incoming(hud: Hud, e: Effect, time: number) {
  if (e.type === "boom" && !e.id) hud.reason = e.text || "";
  if (e.type === "overload" && !e.id) {
    hud.notice = english ? "Shield overloaded" : "护盾过载";
    hud.until = time + 1.35;
  }
  if (!e.id && (e.type === "spawn" || e.type === "boom")) hud.threats.clear();
  recordThreat(hud, e, time);
}
function recordThreat(hud: Hud, e: Effect, time: number) {
  if (e.type === "hit" && !e.id && e.dir) {
    const id = e.source ?? -1;
    const old = hud.threats.get(id);
    const amount =
      (old && time - old.time < 0.15 ? old.intensity : 0) +
      (e.amount ?? 12) / 65;
    hud.threats.set(id, {
      angle: Math.atan2(e.dir.x, e.dir.z),
      time,
      shield: e.surface === "shield",
      intensity: Math.min(1, amount),
    });
  }
}

function outgoing(hud: Hud, e: Effect, time: number) {
  if (e.source === 0 && (e.type === "boom" || e.type === "break")) {
    hud.confirm =
      e.type === "boom"
        ? "击毁  /  " + (e.text || "").split(" ").at(-1)
        : "拆除  /  " + names[e.gear!];
    hud.confirmed = time;
    hud.critical = time + 0.255;
  }
  if (e.type === "damage" && e.amount) {
    const prev = hud.numbers.get(e.id);
    hud.numbers.set(e.id, {
      amount: e.amount + (prev && prev.t > time ? prev.amount : 0),
      pos: e.pos,
      t: time + 0.48,
    });
  }
}

function notices(hud: Hud, e: Effect, time: number) {
  if (e.type === "intercept" && !e.id) {
    hud.notice = english
      ? "Flank deployed · Attacking ends protection"
      : "已切入侧翼 · 开火或撞击解除保护";
    hud.until = time + 1.2;
  }
  if (e.type === "damage" && e.source === 0 && e.amount) {
    hud.hit = time + 0.146;
    hud.defended = e.surface === "shield";
  }
  if (e.text) {
    if (
      ["take", "score", "info", "counter"].includes(e.type) ||
      (!e.id && (e.type === "swap" || e.type === "break"))
    ) {
      hud.notice = e.text;
      hud.until = time + 2.4;
    } else if (e.type !== "swap")
      hud.news.unshift({ txt: e.text, t: time + 3.5 });
  }
}
