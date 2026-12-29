import {
  locomotion,
  suspension,
  stance,
  poseBody,
  footPlacement,
  drivePose,
  spinUp,
  recoilPose,
  tuckArm,
  braceArm,
  weaponPose,
} from "./rig-motion";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { color } from "./dock";
import type { View } from "./render";
import type { Mech, Slot } from "./match";
import type { Component } from "./armor";
import { floor, clamp, p } from "./arena";
import type { Design } from "./workshop";
export class Rig {
  root: TransformNode;
  pad: Mesh;
  bubble: Mesh;
  key = "";
  nodes = new Map<string, Mesh>();
  parts: Mesh[] = [];
  spin = [0, 0];
  braced = false;
  slashStop = 0;
  impactRoll = 0;
  impactPitch = 0;
  hold = [0, 0];
  // Critically limited springs keep repeated pellets from rotating joints through the hull.
  flex = [0, 0, 0, 0];
  flexV = [0, 0, 0, 0];
  absorb(part: Slot | "body" | undefined, damage: number) {
    if (!part || part === "body") return;
    const i =
      part === "right" ? 0 : part === "left" ? 1 : part === "back" ? 2 : 3;
    this.flexV[i] = Math.min(33, this.flexV[i] + Math.min(28, damage * 0.69));
  }
  settle(dt: number) {
    for (let i = 0; i < 4; i++) {
      if (!this.flex[i] && !this.flexV[i]) continue;
      for (let left = dt; left > 0; left -= 0.006) {
        const h = Math.min(0.006, left);
        this.flexV[i] -= h * (this.flex[i] * 570 + this.flexV[i] * 26);
        this.flex[i] = clamp(this.flex[i] + this.flexV[i] * h, -0.12, 0.87);
      }
      if (Math.abs(this.flex[i]) + Math.abs(this.flexV[i]) < 0.0002)
        this.flexV[i] = this.flex[i] = 0;
    }
  }
  impact(direction: { x: number; z: number }, amount: number) {
    const yaw = this.root.rotation.y;
    const strength = clamp(amount / 70, 0.06, 1);
    this.impactRoll = clamp(
      this.impactRoll +
        (direction.x * Math.cos(yaw) - direction.z * Math.sin(yaw)) *
          strength *
          0.145,
      -0.2,
      0.2,
    );
    this.impactPitch = clamp(
      this.impactPitch -
        (direction.z * Math.cos(yaw) + direction.x * Math.sin(yaw)) *
          strength *
          0.12,
      -0.17,
      0.17,
    );
  }
  guard = 0;
  tread = 0;
  reverse = 1;
  damp = 0;
  pitchRate = 0;
  previousSpeed = 0;
  previousYaw = 0;
  yawLag = 0;
  recoil = [0, 0];
  travel = [0, 0];
  speedV = [0, 0];
  bearing = 0;
  thrust = 0;
  turbine = 0;
  stance = 0;
  twist = 0;
  juke = 0;
  // One impulse drives the breech, another delayed curve loads the shoulder.
  strike(hand: number, stroke: number) {
    this.recoil[hand] = stroke;
    this.speedV[hand] = Math.min(36, this.speedV[hand] + stroke * 39);
    this.twist += stroke * (hand ? 1 : -1) * 0.071;
  }
  hit = 0;
  land = 0;
  lastVy = 0;
  walk = 0;
  skid = 0;
  lean = 0;
  bodyYaw = 0;
  old = p();
  pending = "";
  lock = 0;
  shieldHit = 0;
  constructor(
    public v: View,
    public id: number,
  ) {
    this.root = new TransformNode("chassis", v.scene);
    this.pad = CreateGround("shadow", { width: 3.8, height: 2.6 }, v.scene);
    this.pad.material = v.contact;
    this.pad.parent = this.root;
    this.bubble = CreateSphere(
      "field",
      { diameter: 4.3, segments: 20 },
      v.scene,
    );
    this.bubble.parent = this.root;
    this.bubble.position.y = 1.96;
    const m = new StandardMaterial("shield", v.scene);
    const t = new DynamicTexture("honeycomb", 512, v.scene, false),
      ctx = t.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle = "#ffffff38";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#ffffffd9";
    ctx.lineWidth = 1;
    for (let j = -1; j < 16; j++)
      for (let i = -1; i < 16; i++) {
        ctx.beginPath();
        for (let k = 0; k <= 6; k++)
          ctx.lineTo(
            i * 36 + Math.cos((k * Math.PI) / 3) * 24,
            j * 41.57 + (i % 2) * 20.785 + Math.sin((k * Math.PI) / 3) * 24,
          );
        ctx.stroke();
      }
    t.hasAlpha = true;
    t.uScale = 5;
    t.vScale = 2.5;
    t.update();
    m.diffuseTexture = t;
    m.useAlphaFromDiffuseTexture = true;
    m.emissiveColor = color(id > 2 ? 0xff5034 : 0x38ceff);
    m.disableLighting = true;
    m.alpha = 0.4;
    this.bubble.material = m;
  }
  assemble(m: Mech, lod: number) {
    const design = this.v.coats.current,
      helmet = this.id ? m.helmet : design.helmet,
      shoulder = this.id ? m.shoulder : design.shoulder;
    const key = [
      m.size,
      helmet,
      shoulder,
      this.id ? 0 : design.number,
      ...Object.values(m.kit),
      lod,
    ].join("/");
    if (this.key === key) return;
    this.key = key;
    for (const mesh of this.parts) {
      this.v.shadow.removeShadowCaster(mesh);
      mesh.dispose(true);
    }
    this.nodes.clear();
    this.parts = [];
    const add = pieceBuilder(this, m, lod);
    if (lod === 2) {
      proxyBody(this, m);
      return;
    }
    const body = add("body", "spine", this.root, 0, 0, 0);
    if (m.size > 1) add("mantle", "mantle", body, 0, 0, 0);
    add(
      "head",
      helmet === 1 ? "monocular" : helmet === 2 ? "ranger" : "face",
      body,
      0,
      3.286,
      0.147,
    ).scaling.setAll(1.063);
    const pack =
      m.kit.back === "empty"
        ? null
        : add("back", m.kit.back, body, 0, 2.47, -0.726);
    for (const a of [1, -1]) {
      fitArm(this, a, m, add, body, shoulder, lod, design);
      fitLeg(this, m, add, a, lod);
      fitThrusters(this, pack, m, lod, add, a);
    }
  }
  node(k: string) {
    return this.nodes.get(k);
  }
  socket(side: number, point: "case" | "tip", gear: string) {
    const gun = this.node("gun" + side);
    if (!gun) return;
    const z =
      gear === "rail"
        ? 2.89
        : gear === "gat"
          ? 2.24 - 0.169 * this.travel[side === 1 ? 0 : 1]
          : gear === "shot"
            ? 1.61
            : 0.88;
    const port =
      point === "case"
        ? new Vector3(side * 0.43, 0.14, 0.32)
        : new Vector3(0, 0, z);
    return Vector3.TransformCoordinates(port, gun.getWorldMatrix());
  }
  mount(slot: Slot | "body") {
    return (
      (slot === "legs"
        ? this.node("shin1") || this.node("leg1")
        : this.node(slot)) || this.node("body")
    );
  }
  update(m: Mech, lod: number, dt: number) {
    this.root.setEnabled(!m.dead);
    if (m.dead) return;
    this.root.scaling.setAll(m.size);
    this.assemble(m, lod);
    this.slashStop = Math.max(0, this.slashStop - dt);
    const speed = clamp(m.speed / 7, 0, 1),
      time = this.v.time,
      air = m.pos.y > floor(m.pos.x, m.pos.z, 0, m.pos.y) + 0.035;
    locomotion(this, m, dt, speed);
    suspension(this, m, dt, air, speed);
    const { turn, walk } = stance(this, dt, m, speed, time);
    if (lod === 2) return;
    poseBody(this, m, turn, walk, time);
    for (let j = 0; j < 2; j++) {
      const s = j ? -1 : 1,
        hand = j ? "left" : "right",
        g = m.kit[hand],
        arm = this.node(hand),
        gun = this.node("gun" + s);
      const swing = m.stride + (j ? Math.PI : 0),
        phase = Math.sin(swing) * walk;
      const hip = this.node("hip" + s),
        shin = this.node("shin" + s),
        foot = this.node("foot" + s);
      footPlacement(this, hip, shin, foot, swing, air, s, walk, m, turn);
      drivePose(this, s, m, dt, time);
      const recoilDt = spinUp(this, dt, j, g, m, hand);
      if (!arm || !gun) continue;
      const limb = { s, hand, g, arm, gun, phase, j, m } as const;
      const { r, slash } = recoilPose(this, limb, recoilDt);
      const tuck = tuckArm(this, limb);
      const carryPitch = braceArm(this, limb, r, time);
      weaponPose(this, limb, carryPitch, r, slash, dt, hip, time, tuck);
    }
  }
}

