import type { Effect, Match } from "./match";
// Local-only, bounded samples. Times are simulation seconds except presentation delay.
export class Recorder {
  next = 0;
  pending?: number;
  path: number[][] = [];
  inputMs: number[] = [];
  events: {
    at: number;
    type: string;
    source?: number;
    gear?: string;
    part?: string;
    reason?: string;
  }[] = [];
  stats = {
    deaths: 0,
    kills: 0,
    shots: 0,
    hits: 0,
    damage: 0,
    stolenDamage: 0,
    breaks: 0,
    lost: 0,
    swaps: 0,
    stolen: 0,
    counters: 0,
    intercepts: 0,
    crossfires: 0,
    evades: 0,
    forcedDrops: 0,
    firstHit: 0,
    firstBreak: 0,
  };
  press() {
    this.pending ??= performance.now();
  }
  draw(g: Match, consumed: boolean) {
    if (consumed && this.pending != null) {
      if (this.inputMs.length < 4096)
        this.inputMs.push(
          Math.round((performance.now() - this.pending) * 10) / 10,
        );
      this.pending = undefined;
    }
    if (g.clock >= this.next && this.path.length < 6000) {
      this.next = g.clock + 0.19;
      const m = g.player;
      this.path.push(
        [g.clock, m.pos.x, m.pos.y, m.pos.z, m.speed, m.hp].map(
          (v) => +v.toFixed(2),
        ),
      );
    }
  }
  log(e: Effect, t: number) {
    const a = this.stats;
    this.movement(e, a);
    this.accuracy(e, a, t);
    this.equipment(e, a, t);
    if (
      (e.id === 0 || e.source === 0) &&
      [
        "boom",
        "swap",
        "break",
        "counter",
        "take",
        "intercept",
        "crossfire",
        "evade",
        "score",
        "spawn",
      ].includes(e.type) &&
      this.events.length < 2048
    )
      this.events.push({
        at: +t.toFixed(3),
        type: e.type,
        source: e.source,
        gear: e.gear,
        part: e.hand ?? e.part,
        reason: e.type === "boom" ? e.text : undefined,
      });
  }
  export(g: Match, scenario?: string) {
    const payload = {
      format: "scrapshift/telemetry/1",
      mode: g.mode,
      scenario,
      duration: g.clock,
      score: g.score,
      stats: this.stats,
      events: this.events,
      trajectory: this.path,
      inputToDrawMs: this.inputMs,
    };
    const a = document.createElement("a");
    a.download = "SCRAPSHIFT-" + Date.now() + ".json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(payload)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2500);
  }

  private movement(e: Effect, a: Recorder["stats"]) {
    if (e.type === "intercept" && !e.id) a.intercepts++;
    if (!e.id && e.type === "crossfire") a.crossfires++;
    if (!e.id && e.type === "evade") a.evades++;
    if (e.type === "take" && e.part === "back" && e.source === 0)
      a.forcedDrops++;
    if (e.type === "boom") {
      if (e.id === 0) a.deaths++;
      else if (e.source === 0) a.kills++;
    }
  }

  private accuracy(e: Effect, a: Recorder["stats"], t: number) {
    if (e.id === 0 && ["fire", "launch"].includes(e.type)) a.shots++;
    if (e.type === "damage" && e.source === 0) {
      a.hits++;
      a.damage += e.amount || 0;
      if (e.stolen) a.stolenDamage += e.amount || 0;
      a.firstHit ||= t;
    }
  }

  private equipment(e: Effect, a: Recorder["stats"], t: number) {
    if (e.type === "break" && e.source === 0) {
      a.breaks++;
      a.firstBreak ||= t;
    }
    if (e.type === "break" && !e.id) a.lost++;
    if (e.type === "swap" && e.gear && !e.id) {
      a.swaps++;
      if ((e.source ?? -1) >= 3) a.stolen++;
    }
    if (e.type === "counter" && !e.id) a.counters++;
  }
}
