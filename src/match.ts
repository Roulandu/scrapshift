import {
  advanceClock,
  thermalVents,
  holdSector,
  collectTags,
  bombardment,
  primeCore,
  chargeCore,
  pilotInputs,
} from "./objectives";
import { chooseInput } from "./bot-input";
import { planRoute } from "./tactics";
import {
  dodgeDirection,
  updateShield,
  triggerPad,
  jump,
  jetLaunch,
  emergencyDash,
  normalDash,
  verticalMotion,
  drivePilot,
  vent,
  coolWeapon,
  chargeWeapon,
  firePod,
  ram,
} from "./movement";
import {
  absorbDamage,
  breakModule,
  recordHit,
  crossfire,
  destroyPilot,
} from "./damage";
import {
  barrelPosition,
  guns,
  tracePilots,
  contactSurface,
  stepMissiles,
  consumeShot,
  firePellets,
  launchMissile,
  weaponFor,
} from "./ballistics";
import {
  resolveUse,
  createColliders,
  scatterEquipment,
  rankInterceptions,
  spawnBehindCover,
  restorePilot,
  takeCore,
  installDrop,
} from "./deployment";
import { Drive } from "./drive";
import { rules } from "./operations";
import R from "@dimforge/rapier3d-compat";
import {
  field,
  sectors,
  p,
  clamp,
  along,
  delta,
  distance,
  unit,
  offset,
  floor,
  base,
  length,
  clear,
  type Point,
} from "./arena";
import {
  step,
  slots,
  pilots,
  Mech,
  type Gear,
  type Slot,
  type Loadout,
  type Input,
  type Drop,
  type Effect,
} from "./mech";
export * from "./mech";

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
    createColliders(this);
    for (const s of [-1, 1]) {
      if (field) {
        scatterEquipment(this, s);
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
  use(m: Mech, alt = false, selected?: Drop | null) {
    if (m.cd.use > 0 || m.dead) return;
    if (!selected && this.canTake(m)) {
      takeCore(this, m);
      return;
    }
    const d = selected === undefined ? this.nearby(m) : selected;
    if (!d) return;
    installDrop(this, d, alt, m);
  }
  trace(o: Point, v: Point, team: number, max = 130) {
    let { t, target, part } = tracePilots(this, max, o, v, team);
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
    const { surface, normal } = contactSurface(target, t, max, end, v);
    return { end, target, part, surface, normal, t };
  }
  hurt(b: Mech, a: Mech, key: Slot | "body", damage: number, stolen = false) {
    if (b.dead || b.immune > 0) return;
    if (a !== b) b.assists.set(a.id, this.clock);
    let guarded: boolean;
    ({ guarded, damage } = absorbDamage(this, b, a, damage));
    if (key !== "body" && b.kit[key] !== "empty") {
      b.armor[key] -= damage;
      if (b.armor[key] <= 0) {
        breakModule(this, b, key, a);
      }
      damage *= 0.53;
    }
    recordHit(this, b, damage, a, guarded, key, stolen);
    crossfire(this, b, a);
    if (b.hp > 0) return;
    destroyPilot(this, b, a);
  }
  advanceMissiles() {
    stepMissiles(this);
  }
  barrel(m: Mech, hand: "right" | "left" | "skill", aim: Point) {
    return barrelPosition(m, hand, aim);
  }
  shoot(m: Mech, hand: "right" | "left" | "skill", aim: Point) {
    const g = weaponFor(hand, m);
    if (m.cd[hand] > 0 || !(g in guns)) return;
    if (m.forwardSpawn) m.immune = 0;
    const { range, spread, n, damage } = consumeShot(this, g, m, hand);
    const { origin, dir } = this.barrel(m, hand, aim);
    const from = m.takenFrom[hand === "skill" ? "back" : hand];
    const stolen =
      g !== "pulse" &&
      from != null &&
      from >= 0 &&
      this.bots[from]?.team !== m.team;
    if (g === "pod") {
      launchMissile(this, origin, dir, m, range, stolen, from, g, hand);
      return;
    }
    const jitter =
      spread *
      (m.focused && g !== "shot" ? 0.53 : 1) *
      (m.kit.legs === "tank" ? 0.7 : 1) *
      (1 + m.speed * 0.024 + m.mass * 0.007);
    firePellets(
      this,
      n,
      jitter,
      dir,
      origin,
      m,
      range,
      damage,
      stolen,
      from,
      g,
      hand,
    );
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
    return rankInterceptions(this, cutting, side, m, goal, carrier);
  }
  private refit(m: Mech, rally: boolean, intercept = false) {
    restorePilot(this, m, rally);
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
    spawnBehindCover(this, rally, m);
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
    updateShield(m, dt, i);
    const ground = floor(m.pos.x, m.pos.z, 0.88, m.pos.y),
      on = m.pos.y <= ground + 0.001;
    i = triggerPad(this, on, m, i);
    jump(m, i, on, dt, jet);
    jetLaunch(this, i, m, jet);
    emergencyDash(this, m, i);
    normalDash(this, i, m, jet);
    verticalMotion(m, dt, ground);
    drivePilot(this, m, i, dt, on);
    vent(this, i, m);
    const aim = i.aim || offset(m.eye, m.yaw, 0, 0, 80);
    m.pitch = Math.atan2(aim.y - m.eye.y, distance(aim, m.eye));
    for (const k of ["right", "left"] as const) {
      coolWeapon(m, k, dt, i);
      chargeWeapon(this, m, k, i, dt, aim);
    }
    firePod(this, m, i, aim, dt);
    ram(this, i, m, dt);
  }
  think(m: Mech) {
    return planRoute(this, m);
  }
  // An unsteered dodge favors clear footing, cover from recent attackers and sight of the carrier.
  slipDirection(m: Mech) {
    return dodgeDirection(this, m);
  }
  ai(m: Mech): Input {
    return chooseInput(this, m);
  }
  award(team: number) {
    if (this.winner >= 0) return;
    this.score[team]++;
    if (this.ot || this.score[team] >= this.rule.target) this.winner = team;
  }
  objectives() {
    thermalVents(this);
    holdSector(this);
    collectTags(this);
    bombardment(this);
  }
  tick(input: Input) {
    if (this.winner >= 0) return;
    if (advanceClock(this)) return;
    this.reset = Math.max(0, this.reset - step);
    primeCore(this);
    const inputs = pilotInputs(this, input);
    resolveUse(this, inputs);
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
      chargeCore(this, m);
      this.deliverCore(m);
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

  private resetPilots() {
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

  private deliverCore(m: Mech) {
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
      this.resetPilots();
    }
  }
}
