import type { Mech, Input } from "./match";
export const tuning = {
  light: { start: 0.075, stop: 0.09, turn: 0.095, dash: 32, cost: 13 },
  medium: { start: 0.1, stop: 0.12, turn: 0.135, dash: 29, cost: 15 },
  heavy: { start: 0.155, stop: 0.175, turn: 0.195, dash: 25, cost: 17 },
  actionWindow: 0.1,
  pickupWindow: 0.125,
  jumpBuffer: 0.14,
  edge: 0.095,
  ads: 0.16,
  shoulder: 2.03,
  crossfire: 0.75,
  evadeWindow: 1.15,
  evadeCooldown: 6,
  evadeReacquire: 0.29,
  evadeReaction: [0.38, 0.21, 0.16, 0.12],
};
export function handling(m: Mech) {
  return m.kit.legs === "tank" || m.mass >= 17
    ? tuning.heavy
    : m.mass <= 11
      ? tuning.light
      : tuning.medium;
}
export class Drive {
  x = 0;
  z = 0;
  buffer = 0;
  edge = 0;
  jump(i: Input, on: boolean, dt: number) {
    this.edge = on ? tuning.edge : Math.max(0, this.edge - dt);
    this.buffer = i.jump ? tuning.jumpBuffer : Math.max(0, this.buffer - dt);
    if (i.classic) {
      this.buffer = this.edge = 0;
      return i.jump && on;
    }
    if (this.buffer > 0 && this.edge > 0) {
      this.buffer = this.edge = 0;
      return true;
    }
    return false;
  }
  move(m: Mech, i: Input, dt: number, speed: number) {
    const n = Math.max(1, Math.hypot(i.x, i.z)),
      x = (i.x * speed) / n,
      z = (i.z * speed) / n;
    const d = handling(m);
    if (m.dash) {
      const v = i.classic ? 29 : d.dash;
      this.x = m.dx * speed;
      this.z = m.dz * speed;
      return { vx: m.dx * v, vz: m.dz * v };
    }
    const a = x - this.x,
      b = z - this.z,
      changing = x * this.x + z * this.z < 0;
    const interval = !x && !z ? d.stop : changing ? d.turn * 0.5 : d.start;
    const k = i.classic
      ? 1
      : Math.min(
          1,
          (dt * speed) / (interval * Math.max(1e-6, Math.hypot(a, b))),
        );
    this.x += a * k;
    this.z += b * k;
    return { vx: this.x, vz: this.z };
  }
}
