import { field, pads } from "./arena";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import {
  Vector3 as V,
  Quaternion,
  Matrix,
} from "@babylonjs/core/Maths/math.vector";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { color } from "./dock";
import {
  p,
  along,
  delta,
  length,
  offset,
  clamp,
  floor,
  clear,
  type Point,
} from "./arena";
import type { View } from "./render";
import type { Match, Effect } from "./match";
import { Kit } from "./model";
const vector = (p: Point) => new V(p.x, p.y, p.z);
type Particle = {
  mesh: Mesh;
  life: number;
  max: number;
  vel: Point;
  kind: string;
  size: number;
  attached?: Mesh;
};
const noise = () => Math.random() * 2 - 1;
export class Fx {
  pool: Particle[] = [];
  materials = new Map<string, StandardMaterial>();
  lights: PointLight[] = [];
  from = [0, 0];
  ttl = [0, 0];
  templates = new Map<string, Mesh>();
  nextExhaust = 0;
  nextSmoke = 0;
  nextDust = 0;
  constructor(public v: View) {
    for (let i = 0; i < 2; i++) {
      const l = new PointLight("flash", V.Zero(), v.scene);
      l.intensity = 0;
      l.range = 7;
      this.lights.push(l);
    }
  }
  sprite(kind: string) {
    if (this.materials.has(kind)) return this.materials.get(kind)!;
    const m = new StandardMaterial(kind, this.v.scene),
      t = new DynamicTexture(kind, 128, this.v.scene, false);
    const a = t.getContext() as CanvasRenderingContext2D;
    const cloud = (x: number, y: number, r: number, stops: string[]) => {
      const f = a.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach((col, i) => f.addColorStop(i / (stops.length - 1), col));
      a.fillStyle = f;
      a.fillRect(0, 0, 128, 128);
    };
    if (kind === "smoke" || kind === "steam" || kind === "dust") {
      for (let j = 0; j < 46; j++) {
        const d = Math.random() * 36,
          ang = Math.random() * 6.28;
        cloud(
          64 + Math.cos(ang) * d,
          64 + Math.sin(ang) * d,
          11 + Math.random() * 18,
          [
            kind === "smoke"
              ? "#56616f53"
              : kind === "dust"
                ? "#ccbda64d"
                : "#f1fbff58",
            "#c7cfd100",
          ],
        );
      }
    } else if (kind === "scorch") {
      cloud(64, 64, 58, ["#050910ff", "#070f19ff", "#9962359f", "#07090b00"]);
      a.strokeStyle = "#24190bbb";
      for (let i = 0; i < 20; i++) {
        a.beginPath();
        a.moveTo(64, 64);
        a.lineTo(64 + noise() * 54, 64 + noise() * 54);
        a.stroke();
      }
    } else if (kind === "ripple" || kind === "wave") {
      cloud(64, 64, 63, [
        "#ffffff00",
        "#ffffff00",
        "#ffffff00",
        "#ffffff00",
        "#8ee8ffcc",
        "#ffffff00",
      ]);
    } else {
      const blue = kind === "arc" || kind === "flare";
      cloud(64, 64, 63, [
        "#ffffffff",
        blue ? "#79ebfffe" : "#fff394fd",
        blue ? "#139eff9a" : "#ff780082",
        "#ef531000",
      ]);
      a.translate(64, 64);
      for (let j = 0; j < 11; j++) {
        a.rotate(2.29);
        a.beginPath();
        a.moveTo(-2, -3);
        a.lineTo(5, 0);
        a.lineTo(0, 30 + Math.random() * 29);
        a.fillStyle = blue ? "#c8ffffaa" : "#ffdd91b3";
        a.fill();
      }
    }
    t.hasAlpha = true;
    t.update();
    m.diffuseTexture = t;
    m.useAlphaFromDiffuseTexture = true;
    m.disableLighting = true;
    m.emissiveTexture = t;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    if (["arc", "flare", "wave", "fire"].includes(kind)) {
      m.alphaMode = 1;
      m.emissiveColor = color(0xffffff).scale(2.1);
    }
    this.materials.set(kind, m);
    return m;
  }
  get(kind: string, o: Point, life: number, size: number, vel = p()) {
    let a = this.pool.find((f) => f.kind === kind && f.life <= 0);
    if (!a) {
      if (
        this.pool.length > 340 ||
        this.pool.filter((x) => x.kind === kind).length >
          (
            {
              smoke: 38,
              scorch: 36,
              spark: 75,
              shell: 21,
              fire: 18,
              steam: 19,
              chip: 35,
            } as Record<string, number>
          )[kind]
      )
        return;
      const scene = this.v.scene;
      let mesh: Mesh;
      const template = this.templates.get(kind);
      if (template) mesh = template.clone(kind, null, true);
      else {
        if (kind === "shell") {
          const k = new Kit();
          k.cyl(0, 0, 0, 0.19, 1, 0xe8af4e, "y", 12);
          k.cyl(0, -0.46, 0, 0.221, 0.07, 0xffda7b, "y");
          k.cyl(0, 0.51, 0, 0.14, 0.024, 0x253748, "y");
          mesh = k.mesh(this.v.mat);
        } else if (
          kind === "spark" ||
          kind === "beam" ||
          kind === "slug" ||
          kind === "missile"
        ) {
          mesh = CreateCylinder(
            kind,
            { diameter: 1, height: 1, tessellation: 6 },
            scene,
          );
          mesh.material = this.v.glow(
            kind === "beam" ? 0x6aefff : kind === "slug" ? 0xffcf66 : 0xffab39,
          );
        } else if (kind === "chip") {
          mesh = CreateSphere("scrap", { diameter: 1, segments: 2 }, scene);
          mesh.material = this.v.glow(0x495764);
        } else {
          mesh = CreatePlane(kind, { size: 1 }, scene);
          mesh.material = this.sprite(kind);
          if (!["scorch", "ripple"].includes(kind))
            mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
        }
        mesh.isPickable = false;
        mesh.setEnabled(false);
        this.templates.set(kind, mesh);
        mesh = mesh.clone(kind, null, true);
      }
      a = { mesh, life, max: life, vel, kind, size };
      this.pool.push(a);
    }
    Object.assign(a, { life, max: life, vel, size, attached: undefined });
    const mesh = a.mesh;
    mesh.parent = null;
    mesh.setEnabled(true);
    mesh.position.copyFromFloats(o.x, o.y, o.z);
    mesh.rotationQuaternion = null;
    mesh.rotation.setAll(0);
    mesh.scaling.setAll(size);
    mesh.visibility = 1;
    if (mesh.billboardMode) mesh.rotation.z = noise() * 3.14;
    if (kind === "ripple") mesh.rotation.x = Math.PI / 2;
    return a;
  }
  line(a: Point, b: Point, r: number, kind = "slug", ttl = 0.055) {
    const d = delta(a, b),
      l = length(d);
    if (l < 0.04) return;
    const f = this.get(kind, along(a, d, 0.5), ttl, r);
    if (f) {
      f.mesh.scaling.y = l;
      f.mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
        V.Up(),
        vector(d).normalize(),
        new Quaternion(),
      );
    }
  }
  lamp(pos: Point, energy: number, t: number, blue = false) {
    const i = this.ttl[0] * this.from[0] < this.ttl[1] * this.from[1] ? 0 : 1;
    if (this.lights[i].intensity > energy) return;
    const l = this.lights[i];
    l.position.copyFromFloats(pos.x, pos.y, pos.z);
    l.diffuse = color(blue ? 0x65eaff : 0xff9e42);
    this.ttl[i] = t;
    this.from[i] = energy / t;
  }
  burst(o: Point, n: number) {
    const count = this.v.effectsLevel === 0 ? Math.min(n, 6) : n;
    for (let i = 0; i < count; i++) {
      const velocity = p(noise() * 9, Math.random() * 10, noise() * 9);
      const a = this.get(
        i % 5 ? "spark" : "chip",
        o,
        0.2 + Math.random() * 0.43,
        i % 5 ? 0.023 : 0.095 + Math.random() * 0.072,
        velocity,
      );
      if (a && i % 5) {
        a.mesh.scaling.y = 0.08 + Math.random() * 0.32;
        a.mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
          V.Up(),
          vector(velocity).normalize(),
          new Quaternion(),
        );
      }
    }
  }
  land(o: Point) {
    for (let i = 0; i < 7; i++) {
      const v = p(2.6 * Math.cos(i * 0.898), 0.38, 2.6 * Math.sin(i * 0.898));
      this.get("dust", along(o, v, 0.22), 0.49, 0.67, v);
    }
  }
  event(e: Effect) {
    let o = e.pos;
    const end = e.end,
      blue = e.gear === "rail" || e.gear === "blade",
      rig = this.v.rigs[e.id];
    if (e.type === "evade" && e.dir) {
      const d = e.dir;
      for (const sign of [-1, 1]) {
        const q = p(
          o.x + d.z * sign * 0.82,
          o.y - 1.37,
          o.z - d.x * sign * 0.82,
        );
        this.get("wave", q, 0.23, 0.83);
        this.get("smoke", q, 0.46, 0.6, p(-d.x * 3, 0.8, -d.z * 3));
        for (let k = 0; k < 4; k++) {
          const at = along(q, p(0, 1, 0), k * 0.36);
          this.line(
            at,
            along(at, d, -1.1 - Math.random() * 0.9),
            0.042,
            "beam",
            0.12,
          );
        }
      }
      return;
    }
    if (e.type === "trail" && end) {
      this.line(o, end, 0.18, "missile", 0.034);
      this.get("fire", end, 0.052, 0.57);
      this.get("smoke", o, 0.55, 0.38, p(0, 0.8, 0));
      return;
    }
    if (e.type === "boom" || e.type === "detonate" || e.type === "break") {
      const big = e.type !== "break";
      this.burst(o, big ? 34 : 14);
      if (!big) {
        for (let j = 0; j < 6; j++) {
          const q = along(o, p(noise(), noise(), noise()), 0.45);
          this.line(o, q, 0.029, "beam", 0.107);
        }
      }
      this.lamp(o, big ? 88 : 26, big ? 0.31 : 0.12);
      this.get("wave", o, 0.32, big ? 1.89 : 0.92);
      this.get("fire", o, 0.22, big ? 3.74 : 1.77);
      for (let j = 0; j < (big ? 9 : 3); j++) {
        this.get(
          "smoke",
          o,
          1.36,
          0.88,
          p(noise() * 2, Math.random() * 4, noise() * 2),
        );
        this.get(
          "fire",
          o,
          0.23 + Math.random() * 0.16,
          1.29,
          p(noise() * 4, Math.random() * 5, noise() * 4),
        );
      }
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
            this.pool.filter((a) => a.kind === "wreck" && a.life > 0).length >
              18
          )
            continue;
          const mesh = src.clone("wreck", null, true);
          mesh.parent = null;
          mesh.setEnabled(true);
          mesh.position.copyFrom(src.getAbsolutePosition());
          mesh.setPivotMatrix(
            Matrix.Translation(0, name === "body" ? -2.4 : 0, 0),
          );
          if (name === "body") mesh.position.y += 2.4;
          this.pool.push({
            mesh,
            kind: "wreck",
            life: 1.8,
            max: 1.8,
            size: 1,
            vel: p(noise() * 7, 6 + Math.random() * 7, noise() * 7),
          });
        }
    }
    if (e.type === "charge" || e.type === "swap" || e.type === "vent") {
      this.get(e.type === "vent" ? "steam" : "arc", o, 0.22, 0.62, p(0, 2, 0));
      return;
    }
    if (!end) return;
    const side = e.hand === "left" ? -1 : 1;
    if (
      (e.type === "fire" || e.type === "pellet") &&
      e.gear !== "blade" &&
      length(delta(o, end)) > 0.52
    ) {
      const tip = rig.socket(side, "tip", e.gear || "");
      if (tip && length(delta(o, tip)) < 0.89 && clear(o, tip))
        o = p(tip.x, tip.y, tip.z);
    }
    if (e.type === "fire") {
      const scale = e.gear === "shot" ? 1.73 : blue ? 1.47 : 1.16;
      const muzzle = { ...o };
      if (e.gear === "gat" && e.dir) {
        const phase = (Math.round(this.v.time * 12) * Math.PI) / 3;
        muzzle.x += Math.sin(phase) * 0.17 * e.dir.z;
        muzzle.z -= Math.sin(phase) * 0.17 * e.dir.x;
        muzzle.y += Math.cos(phase) * 0.17;
      }
      this.get(blue ? "arc" : "fire", muzzle, 0.074, scale);
      this.lamp(o, scale * 41, 0.093, blue);
      if (e.dir && e.gear !== "blade") {
        const d = e.dir;
        for (const a of [-1, 1]) {
          const tip = along(muzzle, d, 0.38 * scale);
          tip.x += a * d.z * 0.48 * scale;
          tip.z -= a * d.x * 0.48 * scale;
          if (clear(muzzle, tip))
            this.get(blue ? "arc" : "fire", tip, 0.057, scale * 0.61);
        }
      }
      if (!blue) {
        const dir = e.dir || p(0, 0, 1),
          sign = e.hand === "left" ? -1 : 1;
        this.get(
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
        this.get("smoke", o, 0.34, 0.261, p(noise(), 1.8, noise()));
      } else this.get("wave", o, 0.16, 0.837);
    }
    if (e.gear === "blade") {
      for (let j = -3; j < 4; j++)
        this.get(
          "arc",
          offset(
            o,
            rig.root.rotation.y,
            j * 0.37,
            j * 0.21,
            1.46 - 0.09 * j * j,
          ),
          0.113,
          0.71,
        );
    } else {
      this.line(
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
          this.line(prev, q, 0.02, "beam", 0.18);
          prev = q;
        }
      }
    }
    if (e.surface === "air") return;
    if (e.surface === "shield") {
      this.get("wave", end, 0.268, 0.76);
      this.get("arc", end, 0.12, 0.59);
      return;
    }
    if (e.surface === "sea") this.get("ripple", end, 0.646, 1.1);
    const solid = e.surface === "ground" || e.surface === "sea";
    if (solid)
      this.get(
        e.surface === "sea" ? "steam" : "dust",
        end,
        0.58,
        0.698,
        p(noise() * 0.7, 2 + Math.random(), noise() * 0.7),
      );
    if (e.surface !== "sea") {
      if (e.hit && e.gear === "rail") {
        this.get("arc", end, 0.104, 0.83);
        this.get("wave", end, 0.17, 0.42);
        this.burst(end, 13);
      } else this.burst(end, e.type === "pellet" ? 2 : solid ? 2 : 7);
      const n = e.normal || p(0, 1, 0);
      const a = this.get(
        "scorch",
        along(end, n, e.hit ? 0.04 : 0.014),
        e.hit ? 2.7 : 6,
        blue ? 0.47 : 0.224,
      );
      if (a) {
        a.mesh.lookAt(vector(along(end, n, 1)));
        if (e.hit && e.victim !== undefined) {
          const parent = this.v.rigs[e.victim].mount(e.part || "body");
          if (parent) {
            a.mesh.setParent(parent);
            a.attached = parent;
          }
        }
      }
    }
  }
  reset() {
    for (const f of this.pool) {
      f.life = 0;
      f.mesh.setEnabled(false);
      f.mesh.parent = null;
      if (f.kind === "wreck") f.mesh.dispose();
    }
    this.pool = this.pool.filter((f) => f.kind !== "wreck");
    this.ttl = [0, 0];
  }
  tick(g: Match, dt: number, preview: boolean) {
    const t = this.v.time;
    if (field === 2 && g.heat >= 8.25 && t > this.nextDust && !preview) {
      for (const pos of pads) {
        for (let j = 0; j < 5; j++)
          this.get(
            "fire",
            p(pos.x + noise() * 1.9, 0.3, pos.z + noise() * 1.9),
            0.42,
            1.84,
            p(0, 6 + noise() * 2, 0),
          );
        this.burst(pos, 6);
      }
    }
    if (!preview && t > this.nextExhaust) {
      this.nextExhaust = t + (this.v.effectsLevel ? 0.024 : 0.071);
      const m = g.player;
      if (!m.dead && (m.boost || m.dash || m.vy > 11) && m.kit.back === "jet") {
        for (const a of [-1, 1]) {
          const jet = this.v.rigs[0].node("jet" + a);
          if (!jet) continue;
          const socket = V.TransformCoordinates(
            new V(0, 0.19, 0),
            jet.computeWorldMatrix(true),
          );
          for (let j = 0; j < 3; j++) {
            const hot = offset(
              socket,
              m.yaw,
              noise() * 0.06,
              -0.17 * j,
              m.dash ? -0.52 * j : -0.05 * j,
            );
            const wind = offset(
              p(),
              m.yaw,
              noise() * 0.54,
              m.dash ? -1.94 : -7,
              m.dash ? -7 : -0.9,
            );
            this.get("flare", hot, 0.094, 0.87 - j * 0.196, wind);
          }
        }
      }
    }
    if (!preview && t > this.nextSmoke) {
      this.nextSmoke = t + 0.104;
      for (const m of g.bots) {
        if (m.dead) continue;
        for (const k of ["right", "left", "back", "legs"] as const) {
          const ratio =
            m.armor[k] / (k === "legs" ? 90 : k === "back" ? 55 : 65);
          if (ratio > 0.55 || m.size > 1) continue;
          const at = offset(
            m.pos,
            m.yaw,
            k === "right" ? 1.02 : k === "left" ? -1.02 : 0,
            k === "legs" ? 0.84 : 2.52,
            k === "back" ? -0.86 : 0,
          );
          if (ratio > 0 && ratio <= 0.25)
            this.get("smoke", at, 0.58, 0.29, p(-0.34, 1.41, 0.1));
          if (ratio > 0 && Math.random() < 0.2) this.burst(at, 2);
          if (!ratio && g.clock - m.lastHit < 1.1 && Math.random() < 0.5)
            this.get("arc", at, 0.11, 0.32);
        }
        if (m.hp < 72)
          this.get(
            "smoke",
            offset(m.eye, m.yaw, 0.49, 0, -0.65),
            1.26,
            0.55,
            p(-0.41, 1.8, 0.1),
          );
        if (m.boost || m.dash) {
          this.lamp(offset(m.pos, m.yaw, 0, 1.09, -1), 9, 0.12, true);
          for (const s of [-1, 1])
            this.get(
              "flare",
              offset(m.pos, m.yaw, 0.511 * s, 1.31, -0.92),
              0.155,
              0.675,
              p(0, -2, -0.39),
            );
        }
        for (const h of ["right", "left"] as const)
          if (m.charge[h] > 0) {
            const point = offset(
              m.pos,
              m.yaw,
              h === "right" ? 1.18 : -1.18,
              1.94,
              2.41,
            );
            this.get("arc", point, 0.121, 0.8 - m.charge[h]);
            this.lamp(point, 13, 0.16, true);
          }
      }
    }
    if (t > this.nextDust && this.v.effectsLevel) {
      this.nextDust = t + 0.27;
      if (!preview)
        for (let i = 0; i < 2; i++)
          this.get(
            "dust",
            along(g.player.eye, p(noise(), noise() * 0.19, noise()), 8),
            1.8,
            0.061,
            p(0.56, 0.27, 0),
          );
      if (!field)
        this.get("steam", p(11, 5.39, -27), 2.42, 1.28, p(-0.73, 1.4, 0));
      if (!field)
        this.get("steam", p(-11, 5.39, 27), 2.53, 1.2, p(-0.56, 1.2, 0));
    }
    for (let j = 0; j < 2; j++) {
      this.ttl[j] = Math.max(0, this.ttl[j] - dt);
      this.lights[j].intensity = this.ttl[j] * this.from[j];
    }
    for (const f of this.pool) {
      if (f.life <= 0) continue;
      const { mesh, kind, vel, size } = f;
      f.life -= dt;
      if (f.life <= 0 || f.attached?.isDisposed()) {
        mesh.setEnabled(false);
        mesh.parent = null;
        f.life = 0;
        if (kind === "wreck") mesh.dispose();
        continue;
      }
      const age = 1 - f.life / f.max;
      mesh.visibility = clamp(
        (1 - age) * (kind === "scorch" ? 4 : 1.5),
        0.005,
        1,
      );
      if (kind === "scorch") continue;
      mesh.position.addInPlaceFromFloats(vel.x * dt, vel.y * dt, vel.z * dt);
      if (["shell", "spark", "chip", "wreck"].includes(kind)) {
        vel.y -= 22 * dt;
        const ground =
          floor(mesh.position.x, mesh.position.z, 0, mesh.position.y) + 0.05;
        if (mesh.position.y < ground && vel.y < 0) {
          vel.y *= -0.31;
          mesh.position.y = ground;
          vel.x *= 0.76;
          vel.z *= 0.76;
        }
        mesh.rotation.x += dt * 8;
        mesh.rotation.z += dt * 13;
      } else if (mesh.billboardMode || kind === "ripple") {
        mesh.scaling.setAll(
          size *
            (1 + age * (kind === "wave" || kind === "ripple" ? 3.4 : 1.22)),
        );
      }
    }
    this.pool = this.pool.filter((f) => f.kind !== "wreck" || f.life > 0);
  }
}
