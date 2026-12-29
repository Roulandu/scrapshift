import { horizon, ground } from "./frontier-surface";
import { landscape } from "./frontier-landscape";
import { buildings, walkways } from "./frontier-buildings";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Kit } from "./model";
import { field, pads, type Point } from "./arena";
import { color } from "./dock";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
export type Site = ReturnType<typeof constructionTools> &
  Pick<
    ReturnType<typeof fieldLighting>,
    "snow" | "city" | "fire" | "rand" | "strip"
  > & {
    scene: Scene;
    paint: PBRMaterial;
    steelTone: (y: number) => number;
    spinners: Mesh[];
  };
export function frontier(
  scene: Scene,
  paint: PBRMaterial,
  photos: HTMLImageElement[],
) {
  const lighting = fieldLighting(scene);
  const { snow, fire, city, rand, bright, accent } = lighting;
  const sky = horizon(scene, photos, snow, fire);
  const { water, deck } = ground(scene, snow, fire, rand, city, photos);
  const tools = constructionTools(scene, city, snow);
  const { k, bg, lit, hot, white, metal, orange } = tools;
  const spinners: Mesh[] = [];
  const site = {
    ...tools,
    scene,
    paint,
    ...lighting,
    steelTone,
    spinners,
  };
  buildings(site);
  function steelTone(y: number) {
    return y > 0.6 ? orange : metal;
  }
  walkways(site);
  const solids = k.mesh(paint, "fortifications");

  landscape(site);
  const distant = bg.mesh(paint, "district");
  const bulbs = lit.mesh(bright, "navigation strips"),
    bars = hot.mesh(accent, "district strips");
  const { details, mirror, rings } = fieldEffects({
    scene,
    sky,
    solids,
    bulbs,
    bars,
    distant,
    water,
    ...lighting,
    white,
    spinners,
  });
  return {
    details,
    solids,
    mirror,
    water,
    rings,
    deck,
    sky,
    sea: deck,
    distant,
  };
}

function signFactory(scene: Scene, city: boolean, snow: boolean) {
  const signs = new Map<string, StandardMaterial>();
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    dir: number,
    name: string,
  ) {
    if (!signs.has(name)) {
      const tx = new DynamicTexture(
          "district",
          { width: 512, height: 160 },
          scene,
          true,
        ),
        a = tx.getContext() as CanvasRenderingContext2D;
      a.fillStyle = city ? "#241335" : "#142637";
      a.fillRect(0, 0, 512, 160);
      a.fillStyle = city ? "#ff63b1" : snow ? "#9decff" : "#ffac3a";
      a.fillRect(15, 14, 9, 132);
      a.font = "900 103px Arial, Microsoft YaHei";
      a.textAlign = "center";
      a.fillText(name, 266, 116, 431);
      tx.update();
      const m = new StandardMaterial(name, scene);
      m.emissiveTexture = tx;
      m.disableLighting = true;
      m.backFaceCulling = false;
      signs.set(name, m);
    }
    const panel = CreatePlane(name, { width: w, height: h }, scene);
    panel.material = signs.get(name)!;
    panel.position.set(x, y, z);
    panel.rotation.y = dir > 0 ? Math.PI : 0;
  }

  return sign;
}

function reflections({
  scene,
  sky,
  solids,
  bulbs,
  bars,
  distant,
  city,
  snow,
  water,
  glow,
}: {
  scene: Scene;
  sky: Mesh;
  solids: Mesh;
  bulbs: Mesh;
  bars: Mesh;
  distant: Mesh;
  city: boolean;
  snow: boolean;
  water: StandardMaterial;
  glow: (hex: number, power?: number) => StandardMaterial;
}) {
  const mirror = new MirrorTexture("wet road", 512, scene, false);
  mirror.mirrorPlane = new Plane(0, -1, 0, 0.015);
  mirror.renderList = [sky, solids, bulbs, bars, distant];
  mirror.refreshRate = 5;
  mirror.level = city ? 0.245 : snow ? 0.035 : 0.067;
  water.reflectionTexture = mirror;
  const rings = [-35, 0, 35].map((z) => {
    const ring = CreateTorus(
      "zone",
      { diameter: z ? 8.8 : 6, thickness: 0.146, tessellation: 72 },
      scene,
    );
    ring.position.set(0, 0.095, z);
    ring.material = glow(z < 0 ? 0x10c2fe : z ? 0xff3824 : 0xffcc27, 1.8);
    return ring;
  });

  return { mirror, rings };
}

function atmosphere(
  rand: () => number,
  city: boolean,
  fire: boolean,
  white: number,
  glow: (hex: number, power?: number) => StandardMaterial,
) {
  const weather = new Kit();
  for (let i = 0; i < 780; i++) {
    const x = rand() * 68 - 34,
      y = rand() * 25,
      z = rand() * 91 - 45;
    const w = city ? 0.012 : 0.022 + rand() * 0.032;
    weather.box(
      x,
      y,
      z,
      w,
      city ? 0.512 : fire ? 0.087 : w,
      w,
      white,
      0,
      0.104,
      city ? 0.158 : 0,
    );
  }
  const motes = weather.mesh(
    glow(fire ? 0xff5606 : city ? 0x78c9fa : white, fire ? 2 : 0.88),
    "atmosphere",
  );
  motes.visibility = city ? 0.38 : 0.83;
  const twins = motes.clone("atmosphere layer", null, true);

  return { motes, twins };
}

