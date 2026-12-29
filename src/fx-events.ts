import { Matrix } from "@babylonjs/core/Maths/math.vector";
import { p, along, delta, length, offset, clear, type Point } from "./arena";
import type { Effect } from "./match";
import type { Rig } from "./rig";
import type { Fx } from "./fx";

export const noise = () => Math.random() * 2 - 1;

function muzzleSparks(
  fx: Fx,
  e: Effect,
  muzzle: { x: number; y: number; z: number },
  scale: 1.73 | 1.47 | 1.16,
  blue: boolean,
) {
  if (e.dir && e.gear !== "blade") {
    const d = e.dir!;
    for (const a of [-1, 1]) {
      const tip = along(muzzle, d, 0.38 * scale);
      tip.x += a * d.z * 0.48 * scale;
      tip.z -= a * d.x * 0.48 * scale;
      if (clear(muzzle, tip))
        fx.get(blue ? "arc" : "fire", tip, 0.057, scale * 0.61);
    }
  }
}

export function evadeTrail(fx: Fx, e: Effect, o: Point) {
  const d = e.dir!;
  for (const sign of [-1, 1]) {
    const q = p(o.x + d.z * sign * 0.82, o.y - 1.37, o.z - d.x * sign * 0.82);
    fx.get("wave", q, 0.23, 0.83);
    fx.get("smoke", q, 0.46, 0.6, p(-d.x * 3, 0.8, -d.z * 3));
    for (let k = 0; k < 4; k++) {
      const at = along(q, p(0, 1, 0), k * 0.36);
      fx.line(
        at,
        along(at, d, -1.1 - Math.random() * 0.9),
        0.042,
        "beam",
        0.12,
      );
    }
  }
}

function wreckage(fx: Fx, e: Effect, rig: Rig) {
  if (e.type === "boom")
    for (const name of [
      "body",
      "head",
      "right",
      "left",
      "shin1",
      "shin-1",
      "back",
    ]) {
      const src = rig.node(name);
      if (
        !src ||
        fx.pool.filter((a) => a.kind === "wreck" && a.life > 0).length > 18
      )
        continue;
      const mesh = src.clone("wreck", null, true);
      mesh.parent = null;
      mesh.setEnabled(true);
      mesh.position.copyFrom(src.getAbsolutePosition());
      mesh.setPivotMatrix(Matrix.Translation(0, name === "body" ? -2.4 : 0, 0));
      if (name === "body") mesh.position.y += 2.4;
      fx.pool.push({
        mesh,
        kind: "wreck",
        life: 1.8,
        max: 1.8,
        size: 1,
        vel: p(noise() * 7, 6 + Math.random() * 7, noise() * 7),
      });
    }
}

export function explosion(fx: Fx, e: Effect, o: Point, rig: Rig) {
  const big = e.type !== "break";
  fx.burst(o, big ? 34 : 14);
  if (!big) {
    for (let j = 0; j < 6; j++) {
      const q = along(o, p(noise(), noise(), noise()), 0.45);
      fx.line(o, q, 0.029, "beam", 0.107);
    }
  }
  fx.lamp(o, big ? 88 : 26, big ? 0.31 : 0.12);
  fx.get("wave", o, 0.32, big ? 1.89 : 0.92);
  fx.get("fire", o, 0.22, big ? 3.74 : 1.77);
  for (let j = 0; j < (big ? 9 : 3); j++) {
    fx.get(
      "smoke",
      o,
      1.36,
      0.88,
      p(noise() * 2, Math.random() * 4, noise() * 2),
    );
    fx.get(
      "fire",
      o,
      0.23 + Math.random() * 0.16,
      1.29,
      p(noise() * 4, Math.random() * 5, noise() * 4),
    );
  }
  wreckage(fx, e, rig);
}

export function muzzleOrigin(
  e: Effect,
  o: Point,
  end: Point,
  rig: Rig,
  side: 1 | -1,
) {
  if (
    (e.type === "fire" || e.type === "pellet") &&
    e.gear !== "blade" &&
    length(delta(o, end)) > 0.52
  ) {
    const tip = rig.socket(side, "tip", e.gear || "");
    if (tip && length(delta(o, tip)) < 0.89 && clear(o, tip))
      o = p(tip.x, tip.y, tip.z);
  }
  return o;
}

export function fireFlash(
  fx: Fx,
  e: Effect,
  blue: boolean,
  o: Point,
  rig: Rig,
) {
  if (e.type === "fire") {
    const scale = e.gear === "shot" ? 1.73 : blue ? 1.47 : 1.16;
    const muzzle = { ...o };
    if (e.gear === "gat" && e.dir) {
      const phase = (Math.round(fx.v.time * 12) * Math.PI) / 3;
      muzzle.x += Math.sin(phase) * 0.17 * e.dir.z;
      muzzle.z -= Math.sin(phase) * 0.17 * e.dir.x;
      muzzle.y += Math.cos(phase) * 0.17;
    }
    fx.get(blue ? "arc" : "fire", muzzle, 0.074, scale);
    fx.lamp(o, scale * 41, 0.093, blue);
    muzzleSparks(fx, e, muzzle, scale, blue);
    if (!blue) {
      const dir = e.dir || p(0, 0, 1),
        sign = e.hand === "left" ? -1 : 1;
      fx.get(
        "shell",
        rig.socket(sign, "case", e.gear || "") ?? along(o, dir, -0.87),
        0.91,
        0.238,
        p(
          dir.z * sign * 5 - dir.x * 1.9,
          3.4 + Math.random(),
          -dir.x * sign * 5 - dir.z * 1.9,
        ),
      );
      fx.get("smoke", o, 0.34, 0.261, p(noise(), 1.8, noise()));
    } else fx.get("wave", o, 0.16, 0.837);
  }
}

export function tracer(
  fx: Fx,
  e: Effect,
  o: Point,
  rig: Rig,
  end: Point,
  blue: boolean,
) {
  if (e.gear === "blade") {
    for (let j = -3; j < 4; j++)
      fx.get(
        "arc",
        offset(o, rig.root.rotation.y, j * 0.37, j * 0.21, 1.46 - 0.09 * j * j),
        0.113,
        0.71,
      );
  } else {
    fx.line(
      o,
      end,
      blue ? 0.066 : 0.025,
      blue ? "beam" : "slug",
      blue ? 0.134 : 0.042,
    );
    if (blue) {
      let prev = o;
      const d = delta(o, end);
      for (let i = 1; i <= 9; i++) {
        const q = along(o, d, i / 9);
        q.y += noise() * 0.12;
        fx.line(prev, q, 0.02, "beam", 0.18);
        prev = q;
      }
    }
  }
}
