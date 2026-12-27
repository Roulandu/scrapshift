import { Match, Mech, idle, type Input, type Loadout } from "./match";
import { p } from "./arena";
// Run the real combat pipeline without competing for score or duplicating salvage.
export class Training extends Match {
  moving = false;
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
    this.shots = this.hits = this.damage = this.breaks = 0;
    this.missiles.length = 0;
    for (const d of [...this.drops]) this.remove(d);
    this.emit("spawn", this.player);
  }
  override ai(m: Mech) {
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
    super.tick(i);
    if (this.boss.dead > 1.6) this.boss.dead = 1.6;
    if (!this.boss.dead && this.boss.immune > 0) this.target();
    for (let j = first; j < this.events.length; j++) {
      const e = this.events[j];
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
