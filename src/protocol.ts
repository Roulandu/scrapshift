import {
  type Match,
  type Effect,
  type Loadout,
  type Input,
  type Drop,
} from "./match";
import { type Point, clamp } from "./arena";
export type Pilot = {
  name: string;
  kit: Loadout;
  helmet: number;
  shoulder: number;
};
export type Seat = {
  name: string;
  live: boolean;
  loaded: boolean;
  helmet: number;
  shoulder: number;
};
export type Lobby = {
  type: "room";
  id: string;
  host: number;
  seats: (Seat | null)[];
  map: number;
  mode: number;
  phase: "lobby" | "loading" | "playing" | "result";
  round: number;
};
export const keys = [
  "left",
  "right",
  "boost",
  "jump",
  "dash",
  "skill",
  "ram",
  "use",
  "alt",
  "vent",
  "focus",
  "coreOnly",
  "classic",
] as const;
export const once = [
  "jump",
  "dash",
  "skill",
  "ram",
  "use",
  "alt",
  "vent",
  "coreOnly",
] as const;
// The simulation never receives client-supplied coordinates for player bodies, damage or loot.
export function decodeInput(data: any): Input | undefined {
  if (!Array.isArray(data) || data.length !== 7 || !data.every(Number.isFinite))
    return;
  const [x, z, yaw, ax, ay, az, mask] = data;
  if (
    Math.abs(yaw) > 1e6 ||
    Math.max(Math.abs(ax), Math.abs(ay), Math.abs(az)) > 280
  )
    return;
  const i: Input = {
    x: clamp(x, -1, 1),
    z: clamp(z, -1, 1),
    yaw,
    aim: { x: ax, y: ay, z: az },
  };
  keys.forEach((k, j) => (i[k] = !!(mask & (1 << j))));
  return i;
}
export function encodeInput(i: Input, flip: boolean) {
  const s = flip ? -1 : 1,
    a = i.aim!;
  return [
    s * i.x,
    s * i.z,
    i.yaw + (flip ? Math.PI : 0),
    s * a.x,
    a.y,
    s * a.z,
    keys.reduce((v, k, j) => v + (i[k] ? 1 << j : 0), 0),
  ];
}
const num = (n: number) => Math.round(n * 1000) / 1000;
const pos = (p: Point) => [num(p.x), num(p.y), num(p.z)];
function pilotFrame(b: Match["player"]) {
  return {
    p: pos(b.pos),
    yaw: num(b.yaw),
    pitch: num(b.pitch),
    vy: num(b.vy),
    speed: num(b.speed),
    stride: num(b.stride),
    hp: num(b.hp),
    maxHp: b.maxHp,
    size: b.size,
    energy: num(b.energy),
    dead: num(b.dead),
    dash: num(b.dash),
    guardLock: num(b.guardLock),
    ramWindup: num(b.ramWindup),
    spool: b.spool,
    immune: num(b.immune),
    forwardSpawn: b.forwardSpawn,
    evadeUntil: num(b.evadeUntil),
    evadeEnd: num(b.evadeEnd),
    lastHit: num(b.lastHit),
    f: +b.boost + 2 * +b.focused + 4 * +b.shield,
    kit: b.kit,
    armor: b.armor,
    cd: b.cd,
    charge: b.charge,
    heat: b.heat,
    kills: b.kills,
    captures: b.captures,
    deaths: b.deaths,
    salvage: b.salvage,
  };
}
export function snapshot(g: Match, round: number) {
  return {
    type: "frame" as const,
    round,
    clock: num(g.clock),
    time: num(g.time),
    ot: g.ot,
    winner: g.winner,
    score: g.score,
    usedIntercept: [...g.usedIntercept],
    core: pos(g.core),
    carrier: g.carrier?.id ?? -1,
    reset: num(g.reset),
    unlock: g.unlock,
    attune: g.attune,
    linkedTeam: g.linkedTeam,
    loose: num(g.loose),
    sector: g.sector,
    occupation: g.occupation,
    progress: g.progress,
    tags: g.tags,
    bombs: g.bombs,
    nextBomb: g.nextBomb,
    bots: g.bots.map(pilotFrame),
    drops: g.drops.map((d) => {
      const q = d.body.rotation();
      return {
        id: d.id,
        gear: d.gear,
        owner: d.owner,
        p: pos(d.pos),
        r: [num(q.x), num(q.y), num(q.z), num(q.w)],
        ready: num(d.ready),
      };
    }),
    events: g.events,
  };
}
export type Frame = ReturnType<typeof snapshot>;
export const cpu = ["先锋", "磐石", "疾风", "猎隼", "拾荒者", "铁卫"];
// Arena collision, bridges and pads are centrally symmetric. Use one friendly-first
// coordinate system for the HUD and convert rays back to server space on send.
export class Replica {
  order: number[];
  flip: boolean;
  interval = 0.05;
  from: { pos: Point; yaw: number; stride: number; pitch: number }[] = [];
  frame?: Frame;
  elapsed = 0;
  constructor(public seat: number) {
    this.flip = seat >= 3;
    const team = this.flip ? [3, 4, 5] : [0, 1, 2];
    this.order = [
      seat,
      ...team.filter((v) => v !== seat),
      ...team.map((v) => (v + 3) % 6),
    ];
  }
  remap(id: number) {
    return id < 0 ? id : this.order.indexOf(id);
  }
  xyz(v: number[]) {
    return {
      x: this.flip ? -v[0] : v[0],
      y: v[1],
      z: this.flip ? -v[2] : v[2],
    };
  }
  label(g: Match, room: Lobby) {
    for (const b of g.bots) {
      const id = this.order[b.id],
        p = room.seats[id];
      b.human = !!p?.live;
      b.callsign = b.size > 1 ? "焚城者" : p?.live ? p.name : "AI · " + cpu[id];
      b.shoulder = p?.shoulder ?? 0;
      b.helmet = p?.helmet ?? 0;
    }
  }
  receive(g: Match, f: Frame, room: Lobby) {
    if (this.frame && this.frame.clock >= f.clock) return;
    const first = !this.frame;
    if (this.frame)
      this.interval = clamp(f.clock - this.frame.clock, 0.024, 0.1);
    this.frame = f;
    this.elapsed = 0;
    const point = (q: Point) => (this.flip ? { x: -q.x, y: q.y, z: -q.z } : q);
    const team = (n: number) =>
      n === 0 || n === 1 ? n ^ Number(this.flip) : n;
    g.mirrored = this.flip;
    g.clock = f.clock;
    g.time = f.time;
    g.ot = f.ot;
    g.winner = team(f.winner);
    g.score = [f.score[team(0)], f.score[team(1)]];
    g.usedIntercept = [f.usedIntercept[team(0)], f.usedIntercept[team(1)]];
    g.reset = f.reset;
    g.unlock = f.unlock;
    g.attune = f.attune;
    g.linkedTeam = team(f.linkedTeam);
    g.loose = f.loose;
    g.core = this.xyz(f.core);
    g.carrier = g.bots[this.remap(f.carrier)] ?? null;
    g.sector = f.sector;
    g.occupation = team(f.occupation);
    g.progress = [f.progress[team(0)], f.progress[team(1)]];
    g.tags = f.tags.map((t) => ({
      ...t,
      pos: point(t.pos),
      team: team(t.team),
    }));
    g.bombs = f.bombs.map((t) => ({ ...t, pos: point(t.pos) }));
    g.nextBomb = f.nextBomb;
    this.receivePilots(g, f, first);
    this.label(g, room);
    g.drops = f.drops.map((d) => {
      const [x, y, z, w] = d.r;
      const rot = this.flip ? { x: z, y: w, z: -x, w: -y } : { x, y, z, w };
      return {
        id: d.id,
        gear: d.gear,
        owner: this.remap(d.owner),
        ready: d.ready,
        pos: this.xyz(d.p),
        body: { rotation: () => rot },
      } as Drop;
    });
    this.receiveEvents(f, point, g);
  }
  smooth(g: Match, dt: number, yaw: number) {
    if (!this.frame) return;
    this.elapsed += dt;
    for (const b of g.bots) {
      const a = this.from[b.id],
        v = this.frame.bots[this.order[b.id]],
        to = this.xyz(v.p);
      const t = Math.min(1, this.elapsed / this.interval);
      const d = v.yaw + (this.flip ? Math.PI : 0) - a.yaw;
      b.yaw = b.id ? a.yaw + Math.atan2(Math.sin(d), Math.cos(d)) * t : yaw;
      b.pitch = a.pitch + (v.pitch - a.pitch) * t;
      b.stride = a.stride + (v.stride - a.stride) * t;
      b.pos = {
        x: a.pos.x + (to.x - a.pos.x) * t,
        y: a.pos.y + (to.y - a.pos.y) * t,
        z: a.pos.z + (to.z - a.pos.z) * t,
      };
    }
  }