function pieceBuilder(rig: Rig, m: Mech, lod: number) {
  const add = (
    name: string,
    kind: Component,
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    s = 1,
  ) => {
    const node = rig.v.piece(kind, m.id, s, lod);
    node.parent = parent;
    node.position.set(x, y, z);
    rig.parts.push(node);
    rig.nodes.set(name, node);
    if (lod < 2 && kind !== "lock" && kind !== "vent" && kind !== "fan")
      rig.v.shadow.addShadowCaster(node);
    return node;
  };

  return add;
}

function proxyBody(rig: Rig, m: Mech) {
  for (const [i, gear] of [
    m.kit.right,
    m.kit.left,
    m.kit.back,
    m.kit.legs,
    m.kit.legs,
  ].entries()) {
    if (gear === "empty") continue;
    const a = i === 1 || i === 4 ? -1 : 1;
    const piece = rig.v.copy(gear, rig.id, a, true);
    piece.parent = rig.root;
    piece.position.set(
      i < 2 ? 1.14 * a : i === 2 ? 0 : 0.51 * a,
      i < 2 ? 2.5 : i === 2 ? 2.54 : 1.18,
      i === 2 ? -0.72 : 0,
    );
    rig.parts.push(piece);
    rig.nodes.set(["right", "left", "back", "shin1", "shin-1"][i], piece);
  }
  const piece = rig.v.copy("body", rig.id, 1, true);
  piece.parent = rig.root;
  rig.parts.push(piece);
  rig.nodes.set("body", piece);
}

