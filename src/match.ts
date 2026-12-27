import { Drive, handling, tuning } from "./drive";
import { rules } from "./operations";
import { field, pads, sectors } from "./arena";
import R from "@dimforge/rapier3d-compat";
import {
  arena,
  bridges,
  platform,
  p,
  clamp,
  along,
  delta,
  distance,
  unit,
  offset,
  floor,
  base,
  wall,
  boxRay,
  length,
  clear,
  navigate,
  type Point,
} from "./arena";
export const step = 1 / 60;
export const names = {
  gat: "加特林",
  rail: "电磁炮",
  shot: "霰弹炮",
  shield: "能量盾",
  blade: "激光刀",
  jet: "喷射背包",
  pod: "导弹舱",
  spring: "弹射机械腿",
  tank: "重装履带",
  empty: "已损毁",
  pulse: "脉冲枪",
};
export type Gear = keyof typeof names;
export const slots = ["right", "left", "back", "legs"] as const;
export type Slot = (typeof slots)[number];
export const labels = {
  right: "右臂",
  left: "左臂",
  back: "背部",
  legs: "腿部",
  body: "机体",
};
export const durability = { right: 65, left: 65, back: 55, legs: 90 };
export const weights = {
  gat: 5,
  rail: 6,
  shot: 3,
  shield: 4,
  blade: 2,
  jet: 2,
  pod: 5,
  spring: 2,
  tank: 7,
  empty: 0,
  pulse: 0,
};
export type Loadout = Record<Slot, Gear>;
export const pilots = ["你", "磐石", "疾风", "猎隼", "拾荒者", "铁卫"];
export const roles = ["驾驶员", "重装", "突击", "狙击", "掠夺", "护卫"];
export type Input = {
  x: number;
  z: number;
  yaw: number;
  aim?: Point;
  focus?: boolean;
  right?: boolean;
  left?: boolean;
  jump?: boolean;
  boost?: boolean;
  dash?: boolean;
  skill?: boolean;
  use?: boolean;
  coreOnly?: boolean;
  classic?: boolean;
  alt?: boolean;
  ram?: boolean;
  vent?: boolean;
};
export const idle = (): Input => ({ x: 0, z: 0, yaw: 0 });
export class Mech {
  pos = p();
  yaw = 0;
  vy = 0;
  hp = 220;
  maxHp = 220;
  size = 1;
  padReady = 0;
  assists = new Map<number, number>();
  energy = 100;
  dead = 0;
  immune = 0;
  forwardSpawn = false;
  evadeUntil = 0;
  evadeReady = 0;
  evadeAim?: Point;
  evadeEnd = 0;
  dash = 0;
  dx = 0;
  dz = 0;
  boost = false;
  shield = false;
  guardLock = 0;
  ramWindup = 0;
  salvo = 0;
  spool = { right: 0, left: 0 };
  cd = { right: 0, left: 0, skill: 0, ram: 0, dash: 0, use: 0, vent: 0 };
  charge = { right: 0, left: 0 };
  heat = { right: 0, left: 0 };
  armor = { ...durability };
  kit: Loadout;
  // Only unregistered field hardware may enter the permanent inventory.
  takenFrom: Partial<Record<Slot, number>> = {};
  registered: Partial<Record<Slot, boolean>> = {};
  issued: Partial<Record<Slot, number>> = {};
  kills = 0;
  deaths = 0;
  captures = 0;
  salvage = 0;
  team: number;
  stride = 0;
  drive = new Drive();
  speed = 0;
  focused = false;
  pitch = 0;
  nextThink = 0;
  target = -1;
  lastSeen = p();
  memory = 0;
  react = 0;
  waypoint = p();
  goal = p();
  lastHit = -10;
  constructor(public id: number) {
    this.team = +(id > 2);
    this.pos = p([0, -5, 5, 0, 5, -5][id], 0, this.team ? 35 : -35);
    this.yaw = this.team ? Math.PI : 0;
    this.kit = {
      right: (["gat", "shot", "gat", "rail", "shot", "gat"] as Gear[])[id],
      left: id === 2 || id === 4 ? "blade" : "shield",
      back: id === 1 || id === 5 ? "pod" : "jet",
      legs: id === 1 || id === 5 ? "tank" : "spring",
    };
  }
  get mass() {
    return slots.reduce((a, s) => a + weights[this.kit[s]], 0);
  }
  get eye() {
    return offset(this.pos, 0, 0, 2.5 * this.size, 0);
  }
  callsign = "";
  helmet = 0;
  shoulder = 0;
  human = false;
  get name() {
    if (this.callsign) return this.callsign;
    return this.size > 1 ? "焚城者" : pilots[this.id];
  }
}
export type Drop = {
  id: number;
  gear: Gear;
  pos: Point;
  until: number;
  body: R.RigidBody;
  owner: number;
  registered: boolean;
  issued?: number;
  ready: number;
};
export type Effect = {
  type: string;
  pos: Point;
  end?: Point;
  id: number;
  gear?: Gear;
  text?: string;
  hit?: boolean;
  amount?: number;
  hand?: Slot | "skill";
  part?: Slot | "body";
  normal?: Point;
  dir?: Point;
  source?: number;
  recovered?: boolean;
  stolen?: boolean;
  victim?: number;
  surface?: "armor" | "shield" | "ground" | "metal" | "sea" | "air";
};
const guns = {
  gat: [12, 0.09, 0.014, 100, 6, 1],
  shot: [12, 0.77, 0.084, 26, 27, 10],
  rail: [84, 1.25, 0.0015, 120, 38, 1],
  pulse: [17, 0.28, 0.009, 58, 8, 1],
  blade: [86, 0.66, 0.01, 5, 10, 1],
  pod: [43, 5, 0, 65, 0, 1],
};
const hitboxes: [
  Slot | "body",
  number,
  number,
  number,
  number,
  number,
  number,
][] = [
  ["right", 1.225, 2.51, 0.27, 1.07, 1.815, 1.6],
  ["left", -1.225, 2.51, 0.27, 1.07, 1.815, 1.6],
  ["back", 0, 2.48, -0.73, 1.53, 1.55, 0.56],
  ["legs", 0, 0.76, 0, 1.99, 1.52, 1.14],
  ["body", 0, 2.325, 0, 1.55, 1.69, 1.2],
  ["body", 0, 3.37, 0.05, 0.84, 0.62, 0.79],
];
export function socket(gear: Gear, alt = false): Slot {
  if (gear === "spring" || gear === "tank") return "legs";
  if (gear === "pod" || gear === "jet") return "back";
  return alt ? "left" : "right";
}
export class Match {
  bots = pilots.map((_, i) => new Mech(i));
  clock = 0;
  time = 480;
  ot = false;
  winner = -1;
  score = [0, 0];
  carrier: Mech | null = null;
  core = p();
  reset = 0;
  loose = 0;
  // Dock relay. A steal retains a visible fraction of the current charge.
  relay = false;
  difficulty = 1;
  unlock = 0;
  attune = 0;
  linkedTeam = -1;
  // A team has one intercept plus two extra lane deployments for each point behind.
  usedIntercept = [0, 0];
  interceptsLeft(team: number) {
    return Math.max(
      0,
      1 +
        2 * Math.max(0, this.score[1 - team] - this.score[team]) -
        this.usedIntercept[team],
    );
  }
  get emergencyEnabled() {
    return this.relay;
  }
  transferShare(team: number) {
    return 0.5 + 0.2 * clamp(this.score[1 - team] - this.score[team], 0, 2);
  }
  get priming() {
    return this.relay && this.unlock < 1 && !this.ot;
  }
  get needsRelay() {
    return this.relay && this.attune < 1 && !this.ot;
  }
  closestRelay(q: Point) {
    return distance(q, sectors[1]) < distance(q, sectors[2])
      ? sectors[1]
      : sectors[2];
  }
  nextId = 0;
  drops: Drop[] = [];
  events: Effect[] = [];
  world = new R.World(p(0, -23, 0));
  missiles: {
    pos: Point;
    dir: Point;
    owner: Mech;
    // Keep the provenance of this round even after the launcher is replaced.
    takenFrom?: number;
    left: number;
    stolen?: boolean;
  }[] = [];
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  tags: { id: number; pos: Point; team: number; until: number }[] = [];
  sector = 0;
  occupation = -1;
  progress = [0, 0];
  bombs: { pos: Point; at: number }[] = [];
  nextBomb = 5;
  mirrored = false;
  sectorAt(i: number) {
    return sectors[this.mirrored && i ? 3 - i : i];
  }
  get zone() {
    return this.sectorAt(this.sector);
  }
  get boss() {
    return this.bots[3];
  }
  get rule() {
    return rules[this.mode];
  }
  get heat() {
    return this.clock % 10;
  }
  get zoneTime() {
    return Math.ceil(25 - (this.clock % 25));
  }
  constructor(
    public seed = Date.now() >>> 0,
    public mode = 0,
    readonly startingKit?: Loadout,
  ) {
    this.relay = field === 0 && mode === 0;
    if (this.relay) {
      for (const id of [3, 4, 5])
        this.bots[id].kit = { ...this.bots[id - 3].kit };
    }
    if (startingKit) this.player.kit = { ...startingKit };
    this.markStarting(this.player);
    this.time = this.rule.duration;
    if (mode === 4) {
      const b = this.boss;
      b.pos = p(0, 0, 2);
      b.maxHp = b.hp = 2800;
      b.size = 1.94;
      b.kit = { left: "gat", right: "rail", back: "pod", legs: "tank" };
      b.armor = { right: 495, left: 495, back: 395, legs: 680 };
      this.nextBomb = 5;
    }
    this.world.timestep = step;
    this.world.createCollider(
      R.ColliderDesc.cuboid(32, 1, 44).setTranslation(0, -1, 0),
    );
    for (const b of arena)
      this.world.createCollider(
        R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
          b.x,
          b.h / 2,
          b.z,
        ),
      );
    for (const b of bridges)
      this.world.createCollider(
        R.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(
          b.x,
          b.y - b.h / 2,
          b.z,
        ),
      );
    for (const s of [-1, 1]) {
      if (field) {
        for (const [gear, dx, dz] of [
          ["rail", 5, -28],
          ["shot", -5, -21],
          ["pod", 14, -6],
          ["blade", -13, -5],
          ["jet", 20, -17],
        ] as const) {
          const x = dx * s,
            z = dz * s;
          for (let i = 0; i < 48; i++) {
            const u = x + Math.sin(i * 2.4) * i * 0.2,
              v = z + Math.cos(i * 2.4) * i * 0.2;
            if (
              floor(u, v, 1.15) === 0 &&
              Math.abs(u) < 30 &&
              Math.abs(v) < 41
            ) {
              this.drop(gear, p(u, 0.6, v));
              break;
            }
          }
        }
        continue;
      }
      this.drop("rail", p(5 * s, 0.5, -28 * s));
      this.drop("shot", p(-4 * s, 0.5, -23 * s));
      this.drop("pod", p(16 * s, 1, -6 * s));
      this.drop("blade", p(-12 * s, 1, -7 * s));
    }
  }
  // A network host supplies all six seats. Unoccupied seats continue to use the same AI.
  drivers?: Map<number, Input>;
  kits = new Map<number, Loadout>();
  // An issued arm can be captured once by a different pilot. The issuance tag
  // survives transfers through AI, and vanishes after a successful claim.
  markStarting(m: Mech) {
    if (this.drivers && this.controlled(m.id))
      for (const s of slots) m.issued[s] = m.id;
  }
  controlled(id: number) {
    return this.drivers ? this.drivers.has(id) : id === 0;
  }
  get player() {
    return this.bots[0];
  }
  dispose() {
    this.world.free();
  }
  emit(type: string, m: Mech, text?: string, more: Partial<Effect> = {}) {
    this.events.push({ type, pos: m.eye, id: m.id, text, ...more });
  }
  drop(
    gear: Gear,
    pos: Point,
    owner = -1,
    registered = owner === 0,
    issued?: number,
  ) {
    if (gear === "empty") return;
    if (this.drops.length >= 36) this.remove(this.drops[0]);
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinearDamping(1.3),
    );
    if (owner !== -1) {
      body.setLinvel(
        p(this.random() * 9 - 4.5, 4, this.random() * 9 - 4.5),
        true,
      );
      body.setAngvel(p(5, 3, 2), true);
    }
    this.world.createCollider(
      R.ColliderDesc.cuboid(0.38, 0.24, 0.52).setRestitution(0.32),
      body,
    );
    this.drops.push({
      id: this.nextId++,
      gear,
      pos,
      until: owner < 0 ? Infinity : this.clock + 32,
      body,
      owner,
      registered,
      issued,
      ready: this.clock + 1.2,
    });
  }
  remove(d: Drop) {
    this.world.removeRigidBody(d.body);
    this.drops.splice(this.drops.indexOf(d), 1);
  }
  // Both the HUD and the simulation rank visible loot by reticle and distance.
  nearby(m: Mech, r = 3.2, aim?: Point) {
    let best = Infinity;
    const ray = aim && unit(delta(m.eye, aim));
    let found: Drop | undefined;
    for (const d of this.drops) {
      if (d.owner === m.id && this.clock < d.ready) continue;
      const n = length(delta(m.pos, d.pos));
      if (n < r && clear(m.eye, d.pos)) {
        const v = unit(delta(m.eye, d.pos));
        const cost =
          n + (ray ? 1.65 * (1 - v.x * ray.x - v.y * ray.y - v.z * ray.z) : 0);
        if (cost < best) {
          best = cost;
          found = d;
        }
      }
    }
    return found;
  }
  canTake(m: Mech) {
    return (
      this.mode === 0 &&
      !m.dead &&
      m.cd.use <= 0 &&
      !this.carrier &&
      !this.priming &&
      !this.reset &&
      distance(m.pos, this.core) < 3.2 &&
      Math.abs(this.core.y - m.pos.y) < 3
    );
  }
  // Resolve the complete set before movement, damage or newly dropped items can change eligibility.
  private resolveUse(inputs: Input[]) {
    const bids = new Map<
      number,
      { m: Mech; d?: Drop; dist: number; alt: boolean }[]
    >();
    for (const m of this.bots) {
      const i = inputs[m.id];
      if (!i?.use || m.dead || m.cd.use > 0) continue;
      const d = i.coreOnly ? undefined : this.nearby(m, 3.2, i.aim);
      if (!d && (i.alt || !this.canTake(m))) continue;
      const id = d?.id ?? -1;
      const list = bids.get(id) ?? [];
      list.push({
        m,
        d,
        alt: !!i.alt,
        dist: length(delta(m.pos, d?.pos ?? this.core)),
      });
      bids.set(id, list);
    }
    for (const list of bids.values()) {
      const nearest = Math.min(...list.map((b) => b.dist));
      const ties = list.filter((b) => Math.abs(b.dist - nearest) < 1e-6);
      const { m, d, alt } =
        ties.length === 1
          ? ties[0]
          : ties[Math.floor(this.random() * ties.length)];
      if (d && !this.drops.includes(d)) continue;
      this.use(m, alt, d ?? null);
    }
  }
  use(m: Mech, alt = false, selected?: Drop | null) {
    if (m.cd.use > 0 || m.dead) return;
    if (!selected && this.canTake(m)) {
      if (this.relay && this.linkedTeam !== m.team) {
        if (this.linkedTeam >= 0) this.attune *= this.transferShare(m.team);
        this.linkedTeam = m.team;
      }
      this.carrier = m;
      this.loose = 0;
      this.emit("take", m, m.name + " 夺取了能源核心");
      m.cd.use = 0.4;
      return;
    }
    const d = selected === undefined ? this.nearby(m) : selected;
    if (!d) return;
    const k = socket(d.gear, alt),
      old = m.kit[k];
    this.remove(d);
    this.drop(
      old,
      m.eye,
      m.id,
      this.controlled(m.id) || !!m.registered[k],
      m.issued[k],
    );
    const claim =
      this.controlled(m.id) &&
      d.owner !== m.id &&
      (d.issued !== undefined ? d.issued !== m.id : !d.registered);
    m.issued[k] = claim ? undefined : d.issued;
    m.registered[k] = this.controlled(m.id) || d.registered;
    if (k === "back") m.salvo = 0;
    m.kit[k] = d.gear;
    m.takenFrom[k] = d.owner;
    m.armor[k] = durability[k];
    m.salvage++;
    m.cd.use = 0.4;
    if (k === "left" || k === "right") {
      m.spool[k] = 0;
      m.heat[k] = 0;
      m.charge[k] = 0;
      m.cd[k] = 0;
    }
    this.emit("swap", m, labels[k] + "已安装 " + names[d.gear], {
      hand: k,
      gear: d.gear,
      source: d.owner,
      recovered: claim,
    });
  }
  trace(o: Point, v: Point, team: number, max = 130) {
    let t = Math.min(max, wall(o, v)),
      target: Mech | undefined,
      part: Slot | "body" = "body";
    for (const b of this.bots) {
      if (b.dead || b.team === team) continue;
      const a = offset(
          p(),
          -b.yaw,
          o.x - b.pos.x,
          o.y - b.pos.y,
          o.z - b.pos.z,
        ),
        dir = offset(p(), -b.yaw, v.x, v.y, v.z);
      for (const [key, x, y, z, w, h, d] of hitboxes) {
        if (key !== "body" && key !== "legs" && b.kit[key] === "empty")
          continue;
        const S = b.size,
          n = boxRay(a, dir, x * S, y * S, z * S, w * S, h * S, d * S);
        if (n < t) {
          t = n;
          target = b;
          part = key === "legs" && b.kit.legs === "empty" ? "body" : key;
        }
      }
    }
    let end = along(o, v, t);
    if (
      !target &&
      Math.abs(end.y) < 0.002 &&
      (Math.abs(end.x) > 32 || Math.abs(end.z) > 44) &&
      v.y < 0
    ) {
      t = Math.min(max, (-2.2 - o.y) / v.y);
      end = along(o, v, t);
    }
    let surface: Effect["surface"] = target
      ? "armor"
      : t >= max
        ? "air"
        : end.y < -0.5
          ? "sea"
          : end.y < 0.015
            ? "ground"
            : "metal";
    let normal = p(0, 1, 0);
    if (target) {
      if (
        target.shield &&
        -Math.sin(target.yaw) * v.x - Math.cos(target.yaw) * v.z > 0.12
      )
        surface = "shield";
      normal = unit(delta(target.eye, end));
    } else if (surface === "metal") {
      for (const b of [...arena, ...bridges]) {
        if (
          Math.abs(end.x - b.x) > b.w / 2 + 0.002 ||
          Math.abs(end.z - b.z) > b.d / 2 + 0.002
        )
          continue;
        if (Math.abs(Math.abs(end.x - b.x) - b.w / 2) < 0.003)
          normal = p(Math.sign(end.x - b.x), 0, 0);
        else if (Math.abs(Math.abs(end.z - b.z) - b.d / 2) < 0.003)
          normal = p(0, 0, Math.sign(end.z - b.z));
        else if (v.y > 0) normal = p(0, -1, 0);
      }
    }
    return { end, target, part, surface, normal, t };
  }
  private releaseCore(m: Mech, attacker?: Mech) {
    this.carrier = null;
    this.core = p(m.pos.x, floor(m.pos.x, m.pos.z, 0, m.pos.y), m.pos.z);
    this.loose = 14;
    if (attacker) m.cd.use = Math.max(m.cd.use, 1.25);
    this.emit("take", m, attacker ? "背挂断裂 · 核心脱落" : "能源核心已掉落", {
      source: attacker?.id,
      part: attacker ? "back" : undefined,
    });
  }
  hurt(b: Mech, a: Mech, key: Slot | "body", damage: number, stolen = false) {
    if (b.dead || b.immune > 0) return;
    if (a !== b) b.assists.set(a.id, this.clock);
    const guarded =
      b.shield &&
      Math.cos(Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - b.yaw) > 0.12;
    if (guarded) {
      b.energy = Math.max(0, b.energy - damage * 0.34);
      damage *= 0.22;
      if (b.energy < 1) {
        b.guardLock = 1.35;
        b.shield = false;
        this.emit("overload", b, "护盾过载");
      }
    }
    if (key !== "body" && b.kit[key] !== "empty") {
      b.armor[key] -= damage;
      if (b.armor[key] <= 0) {
        const where = offset(
          b.pos,
          b.yaw,
          (key === "right" ? 1.225 : key === "left" ? -1.225 : 0) * b.size,
          (key === "legs" ? 1 : 2.51) * b.size,
          (key === "back" ? -0.8 : 0.15) * b.size,
        );
        if (b.size > 1) a.captures++;
        this.drop(
          b.kit[key],
          where,
          b.id,
          this.controlled(b.id) || !!b.registered[key],
          b.issued[key],
        );
        this.emit("break", b, b.name + " 的" + names[b.kit[key]] + "被击落", {
          pos: where,
          source: a.id,
          gear: b.kit[key],
          hand: key,
        });
        if (this.relay && key === "back" && this.carrier === b)
          this.releaseCore(b, a);
        delete b.takenFrom[key];
        b.kit[key] = "empty";
        b.armor[key] = 0;
        if (key === "right" || key === "left") b.charge[key] = 0;
      }
      damage *= 0.53;
    }
    b.hp = Math.max(0, b.hp - damage);
    b.lastHit = this.clock;
    this.emit("hit", b, undefined, {
      source: a.id,
      dir: unit(delta(b.eye, a.eye)),
      surface: guarded ? "shield" : "armor",
      amount: damage,
      part: key,
    });
    if (this.controlled(a.id))
      this.events.push({
        type: "damage",
        stolen,
        source: a.id,
        id: b.id,
        amount: damage,
        part: key,
        surface: guarded ? "shield" : "armor",
        pos: offset(b.eye, 0, 0, 0.58, 0),
      });
    if (
      b.hp > 0 &&
      this.emergencyEnabled &&
      this.carrier !== b &&
      b.evadeReady <= this.clock &&
      b.evadeUntil <= this.clock &&
      a.team !== b.team &&
      Array.from(b.assists).some(
        ([id, t]) =>
          id !== a.id &&
          this.bots[id].team !== b.team &&
          this.clock - t <= tuning.crossfire,
      )
    ) {
      b.evadeUntil = this.clock + tuning.evadeWindow;
      b.evadeReady = this.clock + tuning.evadeCooldown;
      this.emit("crossfire", b);
    }
    if (b.hp > 0) return;
    b.evadeUntil = b.evadeEnd = 0;
    b.dead = 5;
    b.deaths++;
    if (a !== b) a.kills++;
    if (this.mode === 1) {
      if (a !== b) this.award(a.team);
      for (const [id, t] of b.assists)
        if (id !== a.id && this.clock - t < 7) this.bots[id].captures++;
    }
    if (this.mode === 3)
      this.tags.push({
        pos: p(b.pos.x, floor(b.pos.x, b.pos.z, 0, b.pos.y), b.pos.z),
        team: b.team,
        until: this.clock + 24,
        id: this.nextId++,
      });
    if (b.size > 1) this.award(0);
    if (this.carrier === b) this.releaseCore(b);
    for (const k of slots)
      if (b.kit[k] !== "empty" && (k === "right" || this.random() < 0.4))
        this.drop(
          b.kit[k],
          b.eye,
          b.id,
          this.controlled(b.id) || !!b.registered[k],
          b.issued[k],
        );
    this.emit(
      "boom",
      b,
      a === b ? b.name + " 被熔流击毁" : a.name + " 击毁了 " + b.name,
      { source: a.id },
    );
  }
  advanceMissiles() {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const rocket = this.missiles[i],
        { pos, dir, owner } = rocket;
      const travel = Math.min(rocket.left, step * 38);
      const hit = this.trace(pos, dir, owner.team, travel);
      rocket.left -= travel;
      this.events.push({
        id: owner.id,
        type: "trail",
        pos,
        end: hit.end,
        dir,
        gear: "pod",
      });
      rocket.pos = hit.end;
      if (!hit.target && hit.t >= travel && rocket.left > 0.001) continue;
      this.missiles.splice(i, 1);
      const blast = (victim: Mech, part: Slot | "body", amount: number) => {
        if (victim.dead) return;
        this.hurt(victim, owner, part, amount, rocket.stolen);
        if (victim.dead && rocket.stolen && rocket.takenFrom === victim.id)
          this.emit("counter", owner, "夺械反杀 · " + names.pod, {
            gear: "pod",
            hand: "skill",
            victim: victim.id,
          });
      };
      if (hit.target) blast(hit.target, hit.part, guns.pod[0]);
      for (const b of this.bots) {
        if (
          b === hit.target ||
          b.team === owner.team ||
          length(delta(b.eye, hit.end)) >= 4
        )
          continue;
        if (clear(along(hit.end, dir, -0.05), b.eye)) blast(b, "body", 23);
      }
      this.events.push({
        type: "detonate",
        id: owner.id,
        pos: hit.end,
        dir,
        gear: "pod",
        hit: !!hit.target,
        surface: hit.surface,
      });
    }
  }
  barrel(m: Mech, hand: "right" | "left" | "skill", aim: Point) {
    const joint = offset(
      m.pos,
      m.yaw,
      (hand === "right" ? 1.16 : hand === "left" ? -1.16 : 0) * m.size,
      (hand === "skill" ? 3.21 : 1.94) * m.size,
      0.09,
    );
    const arm = delta(m.eye, joint),
      blocked = wall(m.eye, arm);
    const origin =
      blocked < 1 ? along(m.eye, arm, Math.max(0, blocked - 0.015)) : joint;
    const dir = blocked < 1 ? unit(arm) : unit(delta(origin, aim));

    return {
      origin,
      dir,
      blocked:
        blocked < 1 ||
        wall(origin, dir) < Math.min(2.9, length(delta(origin, aim)) - 0.04),
    };
  }
  shoot(m: Mech, hand: "right" | "left" | "skill", aim: Point) {
    let g = hand === "skill" ? ("pod" as Gear) : m.kit[hand];
    if (
      ["empty", "shield"].includes(g) &&
      hand === "right" &&
      ["empty", "shield"].includes(m.kit.left)
    )
      g = "pulse";
    if (m.cd[hand] > 0 || !(g in guns)) return;
    if (m.forwardSpawn) m.immune = 0;
    const [damage, delay, spread, range, heat, n] =
      guns[g as keyof typeof guns];
    m.cd[hand] =
      g === "gat" && hand !== "skill"
        ? delay + 0.066 * (1 - m.spool[hand])
        : delay;
    if (hand !== "skill") {
      m.heat[hand] += heat;
      if (m.heat[hand] >= 100) {
        m.heat[hand] = 100;
        m.cd[hand] = 2.1;
        if (this.controlled(m.id))
          this.emit("info", m, labels[hand] + "过热 · 冷却中");
      }
    }
    const { origin, dir } = this.barrel(m, hand, aim);
    const from = m.takenFrom[hand === "skill" ? "back" : hand];
    const stolen =
      g !== "pulse" &&
      from != null &&
      from >= 0 &&
      this.bots[from]?.team !== m.team;
    if (g === "pod") {
      this.missiles.push({
        pos: origin,
        dir,
        owner: m,
        left: range,
        stolen,
        takenFrom: from,
      });
      this.events.push({
        type: "launch",
        pos: origin,
        id: m.id,
        gear: g,
        hand,
        dir,
      });
      return;
    }
    const jitter =
      spread *
      (m.focused && g !== "shot" ? 0.53 : 1) *
      (m.kit.legs === "tank" ? 0.7 : 1) *
      (1 + m.speed * 0.024 + m.mass * 0.007);
    for (let i = 0; i < n; i++) {
      const noise = () => jitter * (this.random() * 2 - 1);
      const v = unit(p(dir.x + noise(), dir.y + noise(), dir.z + noise()));
      const { target, part, end, surface, normal, t } = this.trace(
        origin,
        v,
        m.team,
        range,
      );
      const connected = !!target && target.immune <= 0;
      if (target) {
        this.hurt(target, m, part, damage, stolen);
        if (target.dead && stolen && from === target.id)
          this.emit("counter", m, "夺械反杀 · " + names[g], {
            gear: g,
            hand,
            victim: target.id,
          });
      }
      const muzzle =
        g === "rail" ? 2.89 : g === "shot" ? 1.59 : g === "gat" ? 2.23 : 0.88;
      this.events.push({
        type: i ? "pellet" : "fire",
        hand,
        surface,
        normal,
        part,
        dir: v,
        victim: target?.id,
        id: m.id,
        pos: along(origin, v, Math.min(muzzle, Math.max(0, t - 0.025))),
        end,
        gear: g,
        hit: connected,
      });
    }
  }
  // Both teams may cut off a charged carrier. A trailing team can also contest the relay early.
  interceptPoint(m: Mech) {
    const carrier = this.carrier;
    if (
      !this.relay ||
      !this.interceptsLeft(m.team) ||
      !carrier ||
      carrier.team === m.team ||
      (this.needsRelay && this.score[m.team] >= this.score[carrier.team])
    )
      return;
    const side = m.team ? -1 : 1;
    const cutting = !this.needsRelay || this.attune >= 0.7;
    const relay = this.closestRelay(carrier.pos);
    const gate = base(carrier.team);
    const goal = cutting
      ? along(
          carrier.pos,
          unit(delta(carrier.pos, gate)),
          Math.min(9, distance(carrier.pos, gate)),
        )
      : relay;
    let best: Point | undefined;
    let cost = Infinity;
    for (const [x, z] of [
      [14, -6],
      [-14, -6],
      [7, -12],
      [-5, -9],
      [10, -16],
      [-13, -18],
      ...(cutting
        ? [
            [11, 14],
            [-13, 18],
            [-6, 20],
            [3, 12],
            [16, 17],
            [-17, 6],
          ]
        : []),
    ]) {
      const q = p(x * side, 0, z * side);
      if (floor(q.x, q.z, 1.1) > 0 || platform(q.x, q.z, 1)) continue;
      if (
        this.bots.some(
          (b) =>
            b !== m &&
            !b.dead &&
            (distance(b.pos, q) < (b.team === m.team ? 3 : 15) ||
              (b.team !== m.team &&
                distance(b.pos, q) < 32 &&
                clear(b.eye, p(q.x, 2.5, q.z)))),
        )
      )
        continue;
      const rank = distance(q, goal) + 0.32 * distance(q, carrier.pos);
      if (rank < cost) {
        best = q;
        cost = rank;
      }
    }
    return best;
  }
  private refit(m: Mech, rally: boolean, intercept = false) {
    const {
      id,
      kills,
      captures,
      salvage,
      deaths,
      human,
      callsign,
      helmet,
      shoulder,
    } = m;
    const next = new Mech(id);
    const kit = this.kits.get(id) ?? (id === 0 ? this.startingKit : undefined);
    if (kit) next.kit = { ...kit };
    else if (this.relay && id >= 3) next.kit = new Mech(id - 3).kit;
    this.markStarting(next);
    // Keep surviving field equipment with its provenance but never clone a detached trophy.
    if (rally && !m.dead)
      for (const slot of slots)
        if (m.kit[slot] !== "empty") {
          next.kit[slot] = m.kit[slot];
          for (const key of ["registered", "issued", "takenFrom"] as const) {
            delete next[key][slot];
            if (slot in m[key])
              Object.assign(next[key], { [slot]: m[key][slot] });
          }
        }
    Object.assign(m, next, {
      kills,
      captures,
      salvage,
      deaths,
      human,
      callsign,
      helmet,
      shoulder,
      immune: rally ? 1 : 2,
    });
    if (intercept) {
      const point = this.interceptPoint(m);
      if (point) {
        m.pos = point;
        m.forwardSpawn = true;
        const target = this.carrier!.pos;
        m.yaw = Math.atan2(target.x - point.x, target.z - point.z);
        this.usedIntercept[m.team]++;
        this.emit("intercept", m);
      }
    }
    if (this.relay && !rally && Math.abs(m.pos.z) > 30) {
      // If the launch lane is being watched, deploy behind cover at the same end.
      const side = m.team ? -1 : 1;
      const risk = (q: Point) =>
        this.bots.reduce((total, b) => {
          if (b === m || b.dead) return total;
          const d = distance(q, b.pos);
          if (b.team === m.team) return total + (d < 3 ? 100 : 0);
          return (
            total +
            (d < 12 ? 50 : 0) +
            (d < 32 && clear(b.eye, p(q.x, 2.5, q.z)) ? 32 - d : 0)
          );
        }, 0);
      let best = risk(m.pos);
      if (best > 0)
        for (const [x, z] of [
          [-11, -35],
          [14, -32],
          [-5, -40],
          [7, -39],
          [0, -42],
        ]) {
          const q = p(x * side, 0, z * side);
          if (floor(q.x, q.z, 1.1) > 0) continue;
          const score = risk(q);
          if (score < best) {
            best = score;
            m.pos = q;
          }
        }
    }
    this.emit(
      "spawn",
      m,
      undefined,
      m.forwardSpawn ? { dir: p(Math.sin(m.yaw), 0, Math.cos(m.yaw)) } : {},
    );
  }
  updateMech(m: Mech, i: Input) {
    if (m.dead) {
      m.dead = Math.max(0, m.dead - step);
      if (!m.dead) this.refit(m, false, !!i.boost || !this.controlled(m.id));
      return;
    }
    const dt = step;
    for (const k of Object.keys(m.cd) as (keyof typeof m.cd)[])
      m.cd[k] = Math.max(0, m.cd[k] - dt);
    m.immune = Math.max(0, m.immune - dt);
    m.yaw = i.yaw;
    m.focused = !!i.focus;

    const jet = m.kit.back === "jet" && this.carrier !== m;
    m.guardLock = Math.max(0, m.guardLock - dt);
    m.shield =
      !m.guardLock &&
      !!(
        ((i.left && m.kit.left === "shield") ||
          (i.right &&
            m.kit.right === "shield" &&
            !["empty", "shield"].includes(m.kit.left)) ||
          (i.left && m.kit.left === "empty" && m.kit.right === "shield")) &&
        m.energy > 1
      );
    const ground = floor(m.pos.x, m.pos.z, 0.88, m.pos.y),
      on = m.pos.y <= ground + 0.001;
    if (
      on &&
      m.pos.y < 0.18 &&
      this.clock >= m.padReady &&
      pads.some((a) => distance(a, m.pos) < 2.55)
    ) {
      if (field === 1 && m.size === 1) {
        m.vy = 20;
        m.padReady = this.clock + 2;
        this.emit("dash", m);
        i = { ...i, jump: false };
      }
      if (field === 3) {
        m.energy = 100;
        m.padReady = this.clock + 4;
        m.cd.dash = 0;
        this.emit("swap", m, "推进能源已充满");
      }
    }
    if (m.drive.jump(i, on, dt))
      m.vy = m.kit.legs === "spring" ? 14.6 : m.kit.legs === "tank" ? 10 : 7;
    m.boost = !!(i.boost && jet && !on && m.energy > 1 && m.pos.y < 10);
    if (m.boost) m.vy = Math.min(10, m.vy + 39 * dt);
    if (i.skill && !m.cd.skill && jet && m.energy >= 24 && m.pos.y < 9) {
      m.vy = 17;
      m.energy -= 24;
      m.cd.skill = 2;
      this.emit("dash", m);
    }
    if (this.carrier === m) {
      m.evadeUntil = m.evadeEnd = 0;
    }
    if (i.dash && m.evadeUntil > this.clock) {
      m.evadeUntil = 0;
      m.evadeAim = { ...m.pos };
      m.evadeEnd = this.clock + tuning.evadeReacquire;
      const d = i.x || i.z ? unit(p(i.x, 0, i.z)) : this.slipDirection(m);
      m.dx = d.x;
      m.dz = d.z;
      m.dash = 0.21;
      m.cd.dash = 0.82;
      this.emit("evade", m, undefined, { dir: d });
    }
    const dashCost = (i.classic ? 15 : handling(m).cost) + m.mass;
    if (i.dash && jet && !m.cd.dash && m.energy >= dashCost) {
      m.dash = 0.21;
      m.cd.dash = 0.82;
      m.energy -= dashCost;
      const d = unit(p(i.x, 0, i.z));
      m.dx = i.x || i.z ? d.x : Math.sin(i.yaw);
      m.dz = i.x || i.z ? d.z : Math.cos(i.yaw);
      this.emit("dash", m);
    }
    if (!jet && m.evadeEnd <= this.clock) m.dash = 0;
    m.energy = clamp(
      m.energy + dt * (m.boost ? -34 : m.shield ? -15 : m.dash ? 0 : 19),
      0,
      100,
    );
    const roof = platform(m.pos.x, m.pos.z, 0.86);
    m.vy -= 24 * dt;
    m.pos.y = Math.max(ground, m.pos.y + m.vy * dt);
    if (roof && ground < roof.y && m.pos.y > roof.y - roof.h - 3.5) {
      m.pos.y = Math.max(ground, roof.y - roof.h - 3.5);
      m.vy = 0;
    }
    if (m.pos.y <= ground) m.vy = 0;
    const v =
      ((9.7 - m.mass * 0.15) / m.size) *
      (m.kit.legs === "empty" ? 0.59 : 1) *
      (this.carrier === m ? 0.62 : 1) *
      (m.shield ? 0.8 : 1);
    const { vx, vz } = m.drive.move(m, i, dt, v);
    m.dash = Math.max(0, m.dash - dt);
    const x = clamp(m.pos.x + vx * dt, -31, 31),
      z = clamp(m.pos.z + vz * dt, -43, 43);
    const ox = m.pos.x,
      oz = m.pos.z;
    const canMove = (u: number, v: number) => {
      const deck = platform(u, v, 0.86);
      if (deck && m.pos.y < deck.y - 0.01 && m.pos.y + 3.49 > deck.y - deck.h)
        return false;
      return floor(u, v, 0.88) <= m.pos.y + 0.01;
    };
    if (canMove(x, oz)) m.pos.x = x;
    else m.drive.x = 0;
    if (canMove(m.pos.x, z)) m.pos.z = z;
    else m.drive.z = 0;
    m.speed = Math.hypot(m.pos.x - ox, m.pos.z - oz) / dt;
    const cycle = m.stride;
    m.stride += m.speed * dt * 1.35;
    if (
      on &&
      !m.dash &&
      Math.floor(cycle / Math.PI + 0.5) !== Math.floor(m.stride / Math.PI + 0.5)
    )
      this.emit("step", m);
    if (i.vent && !m.cd.vent) {
      m.cd.vent = 2;
      for (const k of ["right", "left"] as const) {
        m.heat[k] = 0;
        m.charge[k] = 0;
        m.cd[k] = 0.63;
      }
      this.emit("vent", m);
    }
    const aim = i.aim || offset(m.eye, m.yaw, 0, 0, 80);
    m.pitch = Math.atan2(aim.y - m.eye.y, distance(aim, m.eye));
    for (const k of ["right", "left"] as const) {
      m.heat[k] = Math.max(
        0,
        m.heat[k] - dt * (m.cd[k] > 0.4 || !i[k] ? 53 : 12),
      );
      m.spool[k] = clamp(
        m.spool[k] +
          dt * (i[k] && m.kit[k] === "gat" && m.cd[k] < 0.4 ? 2.7 : -2.1),
        0,
        1,
      );
      if (m.kit[k] === "rail" || m.kit[k] === "blade") {
        if (i[k] && !m.cd[k] && !m.charge[k]) {
          const blade = m.kit[k] === "blade";
          m.charge[k] = blade ? 0.105 : 0.32;
          this.emit(blade ? "windup" : "charge", m, undefined, { hand: k });
        }
        if (
          m.charge[k] > 0 &&
          (m.charge[k] = Math.max(0, m.charge[k] - dt)) === 0
        )
          this.shoot(m, k, aim);
      } else if (i[k]) this.shoot(m, k, aim);
    }
    if (m.kit.back !== "pod") m.salvo = 0;
    if (i.skill && m.kit.back === "pod" && !m.cd.skill) {
      this.shoot(m, "skill", aim);
      m.salvo = 0.19;
    } else if (m.salvo > 0 && (m.salvo = Math.max(0, m.salvo - dt)) === 0) {
      const cd = m.cd.skill;
      m.cd.skill = 0;
      this.shoot(m, "skill", aim);
      m.cd.skill = cd;
    }
    if (i.ram && !m.cd.ram) {
      if (m.forwardSpawn) m.immune = 0;
      m.cd.ram = 1.6;
      m.ramWindup = 0.09;
      this.emit("windup", m);
    }
    if (
      m.ramWindup > 0 &&
      (m.ramWindup = Math.max(0, m.ramWindup - dt)) === 0
    ) {
      this.emit("ram", m);
      for (const b of this.bots)
        if (
          b.team !== m.team &&
          !b.dead &&
          length(delta(b.eye, m.eye)) < 4.8 &&
          clear(b.eye, m.eye) &&
          Math.cos(Math.atan2(b.pos.x - m.pos.x, b.pos.z - m.pos.z) - m.yaw) >
            0.15
        ) {
          this.hurt(b, m, "body", 54);
          b.vy = 8;
          const knock = unit(delta(m.pos, b.pos));
          for (let j = 0; j < 8; j++) {
            const q = along(b.pos, p(knock.x, 0, knock.z), 0.38);
            if (
              Math.abs(q.x) > 31 ||
              Math.abs(q.z) > 43 ||
              floor(q.x, q.z, 0.88) > b.pos.y ||
              platform(q.x, q.z, 0.86)
            )
              break;
            b.pos = q;
          }
        }
    }
  }
  think(m: Mech) {
    const carry = this.carrier,
      home = base(m.team),
      enemies = this.bots.filter((b) => b.team !== m.team && !b.dead);
    let best = Infinity,
      target = -1;
    for (const b of enemies) {
      const d = distance(m.pos, b.pos),
        angle = Math.atan2(b.pos.x - m.pos.x, b.pos.z - m.pos.z);
      if (
        (this.relay && b.immune > 0 && b !== carry) ||
        d > (this.priming ? 17 : 62) ||
        (d > 10 && Math.cos(angle - m.yaw) < -0.38) ||
        !clear(m.eye, b.eye)
      )
        continue;
      const cost =
        d +
        (b === carry ? -30 : 0) +
        b.hp * 0.035 -
        (m.target === b.id ? 7 : 0);
      if (cost < best) {
        best = cost;
        target = b.id;
        m.lastSeen = { ...b.eye };
        m.memory = this.clock + 1.1;
      }
    }
    if (m.target !== target)
      m.react =
        this.clock +
        [0.62, 0.29, 0.2, 0.135][this.difficulty] +
        this.random() * 0.23;
    m.target = target;
    const side = m.team ? -1 : 1;
    let dest = this.core;
    const urgent = this.score[1 - m.team] > this.score[m.team] || this.ot;
    if (this.mode !== 0) {
      const enemy = enemies.find((b) => b.id === target);
      const lane = (m.id % 3) - 1;
      dest =
        enemy?.pos ||
        (m.memory > this.clock ? m.lastSeen : p(lane * 5, 0, side * 4));
      if (this.mode === 2)
        dest = offset(this.zone, 0, lane * 1.85, 0, -side * 1.37);
      if (this.mode === 3) {
        const rank = (t: (typeof this.tags)[number]) =>
          distance(t.pos, m.pos) + (t.team === m.team ? 6 : 0);
        const chip = [...this.tags].sort((l, r) => rank(l) - rank(r))[0];
        if (chip) dest = chip.pos;
      }
      if (this.mode === 4) {
        if (m === this.boss) dest = p(0, 0, Math.sin(this.clock * 0.35) * 3);
        else if (!m.team) dest = offset(this.boss.pos, 0, lane * 3, 0, -5);
        else dest = enemy?.pos || offset(this.boss.pos, 0, lane * 4, 0, -5);
      }
      if (
        enemy &&
        this.mode === 1 &&
        distance(m.pos, enemy.pos) < (m.id === 3 ? 22 : 9)
      )
        dest = m.pos;
    } else if (carry === m)
      dest = this.needsRelay ? this.closestRelay(m.pos) : home;
    else if (carry) {
      dest =
        carry.team === m.team
          ? offset(carry.pos, 0, m.id % 2 ? 3 : -3, 0, side * 3)
          : carry.pos;
    } else if (this.relay && !this.loose) {
      const role = m.id % 3;
      if (this.priming && role === 1) dest = p(-side * 5, 0, -side * 3);
      if (this.priming && role === 2) dest = p(side * 4, 0, -side * 1);
    } else if (!urgent && !this.loose) {
      if (m.id === 3 && this.clock % 25 < 13)
        dest = field ? sectors[2] : p(-20, 4.6, 12);
      if (m.id === 2 && m.pos.z < -10) dest = p(7, 0, -8);
      if (m.id === 5 && m.pos.z > 11) dest = p(-6, 0, 8);
    }
    if (
      !this.mode &&
      !carry &&
      !this.loose &&
      !urgent &&
      target < 0 &&
      m.memory > this.clock &&
      (this.relay ? m.id % 3 === 2 : m.id === 2)
    )
      dest = m.lastSeen;
    if (
      this.relay &&
      carry &&
      carry.team !== m.team &&
      !this.needsRelay &&
      m.id % 3 === 2
    ) {
      const gate = base(carry.team);
      dest =
        distance(carry.pos, gate) < 11
          ? carry.pos
          : p(carry.pos.x * 0.34, 0, side * 23);
    }
    if (carry && this.needsRelay && carry !== m) {
      const relay = this.closestRelay(carry.pos);
      if (m.team !== carry.team && m.id % 3 !== 1) dest = relay;
      if (m.team !== carry.team && m.id % 3 === 2 && this.attune > 0.58)
        dest = p(relay.x * 0.7, 0, side * 15);
      if (m.team === carry.team && m.id % 3 === 2) dest = relay;
    }
    if (this.priming && Math.abs(m.pos.z) > 18 && m.pos.z * side < 0) {
      // Take one of two protected entry lanes before committing to the central pit.
      dest =
        m.id % 3 === 1
          ? p(14 * side, 0, -16 * side)
          : p(-15 * side, 0, -16 * side);
    }
    if (m !== carry && (!urgent || (this.relay && !carry)) && !m.cd.use) {
      const d = this.nearby(
        m,
        (this.relay ? m.id % 3 === 2 : m.id === 4) ? 11 : 4.5,
      );
      if (
        d &&
        (m.kit[socket(d.gear)] === "empty" ||
          ((this.relay ? m.id % 3 === 2 : m.id === 4) &&
            m.kit.right !== "rail" &&
            (d.owner >= 0 || !this.relay || this.clock > 12) &&
            d.gear === "rail"))
      )
        dest = d.pos;
    }
    if (
      m.size === 1 &&
      this.mode === 4 &&
      !m.team &&
      this.bombs.some((b) => distance(b.pos, m.pos) < 4.8)
    )
      dest = offset(m.pos, m.yaw, m.id % 2 ? 6 : -6, 0, -3);
    if (
      field === 2 &&
      this.heat > 6 &&
      pads.some((q) => distance(q, m.pos) < 3.6)
    )
      dest = p(0, 0, 0);

    m.goal = { ...dest };
    m.waypoint = navigate(m.pos, dest);
    m.nextThink = this.clock + 0.15 + this.random() * 0.09;
  }
  // An unsteered dodge favors clear footing, cover from recent attackers and sight of the carrier.
  slipDirection(m: Mech) {
    let best = -Infinity,
      dir = p(Math.cos(m.yaw), 0, -Math.sin(m.yaw));
    for (const a of [1, -1, 1.5, -1.5, 2]) {
      const v = offset(p(), m.yaw + (a * Math.PI) / 2, 0, 0, 1);
      const q = along(m.eye, v, 5.5);
      const d = wall(
        p(m.pos.x, m.pos.y + 0.12, m.pos.z),
        p(v.x * 5.5, 0, v.z * 5.5),
        0.9,
      );
      let score = Math.min(d, 1) * 7 - (Math.abs(a) - 1) * 2;
      if (Math.abs(q.x) > 31 || Math.abs(q.z) > 43) score -= 7;
      if (this.carrier && this.carrier.team !== m.team) {
        score -= distance(q, this.carrier.pos) * 0.34;
        if (clear(q, this.carrier.eye)) score += 1.65;
      }
      if (d >= 1)
        for (const [id, t] of m.assists)
          if (this.clock - t <= 1 && !clear(q, this.bots[id].eye)) score += 4;
      if (score > best) {
        best = score;
        dir = v;
      }
    }
    return dir;
  }
  ai(m: Mech): Input {
    if (m.dead) return { ...idle(), boost: true };
    if (m.nextThink <= this.clock) this.think(m);
    const d = delta(m.pos, m.waypoint),
      dir = unit(p(d.x, 0, d.z)),
      dist = distance(m.pos, m.goal);
    const b = this.bots[m.target],
      visible = b && !b.dead && clear(m.eye, b.eye);
    const range = visible ? distance(b.pos, m.pos) : 1000;
    const i: Input = {
      x: dist > 1 ? dir.x : 0,
      z: dist > 1 ? dir.z : 0,
      yaw: m.yaw,
    };
    if (
      this.carrier !== m &&
      visible &&
      range < 15 &&
      dist < 5 &&
      this.carrier !== b
    ) {
      const side = this.relay && m.team ? -1 : 1;
      const role = this.relay ? m.id % 3 : m.id;
      i.x += side * Math.sin(this.clock * 2 + role) * 0.7;
      i.z += side * Math.cos(this.clock * 2 + role) * 0.5;
    }
    const near = this.nearby(m);
    i.coreOnly = this.canTake(m);
    i.use =
      i.coreOnly ||
      !!(
        near &&
        (m.kit[socket(near.gear)] === "empty" ||
          ((this.relay ? m.id % 3 === 2 : m.id === 4) &&
            (near.owner >= 0 || !this.relay || this.clock > 12) &&
            near.gear === "rail" &&
            m.kit.right !== "rail"))
      );
    const blocked =
      floor(m.pos.x + dir.x * 1.6, m.pos.z + dir.z * 1.6, 0.88) >
      m.pos.y + 0.05;
    i.jump = blocked && dist > 1;
    i.boost = i.jump;
    i.skill = !!(i.jump && m.kit.back === "jet" && m.vy < 1);
    i.dash =
      !this.priming &&
      dist > 9 &&
      m.energy > 78 &&
      distance(m.pos, m.waypoint) > 8;
    if (visible) {
      const miss =
          ((m.kit.right === "rail" ? 0.44 : 0.68) + range * 0.023) *
          [1.58, 1, 0.83, 0.68][this.difficulty],
        noise = () => miss * (this.random() * 2 - 1);
      const focus =
        (this.relay ? m.id % 3 === 2 : m.id === 2) && b.kit.right !== "empty"
          ? 1
          : 0;
      const pack =
        this.relay &&
        this.carrier === b &&
        b.kit.back !== "empty" &&
        (m.pos.x - b.pos.x) * Math.sin(b.yaw) +
          (m.pos.z - b.pos.z) * Math.cos(b.yaw) <
          -0.58 * range;
      // Track the old position during reacquisition. Real shots still intersect moving bodies.
      i.aim = offset(
        b.evadeAim && b.evadeEnd > this.clock ? b.evadeAim : b.pos,
        b.yaw,
        (pack ? 0 : focus) + noise(),
        b.size * (pack ? 2.48 : 2.15) + noise(),
        pack ? -0.73 : m.id === 3 && !this.relay ? -0.7 : 0,
      );
      const turn = Math.atan2(i.aim.x - m.pos.x, i.aim.z - m.pos.z) - m.yaw;
      i.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.094, 0.094);
      if (this.clock > m.react && Math.cos(turn) > 0.98) {
        i.right =
          range < (m.kit.right === "shot" ? 23 : 65) &&
          Math.sin(this.clock * 3 + (this.relay ? m.id % 3 : m.id)) > -0.67;
        i.left =
          m.kit.left === "shield"
            ? m.energy > 22 && range < 21 && Math.cos(this.clock * 2) > -0.2
            : range < 4.7;
        if (m.size > 1) {
          i.left = range < 57;
          i.skill = m.kit.back === "pod" && range > 5;
        }
        i.ram = range < 3.7;
        i.skill = i.skill || (m.kit.back === "pod" && range < 30);
      }
    } else if (dist > 1) {
      const turn = Math.atan2(dir.x, dir.z) - m.yaw;
      i.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.09, 0.09);
    }
    if (
      m.forwardSpawn &&
      this.carrier !== m &&
      m.kit.left === "shield" &&
      m.energy > 14 &&
      m.lastHit > this.clock - 0.62
    )
      i.left = true;
    if (m.evadeUntil > this.clock) {
      i.dash = false;
      if (
        m.evadeUntil - this.clock <
        tuning.evadeWindow - tuning.evadeReaction[this.difficulty]
      ) {
        const v = this.slipDirection(m);
        i.x = v.x;
        i.z = v.z;
        i.dash = true;
      }
    }
    if (m.size > 1) {
      i.use = false;
      i.dash = false;
      i.jump = false;
    }
    return i;
  }
  award(team: number) {
    if (this.winner >= 0) return;
    this.score[team]++;
    if (this.ot || this.score[team] >= this.rule.target) this.winner = team;
  }
  objectives() {
    if (field === 2 && this.heat >= 8.25) {
      for (const b of this.bots)
        if (
          !b.dead &&
          b.pos.y < 1.64 &&
          pads.some((q) => distance(q, b.pos) < 3.4) &&
          this.clock >= b.padReady
        ) {
          this.hurt(b, b, "body", 41);
          b.padReady = this.clock + 0.58;
        }
    }
    if (this.mode === 2) {
      const sector = Math.floor(this.clock / 25) % sectors.length;
      if (this.sector !== sector) {
        this.sector = sector;
        this.emit("info", this.player, "阵地转移 · " + "ABC"[sector]);
      }
      const active = this.bots.filter(
        (b) => !b.dead && distance(b.pos, this.zone) <= 5.3 && b.pos.y < 3,
      );
      this.occupation = !active.length
        ? -1
        : active.some((b) => b.team !== active[0].team)
          ? 2
          : active[0].team;
      const team = this.occupation;
      if (team >= 0 && team < 2 && (this.progress[team] += step) >= 1) {
        this.progress[team] -= 1;
        this.award(team);
        for (const b of active) b.captures++;
      }
    }
    if (this.mode === 3) {
      this.tags = this.tags.filter((t) => {
        if (t.until < this.clock) return false;
        const collector = this.bots
          .filter(
            (b) =>
              !b.dead &&
              length(delta(t.pos, b.pos)) < 2.45 &&
              clear(b.eye, offset(t.pos, 0, 0, 0.46, 0)),
          )
          .sort((a, b) => distance(a.pos, t.pos) - distance(b.pos, t.pos))[0];
        if (!collector) return true;
        if (t.team !== collector.team) {
          this.award(collector.team);
          collector.captures++;
          this.emit("score", collector, collector.name + " 回收赏金 +1");
        } else this.emit("info", collector, collector.name + " 销毁了己方芯片");
        return false;
      });
    }
    if (this.mode === 4) {
      if (this.clock >= this.nextBomb) {
        const rage = this.boss.hp < this.boss.maxHp * 0.45;
        this.nextBomb = this.clock + (rage ? 5 : 8);
        for (const m of this.bots)
          if (!m.team && !m.dead)
            this.bombs.push({
              pos: { ...m.pos, y: floor(m.pos.x, m.pos.z, 0, m.pos.y) },
              at: this.clock + (rage ? 1.42 : 2.15),
            });
        this.emit(
          "info",
          this.boss,
          rage ? "巨像过载 · 躲避密集轰炸" : "轨道轰炸 · 撤离红圈",
        );
      }
      this.bombs = this.bombs.filter((mark) => {
        if (mark.at > this.clock) return true;
        this.events.push({
          type: "detonate",
          gear: "pod",
          id: 3,
          pos: mark.pos,
        });
        for (const m of this.bots)
          if (!m.team && length(delta(mark.pos, m.pos)) < 4.7)
            this.hurt(m, this.boss, "body", 112);
        return false;
      });
    }
  }
  tick(input: Input) {
    if (this.winner >= 0) return;
    this.clock += step;
    if (!this.ot && (this.time -= step) <= 0) {
      this.time = 0;
      if (this.mode === 4) {
        this.award(1);
        return;
      }
      if (this.score[0] !== this.score[1]) {
        this.winner = +(this.score[1] > this.score[0]);
        return;
      }
      this.ot = true;
      this.emit("info", this.player, "加时 · 下一分定胜负");
    }
    this.reset = Math.max(0, this.reset - step);
    if (this.priming && !this.reset) {
      const active = this.bots.filter(
        (b) => !b.dead && distance(b.pos, this.core) < 7 && b.pos.y < 5,
      );
      if (active.length) {
        const contested = active.some((b) => b.team !== active[0].team);
        this.unlock = Math.min(1, this.unlock + step / (contested ? 18 : 12));
        if (this.unlock === 1) this.emit("info", this.player, "核心已激活");
      }
    }
    const inputs = this.bots.map((m) =>
      this.drivers
        ? (this.drivers.get(m.id) ?? this.ai(m))
        : m.id
          ? this.ai(m)
          : input,
    );
    this.resolveUse(inputs);
    // Alternate first simulation priority instead of resolving every volley blue-first.
    const start = this.relay
      ? Math.round(this.clock / step) % this.bots.length
      : 0;
    for (let n = 0; n < this.bots.length; n++) {
      const m = this.bots[(n + start) % this.bots.length];
      this.updateMech(m, inputs[m.id]);
    }
    this.advanceMissiles();
    this.objectives();
    if (this.carrier) {
      const m = this.carrier;
      this.core = { ...m.pos };
      if (
        this.needsRelay &&
        distance(m.pos, this.closestRelay(m.pos)) < 4 &&
        m.pos.y < 3
      ) {
        const contested = this.bots.some(
          (b) =>
            b.team !== m.team &&
            !b.dead &&
            distance(b.pos, this.closestRelay(m.pos)) < 4 &&
            b.pos.y < 3,
        );
        this.attune = Math.min(1, this.attune + step / (contested ? 14 : 6));
        if (this.attune === 1) this.emit("info", m, "充能完成 · 护送回基地");
      }
      if (!this.needsRelay && distance(m.pos, base(m.team)) < 4.5) {
        this.score[m.team]++;
        m.captures++;
        this.emit("score", m, (m.team ? "敌方" : "我方") + "成功送回核心");
        if (this.ot || this.score[m.team] === 3) this.winner = m.team;
        this.reset = 6;
        this.unlock = this.attune = 0;
        this.missiles.length = 0;
        this.core = p();
        this.carrier = null;
        this.loose = 0;
        this.linkedTeam = -1;
        this.usedIntercept = [0, 0];
        for (const mech of this.bots) {
          if (this.relay) {
            this.refit(mech, true);
            continue;
          }
          if (mech.dead) continue;
          const spawn = new Mech(mech.id);
          mech.drive = new Drive();
          mech.pos = spawn.pos;
          mech.yaw = spawn.yaw;
          mech.ramWindup = mech.salvo = mech.guardLock = 0;
          mech.vy = mech.dash = mech.nextThink = 0;
          mech.hp = 220;
          mech.energy = 100;
          mech.immune = 1;
          mech.target = -1;
          mech.charge = { left: 0, right: 0 };
          mech.heat = { left: 0, right: 0 };
          this.emit("spawn", mech);
        }
      }
    } else if (
      (this.loose > 0 && (this.loose -= step) <= 0) ||
      Math.abs(this.core.x) > 32 ||
      Math.abs(this.core.z) > 44 ||
      this.core.y < 0
    ) {
      this.loose = 0;
      this.core = p();
      this.attune = 0;
      this.emit("info", this.player, "核心已重置");
    }
    this.world.step();
    for (let j = this.drops.length - 1; j >= 0; j--) {
      const d = this.drops[j];
      d.pos = d.body.translation();
      if (d.pos.y < -3 || this.clock > d.until) this.remove(d);
    }
  }
}
