import { step, type Input, type Match } from "./match";
import { distance } from "./arena";
import { tuning } from "./drive";
const buttons = {
  dash: "ShiftLeft",
  ram: "KeyF",
  skill: "KeyQ",
  right: "M0",
  left: "M2",
} as const;
type Action = keyof typeof buttons;
type Pending = { until: number; kit: string; x: number; z: number };
// Queue only actual button edges. Held triggers, failed bids and remote AI never generate retries.
export class Intent {
  private queue = new Map<Action, Pending>();
  private grab?: { id: number; until: number; alt: boolean };
  clear() {
    this.queue.clear();
    this.grab = undefined;
  }
  read(g: Match, i: Input, pressed: Set<string>) {
    const m = g.player;
    if (i.classic || m.dead || g.winner >= 0) {
      this.clear();
      return i;
    }
    for (const action of Object.keys(buttons) as Action[]) {
      // An available emergency dash overrides the regular pack cooldown.
      // Never promote a queued normal dash to a new emergency action.
      if (action === "dash" && m.evadeUntil > g.clock) {
        this.queue.delete(action);
        continue;
      }
      const hand = action === "left" || action === "right" ? action : null;
      const gear = hand ? m.kit[hand] : m.kit.back;
      const cd = m.cd[action];
      const blocked = hand
        ? i.vent ||
          !["rail", "shot", "blade"].includes(gear) ||
          m.charge[hand] > 0
        : action === "dash"
          ? gear !== "jet" || g.carrier === m
          : false;
      if (pressed.has(buttons[action])) {
        this.queue.delete(action);
        if (!blocked && cd > 0 && cd <= tuning.actionWindow + 1e-6)
          this.queue.set(action, {
            until: g.clock + tuning.actionWindow,
            kit: gear,
            x: i.x,
            z: i.z,
          });
      }
      const pending = this.queue.get(action);
      if (!pending) continue;
      if (
        blocked ||
        gear !== pending.kit ||
        g.clock > pending.until + 0.001 ||
        cd > tuning.actionWindow + 1e-6
      ) {
        this.queue.delete(action);
        continue;
      }
      // Dispatch only if the upcoming simulation subtraction will actually reach zero.
      if (cd > step) {
        i[action] = false;
        continue;
      }
      i[action] = true;
      if (action === "dash") {
        i.x = pending.x;
        i.z = pending.z;
      }
      this.queue.delete(action);
    }
    // A tap just outside pickup range may follow that one object into reach.
    if (i.use) {
      this.grab = undefined;
      const d = i.coreOnly ? undefined : g.nearby(m, 3.2, i.aim);
      if (!d && (!g.canTake(m) || i.alt) && m.cd.use <= 0) {
        const next = i.coreOnly ? undefined : g.nearby(m, 4.15, i.aim);
        if (
          next ||
          (!i.alt &&
            !g.mode &&
            !g.priming &&
            !g.carrier &&
            !g.reset &&
            distance(m.pos, g.core) < 4.15)
        )
          this.grab = {
            id: next?.id ?? -1,
            until: g.clock + tuning.pickupWindow,
            alt: !!i.alt,
          };
      }
    } else if (this.grab) {
      const q = this.grab;
      const near = g.nearby(m, 3.2, i.aim);
      if (
        g.clock > q.until ||
        m.cd.use > 0 ||
        (q.id < 0
          ? !!g.carrier || !!g.reset
          : !g.drops.some((d) => d.id === q.id))
      )
        this.grab = undefined;
      else if (q.id < 0 ? g.canTake(m) : near?.id === q.id) {
        i.use = true;
        i.coreOnly = q.id < 0;
        i.alt = q.alt;
        this.grab = undefined;
      }
    }
    return i;
  }
}
