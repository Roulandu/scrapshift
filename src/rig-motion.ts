import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Mech } from "./match";
import { floor, clamp, offset } from "./arena";
import type { Rig } from "./rig";

type Limb = {
  s: 1 | -1;
  hand: "left" | "right";
  g: Mech["kit"]["right"] | Mech["kit"]["left"];
  arm: Mesh;
  gun: Mesh;
  phase: number;
  j: number;
  m: Mech;
};

function weaponAccessories(
  rig: Rig,
  limb: Limb,
  dt: number,
  r: number,
  hip: Mesh | undefined,
  time: number,
) {
  const { s, hand, j, m } = limb;
  const spin = rig.node("spin" + s),
    mag = rig.node("mag" + s),
    lock = rig.node("lock" + s);
  if (spin) {
    spin.position.z = 0.813 - 0.169 * rig.travel[j];
    spin.rotation.z += dt * (rig.v.garage ? 0.41 : 38 * rig.spin[j]);
  }
  if (mag) mag.position.z = 0.52 - 0.31 * r;
  if (lock) lock.rotation.x = rig.pending === hand ? rig.lock * 3 : 0;
  if (rig.pending === "back" && rig.node("back"))
    rig.node("back")!.position.z = -0.726 - rig.lock * rig.lock * 3.9;
  if (rig.pending === "legs" && hip)
    hip.position.x = s * (0.537 + rig.lock * rig.lock * 1.49);
  if (m.size > 1 && rig.node("mantle"))
    rig.node("mantle")!.position.y =
      0.055 * Math.sin(time * (m.hp < 1260 ? 6 : 2));
}

function groundClearance(m: Mech, turn: number, s: 1 | -1, reach: number) {
  const ahead = offset(m.pos, m.yaw + turn, s * 0.489, 0, reach);
  const stepUp = clamp(floor(ahead.x, ahead.z, 0, m.pos.y) - m.pos.y, 0, 0.18);

  return stepUp;
}

export function locomotion(rig: Rig, m: Mech, dt: number, speed: number) {
  const dx = m.pos.x - rig.old.x,
    dz = m.pos.z - rig.old.z;
  if (Math.hypot(dx, dz) > 0.0001) {
    let angle = Math.atan2(dx, dz) - m.yaw;
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
    rig.reverse = Math.cos(angle) < 0 ? -1 : 1;
    rig.bodyYaw = clamp(
      Math.abs(angle) > Math.PI * 0.5
        ? angle - Math.sign(angle) * Math.PI
        : angle,
      -0.91,
      0.91,
    );
  }
  rig.old = { ...m.pos };
  if (rig.lastVy === 0 && m.vy > 5) rig.land = 0.16;
  if (rig.lastVy < -4 && m.vy === 0) {
    rig.land = Math.min(0.19, -rig.lastVy * 0.012);
    rig.v.fx.land(m.pos);
  }
  rig.lastVy = m.vy;
  rig.land *= Math.exp(-10 * dt);
  rig.walk += (speed - rig.walk) * Math.min(1, dt * 16);
  rig.lock = Math.max(0, rig.lock - dt);
}

export function suspension(
  rig: Rig,
  m: Mech,
  dt: number,
  air: boolean,
  speed: number,
) {
  const deltaYaw = m.yaw - rig.previousYaw;
  rig.yawLag =
    clamp(
      rig.yawLag + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)),
      -0.31,
      0.31,
    ) * Math.exp(-8 * dt);
  rig.previousYaw = m.yaw;
  rig.guard += (+m.shield - rig.guard) * (1 - Math.exp(-18 * dt));
  rig.skid = clamp(
    rig.skid * Math.exp(-dt * 12) +
      (air ? 0 : Math.max(0, rig.previousSpeed - speed) * 0.32),
    0,
    0.29,
  );
  rig.pitchRate += clamp(speed - rig.previousSpeed, -1, 1) * 1.05;
  rig.previousSpeed = speed;
  for (let t = dt; t > 0; t -= 0.01) {
    const h = Math.min(0.01, t);
    rig.pitchRate -= h * (rig.damp * 142 + rig.pitchRate * 13);
    rig.damp += rig.pitchRate * h;
  }
  rig.lean +=
    ((m.dash ? 0.182 : rig.walk * 0.058) - rig.lean) * Math.min(1, dt * 12);
  rig.settle(dt);
  rig.juke *= Math.exp(-dt * 7.5);
  rig.impactRoll *= Math.exp(-11 * dt);
  rig.impactPitch *= Math.exp(-11 * dt);
  rig.hit *= Math.exp(-16 * dt);
  rig.shieldHit *= Math.exp(-10 * dt);
  rig.tread += (dt * m.speed * rig.reverse) / 0.27;
}

