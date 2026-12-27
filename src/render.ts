import { tuning } from "./drive";
import { Exhaust } from "./exhaust";
import { serviceBay } from "./bay";
import { Livery } from "./livery";
import { field, pads, sectors } from "./arena";
import { frontier } from "./frontier";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Rendering/outlineRenderer";
import "@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender";
import "@babylonjs/core/Engines/WebGPU/Extensions/engine.rawTexture";
import { Fx } from "./fx";
import { armor, type Component } from "./armor";
import { Rig } from "./rig";
import { images, enamel, Optics, lettering } from "./finish";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Engine } from "@babylonjs/core/Engines/engine";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import {
  Vector3 as V,
  Matrix,
  Quaternion,
} from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { Mesh } from "@babylonjs/core/Meshes/mesh";

import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";

import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { build, paints } from "./model";
import { dock, color } from "./dock";
import { Match, Mech, type Gear, type Effect } from "./match";
import {
  floor,
  p,
  along,
  offset,
  wall,
  unit,
  delta,
  length,
  clamp,
  distance,
  type Point,
} from "./arena";
const vec = (a: Point) => new V(a.x, a.y, a.z);
export async function create(canvas: HTMLCanvasElement, gpu: boolean) {
  let engine: AbstractEngine | undefined;
  if (gpu)
    try {
      const { WebGPUEngine } =
        await import("@babylonjs/core/Engines/webgpuEngine");
      if (await WebGPUEngine.IsSupportedAsync) {
        const e = new WebGPUEngine(canvas, { antialias: true });
        await e.initAsync();
        engine = e;
      }
    } catch (e) {
      console.warn("WebGPU unavailable", e);
    }
  return new View(
    await images(),
    engine ||
      new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false }),
  );
}
export class View {
  fx: Fx;
  location = field;
  hangarZoom = 0;
  hangarTilt = 0;
  beacons: Mesh[] = [];
  blast: Mesh[] = [];
  columns: Mesh[] = [];
  rebuild() {
    this.scene.dispose();
    return new View(this.photos, this.engine);
  }
  scene: Scene;
  cam: FreeCamera;
  mat: PBRMaterial;
  playerPaint: PBRMaterial;
  optics: Optics;
  exhaust: Exhaust;
  tag: StandardMaterial;
  serial?: StandardMaterial;
  numberPlate(n: number) {
    const label = String(n).padStart(2, "0");
    if (n === 7) return this.tag;
    if (this.serial?.name !== label) {
      this.serial?.dispose(false, true);
      this.serial = lettering(this.scene, label);
    }
    return this.serial;
  }
  warning: StandardMaterial;
  sun: DirectionalLight;
  shadow: ShadowGenerator;
  contact: StandardMaterial;
  map: ReturnType<typeof dock>;
  templates = new Map<string, Mesh>();
  rigs: Rig[] = [];
  core: Mesh;
  loot = new Map<number, Mesh>();
  lights = new Map<number, StandardMaterial>();
  yaw = 0;
  pitch = -0.052;
  shake = 0;
  footShock = 0;
  lensKick = 0;
  rollImpulse = 0;
  dashLens = 0;
  kick = 0;
  kickV = 0;
  spring = 23;
  side = 0;
  zoom = 0;
  recoil = 0.7;
  boom = 1;
  spread = 0;
  quality = 1;
  time = 0;
  garage = false;
  bay?: ReturnType<typeof serviceBay>;
  bayLights?: number[];
  orbit = false;
  coats = new Livery();
  livery = this.coats.set.bind(this.coats);
  angle = 2.72;
  scale = 1;
  outlined?: Mesh;
  constructor(
    public photos: HTMLImageElement[],
    public engine: AbstractEngine,
  ) {
    const scene = (this.scene = new Scene(engine));
    scene.clearColor = new Color4(0.45, 0.74, 0.94, 1);
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogStart = 64;
    scene.fogEnd = 214;
    scene.fogColor = color(0xade0f6);
    scene.skipPointerMovePicking = true;
    this.cam = new FreeCamera("shoulder", new V(0, 5, -9), scene);
    this.cam.minZ = 0.08;
    this.cam.maxZ = 290;
    this.cam.fov = 1.02;
    const hemi = new HemisphericLight("ambient", V.Up(), scene);
    hemi.intensity = 0.84;
    hemi.groundColor = color(0x8294a9);
    const sun = (this.sun = new DirectionalLight(
      "sun",
      new V(0.69, -1, 0.48),
      scene,
    ));
    sun.position.set(-55.2, 80, -38.4);
    sun.intensity = 5.05;
    sun.diffuse = color(0xffeed5);
    sun.shadowMinZ = 10;
    sun.shadowMaxZ = 175;
    sun.shadowFrustumSize = 111;
    this.shadow = new ShadowGenerator(2048, sun);
    this.shadow.usePercentageCloserFiltering = true;
    this.shadow.bias = 0.00045;
    this.shadow.normalBias = 0.022;
    this.shadow.darkness = 0.04;
    const rim = new DirectionalLight(
      "bounce",
      new V(-0.61, -0.27, -0.88),
      scene,
    );
    rim.intensity = 1.87;
    rim.diffuse = color(0xb6dfff);
    this.mat = enamel(scene, photos[0]);
    this.playerPaint = this.mat.clone("pilot enamel", true);
    this.playerPaint.specularIntensity = 1.49;
    this.playerPaint.metallic = 0.975;
    this.playerPaint.roughness = 0.929;
    this.playerPaint.emissiveColor = color(0x32dfff).toLinearSpace().scale(2.1);
    this.coats.refreshers.push(() => {
      const rgb = color(
        parseInt(this.coats.current.paint.light.slice(1), 16),
      ).toLinearSpace();
      this.playerPaint.emissiveColor = rgb.scale(2.45);
    });
    this.tag = lettering(scene, "07");
    this.warning = lettering(scene, "caution", true);
    this.contact = new StandardMaterial("contact", scene);
    const patch = new DynamicTexture(
      "contact",
      { width: 96, height: 96 },
      scene,
      false,
    );
    const ctx = patch.getContext() as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    g.addColorStop(0, "#081625bb");
    g.addColorStop(0.5, "#08162580");
    g.addColorStop(1, "#08162500");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    patch.hasAlpha = true;
    patch.update();
    this.contact.diffuseTexture = patch;
    this.contact.useAlphaFromDiffuseTexture = true;
    this.contact.disableLighting = true;
    this.map = field
      ? frontier(scene, this.mat, photos)
      : dock(scene, this.mat, photos);
    if (field) {
      hemi.intensity = [0, 0.84, 0.59, 0.48][field];
      hemi.groundColor = color([0, 0xc5dfff, 0xea6d28, 0x8b6be5][field]);
      sun.intensity = [0, 4.74, 4.1, 2.84][field];
      sun.diffuse = color([0, 0xe8f8ff, 0xffb064, 0x87c2ff][field]);
      rim.diffuse = color([0, 0x9ccffc, 0xff672e, 0xff439a][field]);
      rim.intensity = field === 3 ? 3.33 : 1.97;
      scene.fogStart = field === 1 ? 43 : 36;
      scene.fogEnd = field === 1 ? 146 : 121;
      scene.fogColor = color([0, 0xb4d5ff, 0x9f5340, 0x353974][field]);
    }
    for (let i = 0; i < 3; i++) {
      const ring = CreateTorus(
        "blast radius",
        { diameter: 9.4, tessellation: 56, thickness: 0.177 },
        scene,
      );
      ring.material = this.glow(0xff170a);
      ring.setEnabled(false);
      this.blast.push(ring);
      const ray = CreateCylinder(
        "target laser",
        { height: 31, diameter: 0.135, tessellation: 8 },
        scene,
      );
      ray.material = this.glow(0xff2d0b);
      ray.setEnabled(false);
      this.columns.push(ray);
    }
    this.shadow.addShadowCaster(this.map.solids);
    this.core = this.copy("core", 0);
    for (let i = 0; i < 6; i++) this.rigs.push(new Rig(this, i));
    this.fx = new Fx(this);
    this.optics = new Optics(scene, this.cam);
    this.exhaust = new Exhaust(this.cam, this.rigs[0]);
    this.resize();
  }
  glow(n: number) {
    if (!this.lights.has(n)) {
      const m = new StandardMaterial("light", this.scene);
      m.emissiveColor = color(n);
      m.disableLighting = true;
      this.lights.set(n, m);
    }
    return this.lights.get(n)!;
  }
  copy(g: Gear | "body" | "core", id: number, s = 1, lite = false) {
    const key = [g, id, s, lite].join("/");
    if (!this.templates.has(key)) {
      const m = build(g, paints[id], s, lite).mesh(this.mat, key);
      m.setEnabled(false);
      this.templates.set(key, m);
    }
    const n = this.templates.get(key)!.clone(key, null, true);
    n.setEnabled(true);
    return n;
  }
  piece(g: Component, id: number, s: number, lod: number) {
    const key = ["M07", g, id, s, lod].join("/");
    if (!this.templates.has(key)) {
      const kit = armor(g, id, s, lod);
      const m = kit.mesh(id ? this.mat : this.playerPaint, key);
      if (!id) this.coats.bind(g, s, kit, m);
      m.setEnabled(false);
      this.templates.set(key, m);
    }
    const n = this.templates.get(key)!.clone(key, null, true);
    n.setEnabled(true);
    return n;
  }
  get effectsLevel() {
    return this.quality === 1 && this.scale > 1.25 ? 0 : this.quality;
  }
  adapt(scale: number) {
    this.scale = scale;
    const n = scale > 1.3 ? 1024 : 2048;
    if (n !== this.shadow.mapSize) this.shadow.mapSize = n;
    this.resize();
  }
  resize() {
    this.engine.setHardwareScalingLevel(this.scale);
    this.engine.resize();
  }
  settings(q: number) {
    this.quality = q;
    this.optics.apply(q);
    this.mat.disableBumpMap = q === 0;
    const size = q === 2 ? 4096 : q === 1 ? 2048 : 1024;
    if (this.shadow.mapSize !== size) this.shadow.mapSize = size;
    this.scale = q === 0 ? 1.45 : 1;
    this.resize();
    this.scene.shadowsEnabled = q > 0;
    this.map.water.reflectionTexture = q === 0 ? null : this.map.mirror;
  }
  project(a: Point) {
    const q = V.Project(
      vec(a),
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      this.cam.viewport.toGlobal(innerWidth, innerHeight),
    );
    return q;
  }
  config = { lens: 46, chase: 53, dynamic: 1 };
  shoulder = 1;
  sideBlend = 1;
  // The shoulder transition revolves around the distance under the reticle at key-down.
  // Store no target reference. Mouse input is additive and a moving target remains free.
  private pivot?: { radius: number; height: number };
  swapShoulder(g: Match) {
    this.pivot = undefined;
    if (!g.player.dead && this.zoom > 0.45 && this.boom > 0.995) {
      const v = delta(g.player.pos, this.aim(g).end);
      const r = Math.hypot(v.x, v.z);
      if (r >= 5.8 && r < 95 && this.boom > 0.995)
        this.pivot = { radius: r, height: v.y - 3.32 };
    }
    this.shoulder *= -1;
  }
  relayRings: Mesh[] = [];
  camera(m: Mech, dt = 0) {
    const lastSide = this.sideBlend;
    this.sideBlend +=
      (this.shoulder - this.sideBlend) * (1 - Math.exp(-dt * 21));
    if (Math.abs(this.sideBlend - this.shoulder) < 0.001)
      this.sideBlend = this.shoulder;
    if (this.pivot && dt > 0) {
      if (this.boom > 0.995 && !m.dead && this.zoom > 0.15) {
        const { radius, height } = this.pivot;
        const prev = lastSide * tuning.shoulder,
          next = this.sideBlend * tuning.shoulder;
        this.yaw += Math.asin(prev / radius) - Math.asin(next / radius);
        const angle = (x: number) =>
          Math.atan2(height, Math.sqrt(radius * radius - x * x));
        this.pitch = clamp(this.pitch + angle(next) - angle(prev), -1.15, 0.85);
      }
      if (
        this.boom <= 0.995 ||
        this.sideBlend === this.shoulder ||
        m.dead ||
        this.zoom <= 0.15
      )
        this.pivot = undefined;
    }
    const zoom = this.zoom * this.zoom * (3 - 2 * this.zoom);
    const range = 6.35 + this.config.chase * 0.042;
    const dir = offset(
      p(),
      this.yaw + this.side,
      0,
      Math.sin(this.pitch + this.kick),
      Math.cos(this.pitch + this.kick),
    );
    const eye = offset(m.pos, 0, 0, 3.32, 0);
    const to = along(
      offset(eye, this.yaw, this.sideBlend * tuning.shoulder, 0, 0),
      dir,
      -range + (range - 3.9) * zoom,
    );
    const d = delta(eye, to),
      t = clamp(wall(eye, d, 0.18) - 0.035, 0.025, 1);
    this.boom = Math.min(t, this.boom + dt * 3.55);
    const pos = along(eye, d, this.boom);
    return { pos, dir, close: this.boom < 0.44 };
  }
  aim(game: Match) {
    const { pos, dir } = this.camera(game.player);
    return game.trace(pos, dir, 0);
  }
  burst(o: Point, n: number) {
    this.fx.burst(o, n);
  }
  event(e: Effect) {
    this.fx.event(e);
    if (e.type === "step" && !e.id) this.footShock = 0.042;
    const rig = this.rigs[e.id];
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
    if (
      e.type === "pellet" &&
      !e.id &&
      e.hit &&
      e.surface === "armor" &&
      e.gear === "shot"
    )
      rig.hold[e.hand === "left" ? 1 : 0] = 0.028;
    if (e.type === "fire" || e.type === "launch") {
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
      if (e.gear === "blade" && e.hit) rig.slashStop = 0.093;
      rig.strike(e.hand === "left" ? 1 : 0, stroke);
      if (!e.id) {
        if (e.hit && e.surface === "armor")
          rig.hold[e.hand === "left" ? 1 : 0] =
            e.gear === "rail" ? 0.042 : e.gear === "shot" ? 0.028 : 0;
        this.spring = stiffness;
        this.lensKick = Math.min(
          0.039,
          this.lensKick + stroke * 0.026 * this.recoil,
        );
        this.rollImpulse +=
          (e.hand === "left" ? 1 : -1) * stroke * 0.013 * this.recoil;
        this.kickV += power * this.recoil * (1 - 0.41 * this.zoom);
        this.side += (e.hand === "left" ? -1 : 1) * power * 0.003 * this.recoil;
        this.shake = impulse;
        this.spread = Math.min(17, this.spread + stroke * 13);
      }
    }
    if (!e.id && e.type === "hit") {
      this.shake = Math.max(
        this.shake,
        Math.min(0.125, 0.014 + (e.amount ?? 10) * 0.00175),
      );
      if (e.dir)
        this.rollImpulse = clamp(
          this.rollImpulse +
            (e.dir.x * Math.cos(this.yaw) - e.dir.z * Math.sin(this.yaw)) *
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
      const side = e.dir.x * Math.cos(this.yaw) - e.dir.z * Math.sin(this.yaw);
      this.rollImpulse = clamp(this.rollImpulse - side * 0.037, -0.055, 0.055);
      this.shake = Math.max(this.shake, 0.055);
    }
    if (!e.id && (e.type === "ram" || e.type === "dash")) this.shake = 0.095;
    if (e.type === "spawn") {
      rig.flex.fill(0);
      rig.flexV.fill(0);
      rig.hold.fill(0);
      rig.recoil.fill(0);
      rig.speedV.fill(0);
      rig.travel.fill(0);
      rig.juke = rig.impactRoll = rig.impactPitch = rig.hit = rig.slashStop = 0;
    }
    if (!e.id && e.type === "spawn") {
      this.kick =
        this.kickV =
        this.side =
        this.spread =
        this.lensKick =
        this.rollImpulse =
        this.dashLens =
        this.shake =
        this.footShock =
          0;
      this.pivot = undefined;
      this.boom = 1;
      this.sideBlend = this.shoulder;
      this.zoom = 0;
      this.yaw = e.dir ? Math.atan2(e.dir.x, e.dir.z) : 0;
      this.pitch = -0.052;
    }
  }
  reset() {
    this.pivot = undefined;
    this.yaw = 0;
    this.pitch = -0.052;
    this.kick = this.kickV = this.zoom = this.side = this.spread = 0;
    this.boom = 1;
    for (const mesh of this.rigs[0].parts) mesh.visibility = 1;
    this.lensKick = this.rollImpulse = this.dashLens = this.cam.rotation.z = 0;
    this.shake = this.footShock = 0;
    for (const m of this.loot.values()) m.dispose();
    this.loot.clear();
    this.fx.reset();
    // Retain live rigs and their shared geometry. Release unused loadout variants between sorties.
    for (const [key, mesh] of this.templates) {
      if (mesh.geometry?.meshes.length !== 1) continue;
      this.coats.release(mesh);
      this.templates.delete(key);
      mesh.dispose();
    }
    for (const r of this.rigs) {
      r.juke =
        r.guard =
        r.walk =
        r.damp =
        r.hit =
        r.yawLag =
        r.land =
        r.lastVy =
        r.lean =
        r.pitchRate =
        r.previousSpeed =
        r.previousYaw =
        r.lock =
        r.shieldHit =
          0;
      r.old = p();
      r.flex.fill(0);
      r.flexV.fill(0);
      r.hold.fill(0);
      r.impactRoll = r.impactPitch = r.slashStop = 0;
      r.spin.fill(0);
      r.recoil.fill(0);
      r.travel.fill(0);
      r.speedV.fill(0);
      r.twist = r.bearing = r.thrust = r.turbine = r.stance = 0;
    }
  }
  draw(g: Match, dt: number, shake: number, preview?: Mech) {
    if (this.garage !== !!preview) {
      if (preview) {
        this.bay ??= serviceBay(this);
        this.bayLights = this.scene.lights.slice(0, 3).map((l) => l.intensity);
        this.scene.lights[0].intensity = 0.332;
        this.sun.intensity = 4.36;
        this.scene.lights[2].intensity = 3.07;
        this.shadow.bias = 0.00016;
        this.sun.shadowFrustumSize = 13;
        this.sun.forceProjectionMatrixCompute();
      } else {
        this.bayLights?.forEach(
          (val, i) => (this.scene.lights[i].intensity = val),
        );
        this.sun.shadowFrustumSize = 111;
        this.sun.forceProjectionMatrixCompute();
        this.shadow.bias = 0.00045;
      }
      this.bay?.setEnabled(!!preview);
      this.map.solids.setEnabled(!preview);
      this.map.deck.setEnabled(!preview);
      this.map.sky.setEnabled(!preview);
      this.map.distant.setEnabled(!preview);
      this.map.sea.setEnabled(!preview);
    }
    this.garage = !!preview;
    this.time += dt;
    this.optics.focus(!!preview && this.quality > 0);
    const m = g.player,
      cam = this.cam;
    if (preview) {
      cam.position.set(0, 0.97 + this.hangarTilt, -5.87 + this.hangarZoom);
      cam.setTarget(new V(0, 1.963 + 0.355 * this.hangarZoom, 0));
      cam.fov =
        innerWidth > innerHeight
          ? Math.max(0.873, (1.326 * innerHeight) / innerWidth)
          : 1.36;
      if (innerWidth <= innerHeight)
        cam.setTarget(new V(0, 0.04 + 0.4 * this.hangarZoom, 0));
      preview.pos = p(
        innerWidth > innerHeight
          ? Math.min(
              1.54,
              ((innerWidth * 0.14 +
                Math.max(0, 376 - innerWidth * 0.29) * 0.5) /
                innerHeight) *
                5.24,
            ) *
              (1 - this.hangarZoom * 0.14)
          : 0,
        0,
        0,
      );
      if (this.orbit) this.angle += dt * 0.59;
      this.bay!.position.x = preview.pos.x;
      this.optics.pipe.depthOfField.focusDistance =
        1000 * (5.68 - this.hangarZoom);
      preview.yaw = this.angle;
      this.rigs[0].update(preview, 0, dt);
      this.map.rings[1].setEnabled(false);
    } else {
      this.map.rings[1].setEnabled(true);
      this.zoom = clamp(
        this.zoom + ((m.focused && !m.dead ? 1 : -1) * dt) / tuning.ads,
        0,
        1,
      );
      const smooth = this.zoom * this.zoom * (3 - 2 * this.zoom);
      const { pos, dir, close } = this.camera(m, dt),
        r = () => this.shake * (Math.random() - 0.5) * shake;
      if (this.rigs[0].lastVy < -5 && m.vy === 0)
        this.footShock = Math.min(0.17, -this.rigs[0].lastVy * 0.009);
      cam.position.set(
        pos.x + r(),
        pos.y + r() - this.footShock * shake * (1 - this.zoom),
        pos.z + r(),
      );
      this.footShock *= Math.exp(-20 * dt);
      cam.setTarget(cam.position.add(vec(dir)));
      this.dashLens +=
        (+(m.dash > 0) - this.dashLens) *
        (1 - Math.exp(-dt * (m.dash ? 22 : 9)));
      this.lensKick *= Math.exp(-dt * 17);
      this.rollImpulse *= Math.exp(-dt * 15);
      const gait = Math.cos(m.stride) * Math.min(m.speed / 8, 1) * (1 - smooth);
      cam.rotation.z =
        shake *
        (this.rollImpulse + gait * 0.0052 - this.rigs[0].yawLag * 0.029);
      cam.fov =
        (0.84 + this.config.lens * 0.005) * (1 - 0.405 * smooth) +
        this.config.dynamic *
          (this.dashLens * 0.105 +
            this.rigs[0].skid * 0.045 +
            this.lensKick * (1 - 0.72 * smooth));
      this.shake *= Math.exp(-14 * dt);
      const decay = Math.exp(-this.spring * dt),
        v = this.kickV + this.spring * this.kick;
      this.kick = (this.kick + v * dt) * decay;
      this.kickV = (this.kickV - this.spring * v * dt) * decay;
      this.side *= Math.exp(-14 * dt);
      this.spread *= Math.exp(-8 * dt);
      for (const b of g.bots) {
        if (!b.id && close && this.boom < 0.24)
          this.rigs[0].root.setEnabled(false);
        else
          this.rigs[b.id].update(
            b,
            (!b.id || b.size > 1) && this.quality
              ? 0
              : distance(m.pos, b.pos) >
                  (this.rigs[b.id].key.endsWith("/2") ? 32 : 38)
                ? 2
                : 1,
            dt,
          );
      }
      const fade = clamp((this.boom - 0.24) * 3.5, 0, 1);
      // Clear the sightline without moving either the reticle ray or the weapon socket.
      const pilot = this.rigs[0];
      const right = pilot.node("right"),
        left = pilot.node("left");
      const opacity =
        1 -
        0.94 *
          smooth *
          clamp(
            (0.96 - this.boom) * 3.2 + 1 - Math.abs(this.sideBlend) * 1.65,
            0,
            1,
          );
      for (const mesh of pilot.parts) {
        const shoulder =
          mesh === right ||
          mesh.parent === right ||
          mesh === left ||
          mesh.parent === left
            ? opacity
            : 1;
        mesh.visibility = fade * shoulder;
      }
      for (const [id, item] of this.loot)
        if (!g.drops.some((d) => d.id === id)) {
          item.dispose();
          this.loot.delete(id);
        }
      for (const d of g.drops) {
        if (!this.loot.has(d.id)) {
          const id = Math.max(0, d.owner);
          const item = this.piece(d.gear, id, 1, 1);
          if (d.gear === "gat") {
            const barrels = this.piece("rotor", id, 1, 1);
            barrels.parent = item;
            barrels.position.z = 0.813;
          }
          item.scaling.setAll(d.owner < 0 ? 0.54 : 0.72);
          item.rotationQuaternion = Quaternion.Identity();
          this.loot.set(d.id, item);
        }
        const item = this.loot.get(d.id)!;
        item.position.copyFromFloats(
          d.pos.x,
          d.pos.y +
            (d.owner < 0 ? 0.76 + Math.sin(this.time * 2 + d.id) * 0.09 : 0.18),
          d.pos.z,
        );
        if (d.owner >= 0) {
          const q = d.body.rotation();
          item.rotationQuaternion!.copyFromFloats(q.x, q.y, q.z, q.w);
        } else
          Quaternion.RotationYawPitchRollToRef(
            this.time * 1.1 + d.id,
            0,
            0,
            item.rotationQuaternion!,
          );
      }
    }
    for (let i = 1; i < 6 && preview; i++) this.rigs[i].root.setEnabled(false);
    const reticle =
      !preview && !m.dead && this.zoom > 0.45 ? this.aim(g) : undefined;
    const frame = reticle?.target
      ? this.rigs[reticle.target.id].mount(reticle.part)
      : undefined;
    if (this.outlined !== frame) {
      if (this.outlined && !this.outlined.isDisposed())
        this.outlined.renderOutline = false;
      this.outlined = frame;
      if (frame) {
        frame.outlineColor = color(0xffb224);
        frame.outlineWidth = 0.034;
        frame.renderOutline = true;
      }
    }
    this.core.setEnabled(!preview && !g.reset && !g.mode);
    const zone = this.map.rings[1];
    zone.setEnabled(!preview && (g.mode === 0 || g.mode === 2));
    zone.position.set(
      g.mode === 2 ? g.zone.x : 0,
      0.125,
      g.mode === 2 ? g.zone.z : 0,
    );
    zone.scaling.setAll(g.mode === 2 ? 1.7667 : g.priming ? 7 / 3 : 1);
    if (g.relay && !preview && !this.relayRings.length) {
      for (let i = 1; i <= 2; i++) {
        const r = CreateTorus(
          "relay-" + i,
          { diameter: 8, thickness: 0.16, tessellation: 48 },
          this.scene,
        );
        r.position.set(sectors[i].x, 0.13, sectors[i].z);
        r.material = this.glow(0x29edff);
        this.relayRings.push(r);
      }
    }
    for (const r of this.relayRings)
      r.setEnabled(!preview && g.needsRelay && !!g.carrier);
    zone.material = this.glow(
      g.mode !== 2 || g.occupation < 0
        ? 0xffc126
        : g.occupation === 0
          ? 0x12ddff
          : g.occupation === 1
            ? 0xff4621
            : 0xf074fb,
    );
    for (let i = 0; i < 3; i++) {
      const mark = g.bombs[i],
        line = this.columns[i],
        ring = this.blast[i];
      line.setEnabled(!preview && !!mark);
      ring.setEnabled(!preview && !!mark);
      if (mark) {
        ring.position.set(mark.pos.x, mark.pos.y + 0.107, mark.pos.z);
        line.position.set(mark.pos.x, mark.pos.y + 15.5, mark.pos.z);
        line.scaling.x = line.scaling.z =
          1 + clamp(1 - (mark.at - g.clock), 0, 1) * 6;
        ring.visibility = 0.8 + 0.2 * Math.sin(g.clock * 24);
      }
    }
    for (let i = 0; i < Math.max(this.beacons.length, g.tags.length); i++) {
      const tag = g.tags[i];
      if (!this.beacons[i]) {
        const chip = CreateCylinder(
          "bounty",
          { height: 0.22, diameter: 1.19, tessellation: 6 },
          this.scene,
        );
        const inset = CreateCylinder(
          "processor",
          { height: 0.31, diameter: 0.79, tessellation: 6 },
          this.scene,
        );
        inset.material = this.mat;
        inset.parent = chip;
        this.beacons.push(chip);
      }
      const coin = this.beacons[i];
      coin.setEnabled(!!tag && !preview);
      if (tag) {
        coin.rotation.set(1.57, this.time * 2.4, 0);
        coin.material = this.glow(tag.team ? 0xffb720 : 0x23dfff);
        coin.position.set(
          tag.pos.x,
          tag.pos.y + 1.16 + Math.sin(this.time * 4 + i) * 0.151,
          tag.pos.z,
        );
      }
    }
    if (preview) {
      const key = this.fx.lights[0];
      key.position.set(-1 + Math.sin(this.time * 0.46) * 1.6, 4.8, -3.74);
      key.diffuse = color(0xffdfb9);
      key.range = 11;
    }
    const c = g.carrier
      ? offset(g.carrier.pos, g.carrier.yaw, 0, 3.96, -0.56)
      : g.core;
    this.core.position.set(
      c.x,
      c.y + (g.carrier ? 0 : 1.57 + Math.sin(this.time * 3) * 0.12),
      c.z,
    );
    this.core.rotation.y = this.time * 2;
    this.fx.tick(g, dt, !!preview);
    if (preview) {
      this.fx.lights[0].intensity = 31;
      this.fx.lights[0].diffuse = color(0xffd7af);
      const edge = this.fx.lights[1];
      edge.position.set(4, 3.75, -1.47);
      edge.range = 8;
      edge.intensity = 22;
      edge.diffuse = color(0xa0dbff);
    }
    this.map.details.update(
      preview ? this.time : g.clock,
      cam.position,
      this.effectsLevel,
    );
    this.exhaust.update(!preview && !m.dead && this.quality === 2, this.time);
    this.engine.beginFrame();
    this.scene.render();
    this.engine.endFrame();
  }
}