function armDetails(
  rig: Rig,
  lod: number,
  add: ReturnType<typeof pieceBuilder>,
  a: number,
  arm: Mesh,
  design: Design,
  gun: Mesh,
) {
  if (lod === 0) {
    add("lock" + a, "lock", arm, 0.303 * a, -0.654, -0.218);
    for (const side of a === 1 ? [-1] : [-1, 1]) {
      const tag = CreatePlane(
        "07",
        { width: 0.456, height: 0.291 },
        rig.v.scene,
      );
      tag.parent = arm;
      tag.position.set(0.13 * a, 0.291, side * 0.636);
      tag.rotation.y = side > 0 ? Math.PI : 0;
      tag.rotation.z = a * 0.086;
      tag.material = rig.id ? rig.v.tag : rig.v.numberPlate(design.number);
      rig.parts.push(tag);
    }
    const warning = CreatePlane(
      "warning",
      { width: 0.29, height: 0.069 },
      rig.v.scene,
    );
    warning.parent = gun;
    warning.position.set(0, -0.206, -0.177);
    warning.material = rig.v.warning;
    rig.parts.push(warning);
  }
}

function fitArm(
  rig: Rig,
  a: number,
  m: Mech,
  add: ReturnType<typeof pieceBuilder>,
  body: Mesh,
  shoulder: number,
  lod: number,
  design: Design,
) {
  const hand = a > 0 ? "right" : "left",
    g = m.kit[hand];
  if (g !== "empty") {
    const arm = add(hand, "cowl", body, a * 1.249, 2.581, -0.026, a);
    arm.rotation.y = -a * 0.139;
    arm.scaling.y = 1.053;
    if (shoulder)
      add("pauldron" + a, shoulder === 1 ? "bulwark" : "aero", arm, 0, 0, 0, a);
    const gun = add("gun" + a, g, arm, 0, -0.699, 0.052, a);
    if (g === "shield") add("guard" + a, "guard", gun, 0.319 * a, 0, 0.297, a);
    if (g === "gat") add("spin" + a, "rotor", gun, 0, 0, 0.813);
    if (g === "shot") add("mag" + a, "mag", gun, 0.29 * a, -0.14, 0.52, a);
    armDetails(rig, lod, add, a, arm, design, gun);
  } else {
    const joint = add("socket" + a, "lock", body, 0.931 * a, 2.56, -0.06, a);
    joint.rotation.z = (a * Math.PI) / 2;
    joint.scaling.setAll(1.65);
    if (a > 0 && ["empty", "shield"].includes(m.kit.left))
      add("gun1", "pulse", body, 0.64, 2.21, 0.34);
  }
}

function fitLeg(
  rig: Rig,
  m: Mech,
  add: ReturnType<typeof pieceBuilder>,
  a: number,
  lod: number,
) {
  if (m.kit.legs === "spring") {
    const hip = add("hip" + a, "hip", rig.root, 0.537 * a, 1.58, 0, a);
    const shin = add("shin" + a, "shin", hip, 0, -0.55, 0, a);
    const foot = add("foot" + a, "foot", shin, 0, -0.55, 0, a);
    if (lod === 0) {
      add("ram" + a, "rod", hip, a * 0.279, -0.085, -0.154, a);
      add("casing" + a, "sleeve", hip, a * 0.279, -0.085, -0.154, a);
    }
    hip.scaling.setAll(1.232);
    foot.scaling.setAll(0.873);
    foot.rotation.y = 0.143 * a;
  } else {
    const leg = add("leg" + a, m.kit.legs, rig.root, 0.508 * a, 1.18, 0, a);
    if (m.kit.legs === "tank")
      add("drive" + a, "drive", leg, 0.39 * a, -0.81, 0, a);
  }
}

function fitThrusters(
  rig: Rig,
  pack: Mesh | null,
  m: Mech,
  lod: number,
  add: ReturnType<typeof pieceBuilder>,
  a: number,
) {
  if (pack && m.kit.back === "jet") {
    if (lod < 2) {
      add("fan" + a, "fan", pack, a * 0.511, 0.07, -0.512);
      add("vent" + a, "vent", pack, a * 0.511, -0.771, 0);
    }
    const flame = CreateCylinder(
      "flame",
      {
        diameterTop: 0.369,
        diameterBottom: 0.02,
        height: 0.42,
        tessellation: 16,
      },
      rig.v.scene,
    );
    flame.parent = pack;
    flame.position.set(a * 0.511, -1.209, 0);
    flame.material = rig.v.glow(0x69ecff);
    rig.parts.push(flame);
    rig.nodes.set("jet" + a, flame);
  }
  if (pack && m.kit.back === "pod")
    add("lid" + a, "lid", pack, a * 0.51, 0.79, 0.963);
}