  private receivePilots(g: Match, f: Frame, first: boolean) {
    this.from = g.bots.map((b) => {
      const { p, f: flags, ...data } = f.bots[this.order[b.id]];
      const old = { pos: b.pos, yaw: b.yaw, stride: b.stride, pitch: b.pitch };
      const target = this.xyz(p);
      const jump =
        first ||
        !!b.dead !== !!data.dead ||
        Math.hypot(old.pos.x - target.x, old.pos.z - target.z) > 4;
      Object.assign(b, data, {
        boost: !!(flags & 1),
        focused: !!(flags & 2),
        shield: !!(flags & 4),
      });
      if (jump) {
        b.pos = target;
        b.yaw += this.flip ? Math.PI : 0;
        return { pos: target, yaw: b.yaw, stride: b.stride, pitch: b.pitch };
      }
      Object.assign(b, old);
      return old;
    });
  }

  private receiveEvents(f: Frame, point: (q: Point) => Point, g: Match) {
    for (const ev of f.events) {
      if (ev.type === "damage" && ev.source !== this.seat) continue;
      if (
        ev.type === "info" &&
        ev.text?.includes("过热") &&
        ev.id !== this.seat
      )
        continue;
      const e: Effect = {
        ...ev,
        id: this.remap(ev.id),
        pos: point(ev.pos),
        recovered: ev.id === this.seat && ev.recovered,
      };
      if (ev.source !== undefined) e.source = this.remap(ev.source);
      if (ev.victim !== undefined) e.victim = this.remap(ev.victim);
      for (const key of ["end", "normal", "dir"] as const)
        if (ev[key]) e[key] = point(ev[key]!);
      if (e.type === "score" && g.mode === 0)
        e.text = (e.id < 3 ? "我方" : "敌方") + "成功送回核心";
      g.events.push(e);
    }
  }
}

export const protocolVersion = 9;
