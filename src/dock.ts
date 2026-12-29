import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { port, scuffs } from "./port";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Plane as MirrorPlane } from "@babylonjs/core/Maths/math.plane";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { Kit } from "./model";
import { arena, bridges } from "./arena";
const orange = 0xf76b21,
  white = 0xf6f1dd,
  steel = 0x516578,
  dark = 0x223849,
  yellow = 0xffb628;
export const color = (v: number) =>
  new Color3((v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
export function dock(
  scene: Scene,
  mat: import("@babylonjs/core/Materials/PBR/pbrMaterial").PBRMaterial,
  photos: HTMLImageElement[],
) {
  let seed = 9;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const sky = dockSky(scene, photos);
  const sea = CreateGround("ocean", { width: 350, height: 350 }, scene);
  sea.position.y = -2.2;
  const water = new StandardMaterial("water", scene);
  water.diffuseColor = color(0x097caa);
  water.specularColor = color(0x9bffff);
  sea.material = water;
  const deck = dockPlatform(scene, rand, photos);
  const k = new Kit(),
    b = k.box.bind(k);
  b(0, -1.6, 0, 64, 3.16, 88, dark);
  containers(b);
  dockRails(b);
  k.industrial = true;
  const solids = k.mesh(mat, "containers");
  const distant = harborBackdrop(rand, mat);
  const mirror = new MirrorTexture("reflections", 384, scene, false);
  mirror.mirrorPlane = new MirrorPlane(0, -1, 0, -2.2);
  mirror.renderList = [sky, distant, solids];
  mirror.level = 0.76;
  mirror.refreshRate = 4;
  water.reflectionTexture = mirror;
  const rings = [];
  for (const z of [-35, 0, 35]) {
    const r = CreateTorus(
      "zone",
      { diameter: z ? 8.8 : 6, thickness: 0.18, tessellation: 64 },
      scene,
    );
    const m = new StandardMaterial("zone", scene);
    m.emissiveColor = color(z === 0 ? yellow : z < 0 ? 0x18dfff : 0xff3838);
    m.disableLighting = true;
    r.position.set(0, 0.12, z);
    r.material = m;
    rings.push(r);
  }
  const details = port(scene, mat, water, rand);
  return { details, solids, mirror, water, rings, deck, sky, sea, distant };
}

function blastMarkings(
  kind: string,
  b: Kit["box"],
  x: number,
  z: number,
  s: number,
  w: number,
  h: number,
  d: number,
) {
  if (kind === "blast") {
    for (const u of [-1, 1]) {
      b(x + u * 3.9, 2.3, z + s * 1.72, 0.73, 4.5, 0.39, steel);
      b(x + u * 3.9, 3.42, z + s * 1.94, 0.42, 1.62, 0.09, orange);
      b(x + u * 2.65, 3.74, z + s * 1.74, 1.43, 0.16, 0.14, 0xffdc88);
      for (let j = 0; j < 3; j++)
        for (const v of [-1, 1])
          b(
            x + u * (0.88 + j * 0.81),
            1.93 + v * 0.29,
            z + s * 1.76,
            0.72,
            0.15,
            0.09,
            yellow,
            0.02,
            0,
            -v * u * 0.76,
          );
    }
    b(x, 0.48, z + s * 1.71, w, 0.38, 0.25, orange);
    return;
  }
  if (kind === "hangar" || kind === "deck") {
    b(x, h - 0.75, z + (s * d) / 2, w + 0.3, 1, 0.28, dark);
    b(x, h - 0.65, z + s * (d / 2 + 0.17), w, 0.22, 0.1, orange);
    b(x + (s * w) / 2, h - 0.75, z, 0.27, 1, d, dark);
    b(x + s * (w / 2 + 0.15), h - 0.65, z, 0.1, 0.23, d, 0x59cced);
  }
}

function containerColor(kind: string) {
  const col =
    kind === "blast"
      ? dark
      : kind === "rust"
        ? 0xd74a1b
        : kind === "blue"
          ? 0x196199
          : kind === "case"
            ? 0xd48a24
            : 0xc5d4d6;

  return col;
}

function dockSky(scene: Scene, photos: HTMLImageElement[]) {
  const sky = CreateSphere(
    "sky",
    { diameter: 420, segments: 32, sideOrientation: 1 },
    scene,
  );
  const skyMat = new StandardMaterial("sky", scene),
    t = new DynamicTexture("sky", { width: 4096, height: 1024 }, scene, false);
  const ctx = t.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "#acd9f0";
  ctx.fillRect(0, 0, 4096, 1024);
  for (let j = 0; j < 2; j++) {
    ctx.save();
    if (j === 1) {
      ctx.translate(4096, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(photos[0], 0, 0, 2048, 531);
    ctx.restore();
  }
  t.update(false);
  skyMat.emissiveTexture = t;
  skyMat.disableLighting = true;
  sky.material = skyMat;
  sky.infiniteDistance = true;
  sky.applyFog = false;

  return sky;
}

function paintDeck(a: CanvasRenderingContext2D, rand: () => number) {
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 22; j++) {
      a.fillStyle = "hsl(207 12% " + (58 + rand() * 7) + "%)";
      a.fillRect(i * 96, j * 96, 95, 95);
      a.strokeStyle = "#617688";
      a.strokeRect(i * 96, j * 96, 96, 96);
      a.fillStyle = "#63737c";
      for (const x of [5, 90])
        for (const y of [5, 90]) a.fillRect(i * 96 + x, j * 96 + y, 2, 2);
    }
  for (const x of [100, 512, 1024, 1436]) {
    a.fillStyle = "#55626a";
    a.fillRect(x - 8, 0, 16, 2112);
    a.fillStyle = "#e4b23d";
    a.fillRect(x - 3, 0, 6, 2112);
    for (let i = 0; i < 2112; i += 64) {
      a.fillStyle = "#f2f1dc";
      a.fillRect(x + 17, i, 5, 38);
    }
  }
  for (let i = 0; i < 110000; i++) {
    a.fillStyle = rand() > 0.5 ? "#23334518" : "#fff2";
    a.fillRect(rand() * 1536, rand() * 2112, 1 + rand() * 4, rand() * 2);
  }
  for (let s of [-1, 1]) {
    a.save();
    a.translate(768, 1056 + s * 840);
    a.rotate(s < 0 ? Math.PI : 0);
    a.fillStyle = s > 0 ? "#147cad" : "#af4443";
    a.beginPath();
    a.arc(0, 0, 103, 0, Math.PI * 2);
    a.fill();
    a.font = "900 60px Arial";
    a.fillStyle = "white";
    a.textAlign = "center";
    a.fillText(s > 0 ? "01" : "02", 0, 20);
    for (let i = 0; i < 3; i++) {
      a.beginPath();
      a.moveTo(-35, -159 - i * 42);
      a.lineTo(0, -175 - i * 42);
      a.lineTo(35, -159 - i * 42);
      a.strokeStyle = "white";
      a.lineWidth = 8;
      a.stroke();
    }
    a.restore();
  }
}

function dockPlatform(
  scene: Scene,
  rand: () => number,
  photos: HTMLImageElement[],
) {
  const deck = CreateGround("dock", { width: 64, height: 88 }, scene),
    deckMat = new PBRMaterial("slab", scene);
  const tex = new DynamicTexture(
    "paint",
    { width: 1536, height: 2112 },
    scene,
    true,
  );
  const a = tex.getContext() as CanvasRenderingContext2D;
  a.fillStyle = "#8194a1";
  a.fillRect(0, 0, 1536, 2112);
  paintDeck(a, rand);
  const wetness = new DynamicTexture(
    "dock relief",
    { width: 768, height: 1056 },
    scene,
    true,
  );
  const wet = wetness.getContext() as CanvasRenderingContext2D;
  wet.scale(0.5, 0.5);
  wet.fillStyle = "#ffbf22";
  wet.fillRect(0, 0, 1536, 2112);
  scuffs(a, rand, wet);
  wetness.update();
  wetness.gammaSpace = false;
  deckMat.metallicTexture = wetness;
  deckMat.useRoughnessFromMetallicTextureAlpha = false;
  deckMat.useRoughnessFromMetallicTextureGreen = true;
  deckMat.useMetallnessFromMetallicTextureBlue = true;
  a.globalCompositeOperation = "overlay";
  a.globalAlpha = 0.89;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 7; j++)
      a.drawImage(photos[1], i * 328, j * 328, 328, 328);
  tex.update();
  deckMat.albedoTexture = tex;
  deckMat.roughness = 0.96;
  deckMat.metallic = 1;
  deckMat.albedoColor = color(0xa4a6ac);
  deckMat.maxSimultaneousLights = 5;
  deck.material = deckMat;
  deck.receiveShadows = true;

  return deck;
}

function containerFrame(
  h: number,
  b: Kit["box"],
  x: number,
  z: number,
  s: number,
  d: number,
  w: number,
  col: number,
) {
  for (const y of [0.15, h - 0.15]) {
    b(x, y, z + (s * d) / 2, w, 0.22, 0.14, steel);
    b(x + (s * w) / 2, y, z, 0.14, 0.22, d, steel);
  }
  for (let i = 0; i < w - 0.3; i += 0.52)
    b(x - w / 2 + 0.29 + i, h / 2, z + (s * d) / 2, 0.18, h - 0.5, 0.09, col);
  for (let i = 0; i < d - 0.3; i += 0.52)
    b(x + (s * w) / 2, h / 2, z - d / 2 + 0.29 + i, 0.09, h - 0.5, 0.18, col);
  for (const q of [-1, 1]) {
    b(
      x + q * (w / 2 - 0.12),
      h / 2,
      z + s * (d / 2 - 0.05),
      0.21,
      h,
      0.29,
      dark,
    );
    b(
      x + q * (w / 2 - 0.12),
      h - 0.39,
      z + (s * d) / 2,
      0.24,
      0.45,
      0.29,
      yellow,
    );
  }
}

function containerMarkings(
  b: Kit["box"],
  x: number,
  w: number,
  h: number,
  z: number,
  s: number,
  d: number,
) {
  b(x - w * 0.26, h * 0.7, z + s * (d / 2 + 0.06), w * 0.24, 0.54, 0.04, white);
  for (let i = 0; i < 3; i++)
    b(
      x - w * 0.26 + (i - 1) * 0.19,
      h * 0.7,
      z + s * (d / 2 + 0.09),
      0.1,
      0.38,
      0.04,
      dark,
      0,
      0,
      -0.32,
    );
}

function containers(b: Kit["box"]) {
  for (const item of arena) {
    const { x, z, w, h, d, kind } = item;
    const col = containerColor(kind);
    b(x, h / 2, z, w, h, d, col, 0.11);
    for (const s of [-1, 1]) {
      containerFrame(h, b, x, z, s, d, w, col);
      containerMarkings(b, x, w, h, z, s, d);
      blastMarkings(kind, b, x, z, s, w, h, d);
    }
  }
}

function dockRails(b: Kit["box"]) {
  for (const s of [-1, 1]) {
    for (let i = -42; i < 44; i += 4) {
      b(
        s * 32,
        0.17,
        i,
        0.39,
        0.34,
        3.98,
        Math.abs(i % 8) === 2 ? yellow : dark,
      );
      b(s * 32, 0.66, i, 0.12, 1.33, 0.12, dark);
    }
    b(s * 32, 1.29, 0, 0.11, 0.1, 88, orange);
    for (let j = -30; j <= 30; j += 4)
      b(j, 0.4, 44 * s, 3.96, 0.8, 0.4, j % 8 === 2 ? white : steel);
    for (const x of [-7, 7]) {
      b(x, 4.3, 43 * s, 0.89, 8.6, 1.4, white);
      b(x, 1.9, 43 * s, 1.1, 3.8, 1.6, dark);
      b(x, 5.5, 43 * s, 0.99, 0.61, 1.52, s > 0 ? 0xff4643 : 0x29cbff);
    }
    b(0, 8.3, 43 * s, 15, 1.36, 1.4, dark);
    b(0, 8.6, 43 * s, 14, 0.56, 1.6, s > 0 ? 0xff4643 : 0x29cbff);
    for (const z of [-35, 35]) {
      b(s * 30, 7, z, 1, 14, 1.2, steel);
      b(s * 30, 3, z, 1.5, 6, 1.7, orange);
    }
    b(s * 30, 14, 0, 2, 1, 72, dark);
    b(s * 30, 14.5, 0, 2.1, 0.4, 72, orange);
    for (let j = -35; j < 36; j += 3)
      b(s * 30, 15.19, j, 0.09, 1.16, 0.09, white);
    b(s * 30, 15.76, 0, 0.09, 0.09, 72, white);
  }
  for (const r of bridges) {
    const { x, y, z, w, d } = r;
    b(x, y - 0.22, z, w, 0.44, d, steel);
    for (const s of [-1, 1]) {
      b(x + s * (w / 2 - 0.12), y - 0.19, z, 0.25, 0.38, d, orange);
      for (let j = -4; j <= 4; j += 2)
        b(x + s * (w / 2 - 0.12), y + 0.38, z + j, 0.076, 0.78, 0.076, dark);
      b(x + s * (w / 2 - 0.12), y + 0.77, z, 0.084, 0.084, d - 2, yellow);
    }
    for (let j = -4; j <= 4; j++) b(x, y, z + j, w - 0.9, 0.03, 0.045, white);
  }
}

function craneBuilder(beam: Kit["beam"], box: Kit["box"]) {
  function crane(x: number, z: number, dir: number, h: number) {
    for (const i of [-1, 1]) {
      const end = x + dir * 24;
      for (const j of [-1, 1])
        beam(
          new V(x + 5 * j, -4, z + 4 * i),
          new V(x + j, h, z + i * 1.5),
          0.68,
          orange,
        );
      box(x, h * 0.54, z + i * 2.75, 6, 0.59, 0.69, white);
      box(x + dir * 6, h, z + i * 1.5, 36, 1.36, 0.74, orange);
      box(x + dir * 6, h + 2.6, z + i * 1.5, 36, 0.37, 0.35, orange);
      for (let j = 0; j < 12; j++)
        beam(
          new V(x + dir * (j * 3 - 12), h + (j % 2) * 2.5, z + i * 1.5),
          new V(x + dir * (j * 3 - 9), h + ((j + 1) % 2) * 2.5, z + i * 1.5),
          0.17,
          orange,
        );
      beam(new V(x, h + 10, z + i), new V(end, h + 2, z + i), 0.084, dark);
      beam(
        new V(x, h + 10, z + i),
        new V(x - dir * 11, h + 2, z + i),
        0.085,
        dark,
      );
      box(x, h + 5, z + i, 0.63, 10, 0.5, white);
    }
    box(x - dir * 8, h - 2, z, 7, 4, 5, white);
    box(x - dir * 8, h - 1, z, 7.1, 0.75, 5.15, dark);
  }

  return crane;
}

function harborBackdrop(rand: () => number, mat: PBRMaterial) {
  const bg = new Kit(),
    box = bg.box.bind(bg),
    beam = bg.beam.bind(bg);
  const crane = craneBuilder(beam, box);
  crane(-37, 16, 1, 24);
  crane(39, -18, -1, 28);
  crane(26, 58, -1, 21);
  crane(-26, -59, 1, 21);
  for (let s of [-1, 1]) {
    box(-12 * s, 0, s * 77, 57, 9, 13, dark);
    box(-12 * s, 4.1, s * 77, 57, 0.8, 13.6, white);
    for (let j = 0; j < 4; j++)
      box(-22 * s, 6 + j * 2, s * 77, 14 - j * 2, 2.1, 11 - j, steel);
    box(-22 * s, 14, s * 77, 11, 1.5, 8, white);
    box(-22 * s, 15, s * 77, 10, 0.55, 7, dark);
    box(-22 * s, 18, s * 77, 0.38, 12, 0.38, dark);
    for (let i = 0; i < 10; i++)
      box(s * 45, 0, (rand() - 0.5) * 100, 6, rand() * 12, 5, steel);
    for (let i = 0; i < 36; i++)
      box(
        (rand() - 0.5) * 230,
        0,
        s * (104 + rand() * 30),
        rand() * 14 + 6,
        6 + rand() * 39,
        16,
        0x7296ac,
      );
  }
  bg.industrial = true;
  const distant = bg.mesh(mat, "harbor");

  return distant;
}
