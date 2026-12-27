import { Match, type Loadout, type Input, type Mech, idle } from "./match";
import { tuning } from "./drive";
import { p, sectors, distance } from "./arena";

// Two live pilots and a real relay. No forced hits, target invulnerability or scripted outcome.
export class LastRun extends Match {
  secured = false;
  expired = false;
  firstSteal?: number;
  constructor(
    kit: Loadout,
    public lane: 1 | -1 = 1,
  ) {
    super(lane === 1 ? 7403 : 7407, 0, { ...kit });
    if (!this.relay)
      throw new Error("Select the dock before starting the interception");
    for (const m of this.bots)
      if (m !== this.player && m !== this.boss) m.dead = Infinity;
    for (const d of [...this.drops]) this.remove(d);
    this.kits.set(3, {
      right: "rail",
      left: "shield",
      back: "jet",
      legs: "spring",
    });
    this.boss.kit = { ...this.kits.get(3)! };
    this.boss.callsign = "R-13";
    this.boss.pos = { ...sectors[lane === 1 ? 1 : 2] };
    this.boss.yaw = 0;
    this.carrier = this.boss;
    this.core = { ...this.boss.pos };
    this.linkedTeam = 1;
    this.unlock = 1;
    this.attune = 0.42;
    this.score = [2, 2];
    this.time = 90;
    const a = this.player;
    a.pos = lane === 1 ? p(12.1, 0, -15) : p(-26, 0, -12.6);
    a.yaw =
      Math.atan2(this.core.x - a.pos.x, this.core.z - a.pos.z) -
      Math.asin(tuning.shoulder / distance(a.pos, this.core));
    // A spare weapon rewards a deliberate detour on the inside of each approach.
    this.drop(
      lane === 1 ? "shot" : "blade",
      lane === 1 ? p(10.6, 0, -11) : p(-18.4, 0, -8.3),
    );
  }
  override ai(m: Mech): Input {
    if (m !== this.boss && m !== this.player) return idle();
    return super.ai(m);
  }
  override tick(i: Input) {
    if (this.winner >= 0) return;
    const first = this.events.length;
    super.tick(i);
    for (let j = first; j < this.events.length; j++) {
      const e = this.events[j];
      if (e.type === "swap") e.recovered = false;
      if (e.type === "take" && !e.id && this.carrier === this.player)
        this.firstSteal ??= this.clock;
    }
    if (this.carrier === this.player && !this.needsRelay) this.secured = true;
    if (this.winner < 0 && this.time <= 0) {
      this.ot = false;
      this.expired = true;
      this.winner = 1;
    }
    // A score refits the six standard seats. Keep unused seats out of the final scene too.
    if (this.winner >= 0)
      for (const m of this.bots)
        if (m !== this.player && m !== this.boss) m.dead = Infinity;
  }
}