function padSigns(
  fire: boolean,
  scene: Scene,
  glow: (hex: number, power?: number) => StandardMaterial,
  snow: boolean,
  white: number,
) {
  const signsMesh = pads.map((q) => {
    const disk = CreateTorus(
      "pad",
      { diameter: fire ? 6.8 : 5.1, thickness: 0.144, tessellation: 48 },
      scene,
    );
    disk.position.set(q.x, 0.11, q.z);
    disk.material = glow(snow ? 0x16d4ff : fire ? 0xfc5b0e : 0xdd36ff, 2);
    const kit = new Kit();
    for (let j = 0; j < 12; j++) {
      const ang = (j * Math.PI) / 6,
        r = fire ? 2.9 : 1.944;
      kit.box(
        Math.cos(ang) * r,
        0,
        Math.sin(ang) * r,
        0.27,
        0.035,
        0.27,
        white,
      );
    }
    if (!fire)
      for (let j = -1; j < 2; j++)
        for (const s of [-1, 1])
          kit.beam(
            new V(0, 0, j * 0.65 + 0.38),
            new V(s * 0.94, 0, j * 0.65 - 0.06),
            0.068,
            white,
          );
    const arrow = kit.mesh(disk.material, "pad glyph");
    arrow.position.set(q.x, 0.105, q.z);
    return { disk, arrow };
  });

  return signsMesh;
}

function animateFrontier({
  distant,
  spinners,
  fire,
  city,
  motes,
  twins,
  signsMesh,
}: {
  distant: Mesh;
  spinners: Mesh[];
  fire: boolean;
  city: boolean;
  motes: Mesh;
  twins: Mesh;
  signsMesh: { disk: Mesh; arrow: Mesh }[];
}) {
  const details = {
    skyline: distant,
    update(time: number, _pos: Point, quality: number) {
      for (const spinner of spinners) spinner.rotation.z = time * 0.441;
      const y = (time * (fire ? 3 : city ? 19 : 2)) % 25;
      motes.position.y = fire ? y : -y;
      twins.position.y = motes.position.y + (fire ? -25 : 25);
      motes.position.x = twins.position.x = 3 * Math.sin(time * 0.75);
      motes.setEnabled(!!quality);
      twins.setEnabled(!!quality);
      for (const { disk, arrow } of signsMesh) {
        disk.position.y = 0.104 + 0.031 * Math.sin(3 * time);
        arrow.rotation.y = time * 0.51;
        if (fire) {
          const phase = time % 10;
          (disk.material as StandardMaterial).emissiveColor = color(
            phase >= 6 ? 0xff1705 : 0xfb8617,
          ).scale(phase >= 6 ? 1.8 + Math.sin(15 * time) : 0.74);
          arrow.scaling.setAll(
            phase > 6 && phase < 8.25 ? (8.25 - phase) / 2.25 : 1,
          );
        }
      }
    },
  };

  return details;
}

function fieldLighting(scene: Scene) {
  const snow = field === 1,
    fire = field === 2,
    city = field === 3;
  let seed = 2777 + field;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const glow = (hex: number, power = 1) => {
    const m = new StandardMaterial("illumination", scene);
    m.disableLighting = true;
    m.emissiveColor = color(hex).scale(power);
    return m;
  };
  const strip = (k: Kit, z: number, y: number, w: number, d: number, x = 0) =>
    k.box(x, y, z, w, 0.09, d, 0xffffff);
  const bright = glow(snow ? 0x39eaff : fire ? 0xff470c : 0x17cbff, 2.2);
  const accent = glow(snow ? 0xff6520 : fire ? 0xffb020 : 0xfe2282, 2.4);

  return { snow, fire, city, rand, glow, strip, bright, accent };
}

function constructionTools(scene: Scene, city: boolean, snow: boolean) {
  const k = new Kit(),
    bg = new Kit(),
    lit = new Kit(),
    hot = new Kit();
  k.industrial = bg.industrial = true;
  const b = k.box.bind(k),
    c = k.cyl.bind(k);
  const metal = 0x516577,
    coal = 0x253748,
    black = 0x14202d,
    alloy = 0xa9b6bf,
    orange = 0xee671a,
    white = 0xf4f9fa;
  b(0, -1.3, 0, 64, 2.56, 88, coal);
  const sign = signFactory(scene, city, snow);

  return {
    k,
    bg,
    lit,
    hot,
    b,
    c,
    metal,
    coal,
    black,
    alloy,
    orange,
    white,
    sign,
  };
}

function fieldEffects({
  scene,
  sky,
  solids,
  bulbs,
  bars,
  distant,
  city,
  snow,
  water,
  glow,
  rand,
  fire,
  white,
  spinners,
}: {
  scene: Scene;
  sky: Mesh;
  solids: Mesh;
  bulbs: Mesh;
  bars: Mesh;
  distant: Mesh;
  city: boolean;
  snow: boolean;
  water: StandardMaterial;
  glow: (hex: number, power?: number) => StandardMaterial;
  rand: () => number;
  fire: boolean;
  white: number;
  spinners: Mesh[];
}) {
  const { mirror, rings } = reflections({
    scene,
    sky,
    solids,
    bulbs,
    bars,
    distant,
    city,
    snow,
    water,
    glow,
  });
  const { motes, twins } = atmosphere(rand, city, fire, white, glow);
  const signsMesh = padSigns(fire, scene, glow, snow, white);
  const details = animateFrontier({
    distant,
    spinners,
    fire,
    city,
    motes,
    twins,
    signsMesh,
  });

  return { details, mirror, rings };
}