export function stance(
  rig: Rig,
  dt: number,
  m: Mech,
  speed: number,
  time: number,
) {
  const stepRate = 1 - Math.exp(-dt * 12);
  rig.bearing += (rig.bodyYaw - rig.bearing) * stepRate;
  rig.thrust +=
    (+(!!m.dash || m.boost || m.vy > 11) - rig.thrust) *
    (1 - Math.exp(-dt * (m.dash ? 25 : 8)));
  rig.turbine +=
    (4.2 + rig.thrust * 37 + speed * 4 - rig.turbine) * (1 - Math.exp(-dt * 6));
  rig.stance += (+m.focused - rig.stance) * stepRate;
  rig.twist *= Math.exp(-dt * 12);
  const walk = rig.walk * (1 - 0.73 * rig.thrust),
    turn = rig.bearing * walk;
  rig.root.position.copyFromFloats(m.pos.x, m.pos.y, m.pos.z);
  rig.root.rotation.y = m.yaw + turn;
  rig.pad.position.y = floor(m.pos.x, m.pos.z, 0, m.pos.y) - m.pos.y + 0.018;
  rig.pad.visibility = clamp(1 + rig.pad.position.y * 0.115, 0.17, 1);
  if (rig.braced && !m.shield && m.energy <= 2) {
    rig.v.burst(m.eye, 16);
    rig.v.fx.get("wave", m.eye, 0.24, 1.29);
  }
  rig.braced = m.shield;
  rig.bubble.setEnabled(m.shield || m.immune > 0 || rig.shieldHit > 0.1);
  rig.bubble.scaling.setAll(1 + 0.07 * rig.shieldHit);
  rig.bubble.material!.alpha =
    0.29 +
    rig.shieldHit * 0.52 +
    (m.energy < 18 ? 0.2 * Math.sin(39 * time) : 0);

  return { turn, walk };
}

export function poseBody(
  rig: Rig,
  m: Mech,
  turn: number,
  walk: number,
  time: number,
) {
  const body = rig.node("body")!,
    head = rig.node("head")!;
  body.rotation.set(
    rig.lean -
      m.ramWindup * 1.25 +
      rig.damp -
      rig.hit * 0.025 +
      rig.impactPitch -
      0.046 * Math.max(...rig.recoil),
    -turn - rig.yawLag * 0.21 + 0.061 * Math.sin(m.stride) * walk + rig.twist,
    0.046 * Math.cos(m.stride) * walk -
      rig.yawLag * 0.113 -
      0.092 * turn -
      rig.twist * 0.38 +
      rig.impactRoll -
      rig.juke,
  );
  body.position.z =
    -(rig.lean + rig.damp) * 1.69 - 0.065 * Math.max(...rig.recoil);
  if (rig.v.garage) {
    body.rotation.y -= 0.063;
    body.rotation.z -= 0.029;
  }
  body.position.x = 0.098 * Math.cos(m.stride) * walk - turn * 0.075;
  const pack = rig.node("back");
  if (pack)
    pack.rotation.x =
      0.052 * walk * Math.sin(m.stride * 2) -
      rig.thrust * 0.17 +
      rig.flex[2] * 0.29;
  body.position.y =
    (m.kit.legs === "spring" ? 0.192 : 0) -
    rig.land -
    0.066 * rig.stance -
    rig.flex[3] * 0.18 -
    0.095 * rig.thrust +
    0.055 * walk * Math.abs(Math.sin(m.stride)) +
    0.009 * Math.sin(2 * time);
  head.rotation.x = rig.v.garage
    ? 0.203 + 0.029 * Math.sin(time * 1.06)
    : -m.pitch * 0.66 - rig.lean * 0.86 + rig.land * 0.26;
  head.rotation.y =
    (rig.v.garage ? 0.23 : 0) +
    rig.yawLag * 0.79 +
    turn * 0.13 +
    (!m.speed ? 0.09 * Math.sin(0.87 * time) : 0);
}

function pistonPose(rig: Rig, s: 1 | -1, shin: Mesh) {
  const ram = rig.node("ram" + s),
    casing = rig.node("casing" + s);
  if (ram && casing) {
    const angle = shin.rotation.x;
    const y = -0.55 - 0.382 * Math.cos(angle) + 0.149 * Math.sin(angle) + 0.085;
    const z = -0.382 * Math.sin(angle) - 0.149 * Math.cos(angle) + 0.154;
    const stroke = Math.hypot(y, z);
    casing.rotation.x = ram.rotation.x = Math.atan2(-z, -y);
    ram.scaling.y = stroke;
    casing.scaling.y = 0.374;
  }
}

