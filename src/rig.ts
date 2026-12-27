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
import { floor, clamp, p, offset } from "./arena";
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
    const add = (
      name: string,
      kind: Component,
      parent: TransformNode,
      x: number,
      y: number,
      z: number,
      s = 1,
    ) => {
      const node = this.v.piece(kind, m.id, s, lod);
      node.parent = parent;
      node.position.set(x, y, z);
      this.parts.push(node);
      this.nodes.set(name, node);
      if (lod < 2 && kind !== "lock" && kind !== "vent" && kind !== "fan")
        this.v.shadow.addShadowCaster(node);
      return node;
    };
    if (lod === 2) {
      for (const [i, gear] of [
        m.kit.right,
        m.kit.left,
        m.kit.back,
        m.kit.legs,
        m.kit.legs,
      ].entries()) {
        if (gear === "empty") continue;
        const a = i === 1 || i === 4 ? -1 : 1;
        const piece = this.v.copy(gear, this.id, a, true);
        piece.parent = this.root;
        piece.position.set(
          i < 2 ? 1.14 * a : i === 2 ? 0 : 0.51 * a,
          i < 2 ? 2.5 : i === 2 ? 2.54 : 1.18,
          i === 2 ? -0.72 : 0,
        );
        this.parts.push(piece);
        this.nodes.set(["right", "left", "back", "shin1", "shin-1"][i], piece);
      }
      const piece = this.v.copy("body", this.id, 1, true);
      piece.parent = this.root;
      this.parts.push(piece);
      this.nodes.set("body", piece);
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
      const hand = a > 0 ? "right" : "left",
        g = m.kit[hand];
      if (g !== "empty") {
        const arm = add(hand, "cowl", body, a * 1.249, 2.581, -0.026, a);
        arm.rotation.y = -a * 0.139;
        arm.scaling.y = 1.053;
        if (shoulder)
          add(
            "pauldron" + a,
            shoulder === 1 ? "bulwark" : "aero",
            arm,
            0,
            0,
            0,
            a,
          );
        const gun = add("gun" + a, g, arm, 0, -0.699, 0.052, a);
        if (g === "shield")
          add("guard" + a, "guard", gun, 0.319 * a, 0, 0.297, a);
        if (g === "gat") add("spin" + a, "rotor", gun, 0, 0, 0.813);
        if (g === "shot") add("mag" + a, "mag", gun, 0.29 * a, -0.14, 0.52, a);
        if (lod === 0) {
          add("lock" + a, "lock", arm, 0.303 * a, -0.654, -0.218);
          for (const side of a === 1 ? [-1] : [-1, 1]) {
            const tag = CreatePlane(
              "07",
              { width: 0.456, height: 0.291 },
              this.v.scene,
            );
            tag.parent = arm;
            tag.position.set(0.13 * a, 0.291, side * 0.636);
            tag.rotation.y = side > 0 ? Math.PI : 0;
            tag.rotation.z = a * 0.086;
            tag.material = this.id
              ? this.v.tag
              : this.v.numberPlate(design.number);
            this.parts.push(tag);
          }
          const warning = CreatePlane(
            "warning",
            { width: 0.29, height: 0.069 },
            this.v.scene,
          );
          warning.parent = gun;
          warning.position.set(0, -0.206, -0.177);
          warning.material = this.v.warning;
          this.parts.push(warning);
        }
      } else {
        const joint = add(
          "socket" + a,
          "lock",
          body,
          0.931 * a,
          2.56,
          -0.06,
          a,
        );
        joint.rotation.z = (a * Math.PI) / 2;
        joint.scaling.setAll(1.65);
        if (a > 0 && ["empty", "shield"].includes(m.kit.left))
          add("gun1", "pulse", body, 0.64, 2.21, 0.34);
      }
      if (m.kit.legs === "spring") {
        const hip = add("hip" + a, "hip", this.root, 0.537 * a, 1.58, 0, a);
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
        const leg = add(
          "leg" + a,
          m.kit.legs,
          this.root,
          0.508 * a,
          1.18,
          0,
          a,
        );
        if (m.kit.legs === "tank")
          add("drive" + a, "drive", leg, 0.39 * a, -0.81, 0, a);
      }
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
          this.v.scene,
        );
        flame.parent = pack;
        flame.position.set(a * 0.511, -1.209, 0);
        flame.material = this.v.glow(0x69ecff);
        this.parts.push(flame);
        this.nodes.set("jet" + a, flame);
      }
      if (pack && m.kit.back === "pod")
        add("lid" + a, "lid", pack, a * 0.51, 0.79, 0.963);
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
    const dx = m.pos.x - this.old.x,
      dz = m.pos.z - this.old.z;
    if (Math.hypot(dx, dz) > 0.0001) {
      let angle = Math.atan2(dx, dz) - m.yaw;
      angle = Math.atan2(Math.sin(angle), Math.cos(angle));
      this.reverse = Math.cos(angle) < 0 ? -1 : 1;
      this.bodyYaw = clamp(
        Math.abs(angle) > Math.PI * 0.5
          ? angle - Math.sign(angle) * Math.PI
          : angle,
        -0.91,
        0.91,
      );
    }
    this.old = { ...m.pos };
    if (this.lastVy === 0 && m.vy > 5) this.land = 0.16;
    if (this.lastVy < -4 && m.vy === 0) {
      this.land = Math.min(0.19, -this.lastVy * 0.012);
      this.v.fx.land(m.pos);
    }
    this.lastVy = m.vy;
    this.land *= Math.exp(-10 * dt);
    this.walk += (speed - this.walk) * Math.min(1, dt * 16);
    this.lock = Math.max(0, this.lock - dt);
    const deltaYaw = m.yaw - this.previousYaw;
    this.yawLag =
      clamp(
        this.yawLag + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)),
        -0.31,
        0.31,
      ) * Math.exp(-8 * dt);
    this.previousYaw = m.yaw;
    this.guard += (+m.shield - this.guard) * (1 - Math.exp(-18 * dt));
    this.skid = clamp(
      this.skid * Math.exp(-dt * 12) +
        (air ? 0 : Math.max(0, this.previousSpeed - speed) * 0.32),
      0,
      0.29,
    );
    this.pitchRate += clamp(speed - this.previousSpeed, -1, 1) * 1.05;
    this.previousSpeed = speed;
    for (let t = dt; t > 0; t -= 0.01) {
      const h = Math.min(0.01, t);
      this.pitchRate -= h * (this.damp * 142 + this.pitchRate * 13);
      this.damp += this.pitchRate * h;
    }
    this.lean +=
      ((m.dash ? 0.182 : this.walk * 0.058) - this.lean) * Math.min(1, dt * 12);
    this.settle(dt);
    this.juke *= Math.exp(-dt * 7.5);
    this.impactRoll *= Math.exp(-11 * dt);
    this.impactPitch *= Math.exp(-11 * dt);
    this.hit *= Math.exp(-16 * dt);
    this.shieldHit *= Math.exp(-10 * dt);
    this.tread += (dt * m.speed * this.reverse) / 0.27;
    const stepRate = 1 - Math.exp(-dt * 12);
    this.bearing += (this.bodyYaw - this.bearing) * stepRate;
    this.thrust +=
      (+(!!m.dash || m.boost || m.vy > 11) - this.thrust) *
      (1 - Math.exp(-dt * (m.dash ? 25 : 8)));
    this.turbine +=
      (4.2 + this.thrust * 37 + speed * 4 - this.turbine) *
      (1 - Math.exp(-dt * 6));
    this.stance += (+m.focused - this.stance) * stepRate;
    this.twist *= Math.exp(-dt * 12);
    const walk = this.walk * (1 - 0.73 * this.thrust),
      turn = this.bearing * walk;
    this.root.position.copyFromFloats(m.pos.x, m.pos.y, m.pos.z);
    this.root.rotation.y = m.yaw + turn;
    this.pad.position.y = floor(m.pos.x, m.pos.z, 0, m.pos.y) - m.pos.y + 0.018;
    this.pad.visibility = clamp(1 + this.pad.position.y * 0.115, 0.17, 1);
    if (this.braced && !m.shield && m.energy <= 2) {
      this.v.burst(m.eye, 16);
      this.v.fx.get("wave", m.eye, 0.24, 1.29);
    }
    this.braced = m.shield;
    this.bubble.setEnabled(m.shield || m.immune > 0 || this.shieldHit > 0.1);
    this.bubble.scaling.setAll(1 + 0.07 * this.shieldHit);
    this.bubble.material!.alpha =
      0.29 +
      this.shieldHit * 0.52 +
      (m.energy < 18 ? 0.2 * Math.sin(39 * time) : 0);
    if (lod === 2) return;
    const body = this.node("body")!,
      head = this.node("head")!;
    body.rotation.set(
      this.lean -
        m.ramWindup * 1.25 +
        this.damp -
        this.hit * 0.025 +
        this.impactPitch -
        0.046 * Math.max(...this.recoil),
      -turn -
        this.yawLag * 0.21 +
        0.061 * Math.sin(m.stride) * walk +
        this.twist,
      0.046 * Math.cos(m.stride) * walk -
        this.yawLag * 0.113 -
        0.092 * turn -
        this.twist * 0.38 +
        this.impactRoll -
        this.juke,
    );
    body.position.z =
      -(this.lean + this.damp) * 1.69 - 0.065 * Math.max(...this.recoil);
    if (this.v.garage) {
      body.rotation.y -= 0.063;
      body.rotation.z -= 0.029;
    }
    body.position.x = 0.098 * Math.cos(m.stride) * walk - turn * 0.075;
    const pack = this.node("back");
    if (pack)
      pack.rotation.x =
        0.052 * walk * Math.sin(m.stride * 2) -
        this.thrust * 0.17 +
        this.flex[2] * 0.29;
    body.position.y =
      (m.kit.legs === "spring" ? 0.192 : 0) -
      this.land -
      0.066 * this.stance -
      this.flex[3] * 0.18 -
      0.095 * this.thrust +
      0.055 * walk * Math.abs(Math.sin(m.stride)) +
      0.009 * Math.sin(2 * time);
    head.rotation.x = this.v.garage
      ? 0.203 + 0.029 * Math.sin(time * 1.06)
      : -m.pitch * 0.66 - this.lean * 0.86 + this.land * 0.26;
    head.rotation.y =
      (this.v.garage ? 0.23 : 0) +
      this.yawLag * 0.79 +
      turn * 0.13 +
      (!m.speed ? 0.09 * Math.sin(0.87 * time) : 0);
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
          : (travel * walk + this.skid * s) * this.reverse +
            (this.v.garage ? 0.164 * s : 0);
        const ahead = offset(m.pos, m.yaw + turn, s * 0.489, 0, reach);
        const stepUp = clamp(
          floor(ahead.x, ahead.z, 0, m.pos.y) - m.pos.y,
          0,
          0.18,
        );
        const y =
            1.238 -
            lift -
            this.land -
            stepUp -
            this.flex[3] * 0.18 -
            0.066 * this.stance -
            0.095 * this.thrust,
          alpha = Math.acos(clamp(Math.hypot(y, reach) / 1.3552, 0, 1));
        hip.rotation.x = -Math.atan2(reach, y) - alpha;
        shin.rotation.x = alpha * 2;
        const ram = this.node("ram" + s),
          casing = this.node("casing" + s);
        if (ram && casing) {
          const angle = shin.rotation.x;
          const y =
            -0.55 - 0.382 * Math.cos(angle) + 0.149 * Math.sin(angle) + 0.085;
          const z = -0.382 * Math.sin(angle) - 0.149 * Math.cos(angle) + 0.154;
          const stroke = Math.hypot(y, z);
          casing.rotation.x = ram.rotation.x = Math.atan2(-z, -y);
          ram.scaling.y = stroke;
          casing.scaling.y = 0.374;
        }
        foot.rotation.x =
          -hip.rotation.x -
          shin.rotation.x +
          (air ? 0.23 : lift * 0.862 * this.reverse);
        hip.position.y =
          1.548 -
          this.land -
          this.flex[3] * 0.18 -
          0.066 * this.stance -
          0.095 * this.thrust;
        foot.rotation.y = 0.143 * s + 0.13 * turn;
        foot.rotation.x += this.thrust * (0.14 + s * 0.07);
        hip.rotation.z = s * (0.119 - 0.048 * walk);
        foot.rotation.z = -hip.rotation.z;
      }
      const drive = this.node("drive" + s);
      if (drive) drive.rotation.x = this.tread;
      const f = this.node("fan" + s),
        flame = this.node("jet" + s),
        vent = this.node("vent" + s),
        lid = this.node("lid" + s);
      const thrust = m.dash || m.boost || m.vy > 11;
      if (f) f.rotation.z += s * dt * this.turbine;
      if (vent) {
        vent.scaling.x = vent.scaling.z = 1 + this.thrust * 0.19;
        vent.rotation.x = 0.42 * this.thrust;
      }
      if (lid)
        lid.position.y = 0.79 + clamp((m.cd.skill - 4.43) * 4, 0, 1) * 0.69;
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
      const recoilDt = Math.max(0, dt - this.hold[j]);
      this.hold[j] = Math.max(0, this.hold[j] - dt);
      this.recoil[j] *= Math.exp(-recoilDt * (g === "rail" ? 8 : 17));
      this.spin[j] +=
        ((g === "gat"
          ? m.spool[hand]
          : m.cd[hand] > 0.008 && m.cd[hand] < 0.15
            ? 1
            : 0) -
          this.spin[j]) *
        Math.min(1, dt * 8);
      if (!arm || !gun) continue;
      const spring = g === "rail" ? 24 : g === "shot" ? 31 : 49;
      for (let d = recoilDt; d > 0; d -= 0.006) {
        const t = Math.min(0.006, d);
        this.speedV[j] -=
          t *
          (this.travel[j] * spring * spring + this.speedV[j] * spring * 1.19);
        this.travel[j] += t * this.speedV[j];
      }
      const r = this.recoil[j] * 0.72 + this.travel[j] * 0.49,
        slash =
          g === "blade"
            ? this.slashStop > 0.024
              ? 0.92
              : Math.sin(Math.PI * clamp((0.66 - m.cd[hand]) / 0.31, 0, 1))
            : 0;
      arm.rotation.x =
        -m.pitch * 0.25 +
        phase * 0.082 * (1 - this.stance * 0.89) -
        this.travel[j] * 0.159 -
        this.flex[j] * 0.25 -
        this.lean;
      const tuck =
        !this.id && !this.v.garage
          ? this.v.zoom * clamp(0.6 + this.v.sideBlend * s, 0, 1)
          : 0;
      arm.position.y =
        2.581 +
        (0.023 * phase - 0.049 * this.travel[j]) +
        0.086 * this.stance -
        0.53 * tuck;
      arm.rotation.y =
        -s *
          (0.139 -
            0.071 * this.stance +
            (g === "blade" ? m.charge[hand] * 4 : 0)) +
        this.yawLag * 0.22;
      // Roll the elbow outward so the angled forearm clears the shoulder silhouette.
      const brace =
        !this.id && !this.v.garage && ["gat", "rail", "shot"].includes(g)
          ? Math.min(
              1,
              this.v.zoom + this.spin[j] + m.charge[hand] * 4 + r * 0.54,
            )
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
          this.flex[j] * 0.17 +
          (this.v.garage ? 0.033 * Math.sin(time * 1.5) : 0));
      const shield = this.node("guard" + s);
      if (shield) {
        shield.rotation.y = s * (1 - this.guard) * 1.46;
        shield.position.set(
          s * 0.327 * (1 - this.guard),
          0,
          0.328 + 0.968 * this.guard,
        );
        shield.scaling.setAll(0.585 + 0.415 * this.guard);
      }
      gun.rotation.x =
        (g === "shield"
          ? (1 - this.guard) * 1.021
          : this.v.garage
            ? carryPitch
            : 0) +
        0.126 * phase * (1 - 0.94 * this.stance) +
        this.damp * 0.67 -
        m.pitch * 0.75 -
        r * 0.25 +
        slash * 0.56;
      gun.rotation.y =
        (this.v.garage
          ? s * (g === "shield" ? 0.21 : 0.456)
          : s * (0.139 - 0.071 * this.stance)) +
        slash * -s * 1.41;
      gun.position.z = 0.09 - r * 0.33 + (m.cd.ram > 1.36 ? 0.48 : 0);
      const spin = this.node("spin" + s),
        mag = this.node("mag" + s),
        lock = this.node("lock" + s);
      if (spin) {
        spin.position.z = 0.813 - 0.169 * this.travel[j];
        spin.rotation.z += dt * (this.v.garage ? 0.41 : 38 * this.spin[j]);
      }
      if (mag) mag.position.z = 0.52 - 0.31 * r;
      if (lock) lock.rotation.x = this.pending === hand ? this.lock * 3 : 0;
      if (this.pending === "back" && this.node("back"))
        this.node("back")!.position.z = -0.726 - this.lock * this.lock * 3.9;
      if (this.pending === "legs" && hip)
        hip.position.x = s * (0.537 + this.lock * this.lock * 1.49);
      if (m.size > 1 && this.node("mantle"))
        this.node("mantle")!.position.y =
          0.055 * Math.sin(time * (m.hp < 1260 ? 6 : 2));
      arm.position.x =
        s *
        (1.236 -
          0.14 * tuck +
          (this.pending === hand ? this.lock * this.lock * 3 : 0));
    }
  }
}
