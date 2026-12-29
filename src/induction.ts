import {
  Match,
  idle,
  type Input,
  type Mech,
  type Slot,
  type Drop,
  type Gear,
} from "./match";
import { p, base, distance, offset } from "./arena";
import { caption, type Bindings } from "./bindings";

// Scripted opening encounter. Shooting, cover, salvage, cooling and movement all use Match.
export class Induction extends Match {
  phase = 0;
  since = 0;
  usedDash = false;
  constructor(public replay = false) {
    super(62839, 1, {
      right: "gat",
      left: "shield",
      back: "jet",
      legs: "spring",
    });
    for (const b of this.bots) if (b.id !== 0 && b.id !== 3) b.dead = Infinity;
    for (const d of [...this.drops]) this.remove(d);
    this.boss.pos = p(3.1, 0, -19.4);
    this.boss.kit.left = "empty";
    this.boss.callsign = "R-13";
    this.time = 600;
  }
  override get rule() {
    return {
      ...super.rule,
      name: "紧急启动",
      target: 1,
      action: "反击",
      duration: 600,
    };
  }
  override award() {}
  get cannon() {
    return this.drops.find((d) => d.owner === 3 && d.gear === "rail");
  }
  get goal() {
    switch (this.phase) {
      case 0:
        return p(0, 0.45, -28.7);
      case 2:
        return offset(this.boss.pos, Math.PI, 1.225, 2.51, 0.27);
      case 3:
        return this.cannon?.pos ?? this.boss.pos;
      case 5:
        return base(0);
      default:
        return this.boss.eye;
    }
  }
  prompt(k: Bindings, en: boolean) {
    const key = (a: keyof Bindings) => caption(k[a]);
    const hints = en
      ? [
          "Dash to the marker  /  " + key("ShiftLeft"),
          "Fire your Gatling at R-13  /  LMB",
          "Arm lost! Hold " +
            key("ControlLeft") +
            " and fire at the marked shoulder",
          "Close in · " + key("KeyE") + " to fit the railgun",
          "Aim for the torso · Hold LMB through the charge",
          "Return to the blue extraction ring",
        ]
      : [
          "按 " + key("ShiftLeft") + " 冲刺，抵达前方标记",
          "按住鼠标左键，用加特林命中 R-13",
          "右臂被毁！按住 " +
            key("ControlLeft") +
            " 精瞄，用左键脉冲枪打断标记炮臂",
          "靠近掉落的电磁炮，按 " + key("KeyE") + " 装到右臂",
          "瞄准胸甲，按住左键蓄能射击，击毁 R-13",
          "带上战利品，返回蓝色撤离圈",
        ];
    return hints[this.phase];
  }
  override ai(m: Mech): Input {
    if (m !== this.boss || m.dead) return idle();
    const elapsed = this.clock - this.since;
    const aggressive = this.phase === 4 && elapsed > 2;
    return {
      ...idle(),
      yaw: aggressive
        ? Math.atan2(this.player.pos.x - m.pos.x, this.player.pos.z - m.pos.z)
        : Math.PI,
      x: aggressive ? Math.sin(elapsed * 1.7) * 0.23 : 0,
      aim: this.player.eye,
      right: aggressive && elapsed % 3 < 0.33,
    };
  }
  override hurt(
    b: Mech,
    a: Mech,
    k: Slot | "body",
    damage: number,
    stolen = false,
  ) {
    if (b === this.boss) {
      if (this.phase === 0 || this.phase === 3) return;
      if (this.phase === 1) {
        super.hurt(b, a, "body", Math.min(damage, 8));
        this.advance();
        return;
      }
      if (this.phase === 2 && k !== "right") return;
      if (this.phase === 4 && this.player.kit.right !== "rail") return;
    }
    // Keep the objective weapon usable. R-13 can still kill the trainee by damaging the hull.
    super.hurt(
      b,
      a,
      this.phase === 4 && b === this.player ? "body" : k,
      damage,
      stolen,
    );
  }
  override use(m: Mech, alt = false, d?: Drop | null) {
    if (m === this.player && (this.phase !== 3 || d !== this.cannon)) return;
    super.use(m, false, d);
  }
  override drop(
    gear: Gear,
    where: ReturnType<typeof p>,
    owner = -1,
    registered = owner === 0,
    issued?: number,
  ) {
    if (owner === 0 || (owner === 3 && gear !== "rail")) return;
    super.drop(gear, where, owner, registered || !!this.replay, issued);
    if (owner === 3 && gear === "rail") {
      const d = this.drops.at(-1)!;
      d.until = Infinity;
      d.body.setLinvel(p(-1.4, 3, -3), true);
    }
  }
  advance() {
    this.phase++;
    this.since = this.clock;
    if (this.phase === 2) {
      this.emit("fire", this.boss, undefined, {
        gear: "rail",
        hand: "right",
        pos: this.goal,
        end: offset(this.player.pos, this.player.yaw, 1.2, 2.5, 0),
        hit: true,
        surface: "armor",
      });
      this.player.shield = false;
      super.hurt(this.player, this.boss, "right", 92);
    }
    if (this.phase === 4) {
      this.boss.hp = 140;
      this.boss.kit.left = "empty";
    }
    if (this.phase === 5) {
      this.boss.dead = Infinity;
      this.player.captures = 1;
    }
  }
  override tick(i: Input) {
    if (this.winner >= 0) return;
    const start = this.events.length;
    super.tick({ ...i, ram: false, alt: false, coreOnly: false });
    const m = this.player;
    if (this.time <= 0 || m.dead) {
      this.winner = 1;
      return;
    }
    if (this.phase === 0) {
      this.usedDash ||= this.events
        .slice(start)
        .some((e) => e.type === "dash" && !e.id && !!m.dash);
      if (this.usedDash && distance(m.pos, this.goal) < 3.6) this.advance();
      return;
    }
    if (this.phase === 2 && this.boss.kit.right === "empty") this.advance();
    else if (this.phase === 3 && m.kit.right === "rail") this.advance();
    else if (this.phase === 4 && this.boss.dead) this.advance();
    else if (this.phase === 5 && distance(m.pos, base(0)) < 4.4) {
      this.score = [1, 0];
      this.winner = 0;
    }
  }
}