export function footPlacement(
  rig: Rig,
  hip: Mesh | undefined,
  shin: Mesh | undefined,
  foot: Mesh | undefined,
  swing: number,
  air: boolean,
  s: 1 | -1,
  walk: number,
  m: Mech,
  turn: number,
) {
  if (hip && shin && foot) {
    const cycle = (((swing / (Math.PI * 2) + 0.75) % 1) + 1) % 1;
    const lift = air
      ? 0.14 + 0.08 * s
      : cycle > 0.5
        ? Math.sin((cycle - 0.5) * Math.PI * 2) * walk * 0.291
        : 0;
    const travel =
      cycle <= 0.5
        ? 0.525 - 2.1 * cycle
        : -0.525 * Math.cos((cycle - 0.5) * 2 * Math.PI);
    const reach = air
      ? 0.21 * s
      : (travel * walk + rig.skid * s) * rig.reverse +
        (rig.v.garage ? 0.164 * s : 0);
    const stepUp = groundClearance(m, turn, s, reach);
    const y =
        1.238 -
        lift -
        rig.land -
        stepUp -
        rig.flex[3] * 0.18 -
        0.066 * rig.stance -
        0.095 * rig.thrust,
      alpha = Math.acos(clamp(Math.hypot(y, reach) / 1.3552, 0, 1));
    hip.rotation.x = -Math.atan2(reach, y) - alpha;
    shin.rotation.x = alpha * 2;
    pistonPose(rig, s, shin);
    foot.rotation.x =
      -hip.rotation.x -
      shin.rotation.x +
      (air ? 0.23 : lift * 0.862 * rig.reverse);
    hip.position.y =
      1.548 -
      rig.land -
      rig.flex[3] * 0.18 -
      0.066 * rig.stance -
      0.095 * rig.thrust;
    foot.rotation.y = 0.143 * s + 0.13 * turn;
    foot.rotation.x += rig.thrust * (0.14 + s * 0.07);
    hip.rotation.z = s * (0.119 - 0.048 * walk);
    foot.rotation.z = -hip.rotation.z;
  }
}

export function drivePose(
  rig: Rig,
  s: 1 | -1,
  m: Mech,
  dt: number,
  time: number,
) {
  const drive = rig.node("drive" + s);
  if (drive) drive.rotation.x = rig.tread;
  const f = rig.node("fan" + s),
    flame = rig.node("jet" + s),
    vent = rig.node("vent" + s),
    lid = rig.node("lid" + s);
  const thrust = m.dash || m.boost || m.vy > 11;
  if (f) f.rotation.z += s * dt * rig.turbine;
  if (vent) {
    vent.scaling.x = vent.scaling.z = 1 + rig.thrust * 0.19;
    vent.rotation.x = 0.42 * rig.thrust;
  }
  if (lid) lid.position.y = 0.79 + clamp((m.cd.skill - 4.43) * 4, 0, 1) * 0.69;
  if (flame) {
    flame.setEnabled(!!thrust);
    flame.scaling.y = 3.7 + Math.sin(time * 61) * 0.6;
    flame.rotation.x = m.dash ? 1.13 : 0.1;
    flame.position.set(
      0.511 * s,
      -0.78 - 0.2 * flame.scaling.y * Math.cos(flame.rotation.x),
      -0.2 * flame.scaling.y * Math.sin(flame.rotation.x),
    );
  }
}

export function spinUp(
  rig: Rig,
  dt: number,
  j: number,
  g:
    | "gat"
    | "rail"
    | "shot"
    | "shield"
    | "blade"
    | "jet"
    | "pod"
    | "spring"
    | "tank"
    | "empty"
    | "pulse",
  m: Mech,
  hand: "left" | "right",
) {
  const recoilDt = Math.max(0, dt - rig.hold[j]);
  rig.hold[j] = Math.max(0, rig.hold[j] - dt);
  rig.recoil[j] *= Math.exp(-recoilDt * (g === "rail" ? 8 : 17));
  rig.spin[j] +=
    ((g === "gat"
      ? m.spool[hand]
      : m.cd[hand] > 0.008 && m.cd[hand] < 0.15
        ? 1
        : 0) -
      rig.spin[j]) *
    Math.min(1, dt * 8);

  return recoilDt;
}

