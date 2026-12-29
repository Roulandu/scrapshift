import { Rig } from "./rig";
import { type Effect } from "./match";
import { clamp } from "./arena";
import type { View } from "./render";

export function impactEvent(view: View, e: Effect) {
  if (e.type === "step" && !e.id) view.footShock = 0.042;
  const rig = view.rigs[e.id];
  if (e.type === "hit") {
    rig.hit = Math.min(1, rig.hit + Math.min(1, (e.amount ?? 16) / 38));
    if (e.dir) rig.impact(e.dir, e.amount ?? 15);
    if (e.surface === "shield") rig.shieldHit = 1;
    else rig.absorb(e.part, e.amount ?? 15);
  }
  if (e.type === "swap" || e.type === "break") {
    if (e.hand === "left" || e.hand === "right")
      rig.hold[e.hand === "left" ? 1 : 0] = 0;
    rig.lock = 0.39;
    rig.pending = e.hand || "";
  }
  // Later shotgun pellets may connect even if the first ray missed.

  return rig;
}

function weaponImpulse(e: Effect) {
  const [power, stiffness, stroke, impulse] = (
    {
      gat: [0.44, 25, 0.33, 0.028],
      rail: [2.73, 18, 1.05, 0.125],
      shot: [2.35, 21, 0.92, 0.114],
      blade: [0.54, 19, 0.39, 0.07],
      pod: [1.15, 15, 0.61, 0.093],
      pulse: [0.31, 21, 0.24, 0.019],
    } as Record<string, number[]>
  )[e.gear!];

  return { stroke, stiffness, power, impulse };
}

export function firingEvent(view: View, e: Effect, rig: Rig) {
  if (e.type === "fire" || e.type === "launch") {
    const { stroke, stiffness, power, impulse } = weaponImpulse(e);
    if (e.gear === "blade" && e.hit) rig.slashStop = 0.093;
    rig.strike(e.hand === "left" ? 1 : 0, stroke);
    if (!e.id) {
      if (e.hit && e.surface === "armor")
        rig.hold[e.hand === "left" ? 1 : 0] =
          e.gear === "rail" ? 0.042 : e.gear === "shot" ? 0.028 : 0;
      view.spring = stiffness;
      view.lensKick = Math.min(
        0.039,
        view.lensKick + stroke * 0.026 * view.recoil,
      );
      view.rollImpulse +=
        (e.hand === "left" ? 1 : -1) * stroke * 0.013 * view.recoil;
      view.kickV += power * view.recoil * (1 - 0.41 * view.zoom);
      view.side += (e.hand === "left" ? -1 : 1) * power * 0.003 * view.recoil;
      view.shake = impulse;
      view.spread = Math.min(17, view.spread + stroke * 13);
    }
  }
}

export function combatFeedback(view: View, e: Effect, rig: Rig) {
  if (!e.id && e.type === "hit") {
    view.shake = Math.max(
      view.shake,
      Math.min(0.125, 0.014 + (e.amount ?? 10) * 0.00175),
    );
    if (e.dir)
      view.rollImpulse = clamp(
        view.rollImpulse +
          (e.dir.x * Math.cos(view.yaw) - e.dir.z * Math.sin(view.yaw)) *
            Math.min(0.031, (e.amount ?? 10) * 0.0008),
        -0.055,
        0.055,
      );
  }
  if (e.type === "evade" && e.dir)
    rig.juke =
      0.17 *
      (e.dir.x * Math.cos(rig.root.rotation.y) -
        e.dir.z * Math.sin(rig.root.rotation.y));
  if (!e.id && e.type === "evade" && e.dir) {
    const side = e.dir.x * Math.cos(view.yaw) - e.dir.z * Math.sin(view.yaw);
    view.rollImpulse = clamp(view.rollImpulse - side * 0.037, -0.055, 0.055);
    view.shake = Math.max(view.shake, 0.055);
  }
  if (!e.id && (e.type === "ram" || e.type === "dash")) view.shake = 0.095;
}
