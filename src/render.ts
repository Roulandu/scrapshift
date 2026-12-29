import { impactEvent, firingEvent, combatFeedback } from "./render-events";
import {
  switchBay,
  previewCamera,
  pilotCamera,
  posePilots,
  salvageMeshes,
  targetOutline,
  relayMarker,
  zoneLights,
  pickupMarkers,
  updateEffects,
} from "./render-frame";
import { tuning } from "./drive";
import { Exhaust } from "./exhaust";
import { serviceBay } from "./bay";
import { Livery } from "./livery";
import { field } from "./arena";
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
import { Vector3 as V, Matrix } from "@babylonjs/core/Maths/math.vector";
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
import { p, along, offset, wall, delta, clamp, type Point } from "./arena";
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
    sceneFog(scene);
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
    this.pilotPaint();
    this.tag = lettering(scene, "07");
    this.warning = lettering(scene, "caution", true);
    this.contact = new StandardMaterial("contact", scene);
    this.contactPatch(scene);
    this.map = field
      ? frontier(scene, this.mat, photos)
      : dock(scene, this.mat, photos);
    mapLighting(hemi, sun, rim, scene);
    zoneBeacons(this, scene);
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
    const rig = impactEvent(this, e);
    if (
      e.type === "pellet" &&
      !e.id &&
      e.hit &&
      e.surface === "armor" &&
      e.gear === "shot"
    )
      rig.hold[e.hand === "left" ? 1 : 0] = 0.028;
    firingEvent(this, e, rig);
    combatFeedback(this, e, rig);
    this.spawnFeedback(e, rig);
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
    switchBay(this, preview);
    this.garage = !!preview;
    this.time += dt;
    this.optics.focus(!!preview && this.quality > 0);
    const m = g.player,
      cam = this.cam;
    if (preview) {
      previewCamera(this, cam, preview, dt);
    } else {
      const { close, smooth } = pilotCamera(this, m, dt, shake, cam);
      posePilots(this, g, close, m, dt, smooth);
      salvageMeshes(this, g);
    }
    for (let i = 1; i < 6 && preview; i++) this.rigs[i].root.setEnabled(false);
    targetOutline(this, preview, m, g);
    this.core.setEnabled(!preview && !g.reset && !g.mode);
    relayMarker(this, preview, g);
    zoneLights(this, g, preview);
    pickupMarkers(this, g, preview);
    updateEffects(this, preview, g, dt);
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

  private pilotPaint() {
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
  }

  private contactPatch(scene: Scene) {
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
  }

  private spawnFeedback(e: Effect, rig: Rig) {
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
}

function sceneFog(scene: Scene) {
  scene.clearColor = new Color4(0.45, 0.74, 0.94, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 64;
  scene.fogEnd = 214;
  scene.fogColor = color(0xade0f6);
  scene.skipPointerMovePicking = true;
}

function mapLighting(
  hemi: HemisphericLight,
  sun: DirectionalLight,
  rim: DirectionalLight,
  scene: Scene,
) {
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
}

function zoneBeacons(view: View, scene: Scene) {
  for (let i = 0; i < 3; i++) {
    const ring = CreateTorus(
      "blast radius",
      { diameter: 9.4, tessellation: 56, thickness: 0.177 },
      scene,
    );
    ring.material = view.glow(0xff170a);
    ring.setEnabled(false);
    view.blast.push(ring);
    const ray = CreateCylinder(
      "target laser",
      { height: 31, diameter: 0.135, tessellation: 8 },
      scene,
    );
    ray.material = view.glow(0xff2d0b);
    ray.setEnabled(false);
    view.columns.push(ray);
  }
}
