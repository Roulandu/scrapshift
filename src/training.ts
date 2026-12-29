import { Match, Mech, idle, type Input, type Loadout } from "./match";
import { p } from "./arena";
// Run the real combat pipeline without competing for score or duplicating salvage.
export class Training extends Match {
  moving = false;
  crossfire = false;
  drillStart = 0;
  volley = 0;
  impacts = 0;
  escaped = false;
  aimPoint = p();
  get drillTime() {
    return this.clock - this.drillStart;
  }
  override get emergencyEnabled() {
    return this.crossfire;
  }
  cycle() {
    if (this.crossfire) {
      this.crossfire = false;
      this.moving = false;
    } else if (this.moving) {
      this.moving = false;
      this.crossfire = true;
    } else this.moving = true;
  }
  shots = 0;
  hits = 0;
  breaks = 0;
  damage = 0;
  direction = -1;
  constructor(kit: Loadout) {
    super(62839, 1, { ...kit });
    for (const m of this.bots) if (m.id !== 0 && m.id !== 3) m.dead = Infinity;
    for (const d of [...this.drops]) this.remove(d);
    this.target();
  }
  target() {
    Object.assign(this.boss, new Mech(3), { pos: p(3.1, 0, -19) });
    this.direction = -1;
  }
  resetRange() {
    Object.assign(this.player, new Mech(0), { kit: { ...this.startingKit } });
    this.target();
    this.bots[4].dead = Infinity;
    this.drillStart = this.clock;
    this.escaped = false;
    this.volley = this.impacts = 0;
    if (this.crossfire) {
      this.aimPoint = this.player.eye;
      for (const id of [3, 4]) {
        const b = this.bots[id];
        Object.assign(b, new Mech(id), {
          pos: p(id === 3 ? -4.2 : 4.2, 0, -21),
          callsign: id === 3 ? "A-01" : "A-02",
        });
        b.kit.right = "gat";
        b.kit.left = "rail";
        this.emit("spawn", b);
      }
    }
    this.shots = this.hits = this.damage = this.breaks = 0;
    this.missiles.length = 0;
    for (const d of [...this.drops]) this.remove(d);
    this.emit("spawn", this.player);
  }
  override ai(m: Mech): Input {
    if (this.crossfire) {
      if (m.dead) return idle();
      const t = this.drillTime;
      const aim = this.aimPoint;
      // A single ranging burst, then two charged shots at the last marked location.
      return {
        ...idle(),
        yaw: Math.atan2(aim.x - m.pos.x, aim.z - m.pos.z),
        aim,
        right: t >= 1.1 && t < 1.2 && m.kit.right === "gat",
        left: t >= 1.68 && t < 1.76 && m.kit.left === "rail",
      };
    }
    if (m.pos.x > 3.82) this.direction = -1;
    else if (m.pos.x < -1.95) this.direction = 1;
    return {
      ...idle(),
      yaw: Math.PI,
      x: this.moving && m === this.boss ? this.direction * 0.53 : 0,
    };
  }
  override award() {}
  override tick(i: Input) {
    const first = this.events.length;
    this.time = 300;
    if (this.crossfire && this.drillTime < 1.1) this.aimPoint = this.player.eye;
    super.tick(i);
    if (!this.crossfire && this.boss.dead > 1.6) this.boss.dead = 1.6;
    if (!this.crossfire && !this.boss.dead && this.boss.immune > 0)
      this.target();
    this.recordShots(first);
  }

  private crossfireResult(e: Match["events"][number]) {
    if (this.crossfire) {
      if (e.type === "evade" && !e.id) this.escaped = true;
      if (e.id >= 3 && e.type === "fire" && e.gear === "rail") {
        this.volley++;
        if (e.hit) this.impacts++;
      }
    }
  }

  private recordShots(first: number) {
    for (let j = first; j < this.events.length; j++) {
      const e = this.events[j];
      this.crossfireResult(e);
      if (
        !e.id &&
        (e.type === "fire" || e.type === "pellet" || e.type === "detonate")
      ) {
        this.shots++;
        if (e.hit) this.hits++;
      }
      if (e.type === "damage") this.damage += e.amount || 0;
      if (e.type === "break" && e.source === 0) this.breaks++;
      if (e.type === "swap") e.recovered = false;
    }
  }
}