export function recoilPose(rig: Rig, limb: Limb, recoilDt: number) {
  const { hand, g, arm, phase, j, m } = limb;
  const spring = g === "rail" ? 24 : g === "shot" ? 31 : 49;
  for (let d = recoilDt; d > 0; d -= 0.006) {
    const t = Math.min(0.006, d);
    rig.speedV[j] -=
      t * (rig.travel[j] * spring * spring + rig.speedV[j] * spring * 1.19);
    rig.travel[j] += t * rig.speedV[j];
  }
  const r = rig.recoil[j] * 0.72 + rig.travel[j] * 0.49,
    slash =
      g === "blade"
        ? rig.slashStop > 0.024
          ? 0.92
          : Math.sin(Math.PI * clamp((0.66 - m.cd[hand]) / 0.31, 0, 1))
        : 0;
  arm.rotation.x =
    -m.pitch * 0.25 +
    phase * 0.082 * (1 - rig.stance * 0.89) -
    rig.travel[j] * 0.159 -
    rig.flex[j] * 0.25 -
    rig.lean;

  return { r, slash };
}

export function tuckArm(rig: Rig, limb: Limb) {
  const { s, hand, g, arm, phase, j, m } = limb;
  const tuck =
    !rig.id && !rig.v.garage
      ? rig.v.zoom * clamp(0.6 + rig.v.sideBlend * s, 0, 1)
      : 0;
  arm.position.y =
    2.581 +
    (0.023 * phase - 0.049 * rig.travel[j]) +
    0.086 * rig.stance -
    0.53 * tuck;
  arm.rotation.y =
    -s *
      (0.139 - 0.071 * rig.stance + (g === "blade" ? m.charge[hand] * 4 : 0)) +
    rig.yawLag * 0.22;
  // Roll the elbow outward so the angled forearm clears the shoulder silhouette.

  return tuck;
}

export function braceArm(rig: Rig, limb: Limb, r: number, time: number) {
  const { s, hand, g, arm, gun, j, m } = limb;
  const brace =
    !rig.id && !rig.v.garage && ["gat", "rail", "shot"].includes(g)
      ? Math.min(1, rig.v.zoom + rig.spin[j] + m.charge[hand] * 4 + r * 0.54)
      : 0;
  gun.position.x = s * (brace * 0.295 + 0.049);
  gun.position.y = -0.699 + 0.144 * brace;
  // Elevate the barrel when a low chassis carries the long rail assembly.
  const carryPitch =
    g === "rail"
      ? m.kit.legs === "tank"
        ? 0.36
        : 0.414
      : g === "blade"
        ? 0.385
        : 0.669;
  arm.rotation.z =
    s *
    (-0.059 +
      brace * 0.091 +
      rig.flex[j] * 0.17 +
      (rig.v.garage ? 0.033 * Math.sin(time * 1.5) : 0));
  const shield = rig.node("guard" + s);
  if (shield) {
    shield.rotation.y = s * (1 - rig.guard) * 1.46;
    shield.position.set(
      s * 0.327 * (1 - rig.guard),
      0,
      0.328 + 0.968 * rig.guard,
    );
    shield.scaling.setAll(0.585 + 0.415 * rig.guard);
  }

  return carryPitch;
}

export function weaponPose(
  rig: Rig,
  limb: Limb,
  carryPitch: 0.36 | 0.414 | 0.385 | 0.669,
  r: number,
  slash: number,
  dt: number,
  hip: Mesh | undefined,
  time: number,
  tuck: number,
) {
  const { s, hand, g, arm, gun, phase, m } = limb;
  gun.rotation.x =
    (g === "shield" ? (1 - rig.guard) * 1.021 : rig.v.garage ? carryPitch : 0) +
    0.126 * phase * (1 - 0.94 * rig.stance) +
    rig.damp * 0.67 -
    m.pitch * 0.75 -
    r * 0.25 +
    slash * 0.56;
  gun.rotation.y =
    (rig.v.garage
      ? s * (g === "shield" ? 0.21 : 0.456)
      : s * (0.139 - 0.071 * rig.stance)) +
    slash * -s * 1.41;
  gun.position.z = 0.09 - r * 0.33 + (m.cd.ram > 1.36 ? 0.48 : 0);
  weaponAccessories(rig, limb, dt, r, hip, time);
  arm.position.x =
    s *
    (1.236 -
      0.14 * tuck +
      (rig.pending === hand ? rig.lock * rig.lock * 3 : 0));
}
