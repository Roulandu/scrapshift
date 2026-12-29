import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { field } from "./arena";
import { color } from "./dock";
import { fields } from "./operations";

function horizonAtlas(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  slice: number,
) {
  for (let j = 0; j < 2; j++) {
    ctx.save();
    if (j) {
      ctx.translate(4096, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      photo,
      0,
      slice * (field - 1) + 3,
      photo.width,
      slice - 6,
      0,
      331,
      2048,
      657,
    );
    ctx.drawImage(
      photo,
      0,
      slice * (field - 1) + 4,
      photo.width,
      3,
      0,
      0,
      2048,
      332,
    );
    ctx.drawImage(
      photo,
      0,
      slice * field - 6,
      photo.width,
      2,
      0,
      986,
      2048,
      550,
    );
    ctx.restore();
  }
}

function deckTile(
  g: CanvasRenderingContext2D,
  snow: boolean,
  x: number,
  y: number,
  rand: () => number,
) {
  g.fillStyle = snow ? "#638caf1c" : "#0c12265c";
  g.fillRect(x, y, 96, 2);
  g.fillRect(x, y, 2, 96);
  g.fillStyle = rand() > 0.5 ? "#fff1" : "#06151e15";
  g.fillRect(x + 3, y + 3, 92, 92);
  if (!snow)
    for (const a of [7, 88])
      for (const b of [7, 88]) g.fillRect(x + a, y + b, 3, 3);
}

function baseMarkers(g: CanvasRenderingContext2D, snow: boolean) {
  for (const side of [-1, 1]) {
    g.save();
    g.translate(768, 1056 + side * 840);
    if (side < 0) g.rotate(Math.PI);
    g.fillStyle = side > 0 ? "#1782ad" : "#c34131";
    g.beginPath();
    g.arc(0, 0, 107, 0, 6.29);
    g.fill();
    g.fillStyle = "#e5f3fb";
    g.textAlign = "center";
    g.font = "900 57px Arial";
    g.fillText(side > 0 ? "01" : "02", 0, 17);
    g.font = "900 28px Arial";
    g.fillStyle = snow ? "#3a6685" : "#dce2da";
    g.fillText(fields[field].code, 0, -144);
    for (let j = 0; j < 7; j++) {
      g.save();
      g.translate(-90 + j * 30, -202);
      g.transform(1, 0, -0.45, 1, 0, 0);
      g.fillRect(0, 0, 15, 24);
      g.restore();
    }
    g.restore();
  }
}

export function horizon(
  scene: Scene,
  photos: HTMLImageElement[],
  snow: boolean,
  fire: boolean,
) {
  const sky = CreateSphere(
    "horizon",
    { diameter: 440, segments: 56, sideOrientation: 1 },
    scene,
  );
  const t = new DynamicTexture(
    "horizon",
    { width: 4096, height: 1536 },
    scene,
    true,
  );
  const ctx = t.getContext() as CanvasRenderingContext2D;
  const photo = photos[2],
    slice = photo.height / 3;
  ctx.fillStyle = snow ? "#2866a5" : fire ? "#4c3036" : "#102647";
  ctx.fillRect(0, 0, 4096, 1536);
  horizonAtlas(ctx, photo, slice);
  t.update(false);
  const sm = new StandardMaterial("clouds", scene);
  sm.emissiveTexture = t;
  sm.disableLighting = true;
  sky.material = sm;
  sky.infiniteDistance = true;
  sky.applyFog = false;
  sky.rotation.y = fire ? -0.92 : 0.32;

  return sky;
}

function platformGrid(
  g: CanvasRenderingContext2D,
  snow: boolean,
  rand: () => number,
  city: boolean,
  fire: boolean,
) {
  for (let x = 0; x < 1536; x += 96)
    for (let y = 0; y < 2112; y += 96) {
      deckTile(g, snow, x, y, rand);
    }
  for (let j = 0; j < 112000; j++) {
    g.fillStyle = rand() < 0.5 ? "#06172911" : "#fff2";
    g.fillRect(rand() * 1536, rand() * 2112, rand() * 5, rand() * 2);
  }
  for (const x of [87, 314, 634, 902, 1222, 1449]) {
    g.fillStyle = city ? "#29bceb" : fire ? "#e8af37" : "#6286a8";
    for (let y = 0; y < 2112; y += 66) g.fillRect(x - 2, y, 4, fire ? 56 : 37);
    for (let y = 0; y < 2112; y += 9) g.fillRect(x + 8, y, 10, 2);
  }
  baseMarkers(g, snow);
}

export function ground(
  scene: Scene,
  snow: boolean,
  fire: boolean,
  rand: () => number,
  city: boolean,
  photos: HTMLImageElement[],
) {
  const deck = CreateGround("platform", { width: 64, height: 88 }, scene);
  const base = new DynamicTexture(
    "road",
    { width: 1536, height: 2112 },
    scene,
    true,
  );
  const g = base.getContext() as CanvasRenderingContext2D;
  g.fillStyle = snow ? "#c2d3dc" : fire ? "#544942" : "#233047";
  g.fillRect(0, 0, 1536, 2112);
  platformGrid(g, snow, rand, city, fire);
  g.globalCompositeOperation = "overlay";
  g.globalAlpha = snow ? 0.24 : 0.58;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 6; j++)
      g.drawImage(photos[1], i * 384, j * 384, 384, 384);
  base.update();
  const water = new StandardMaterial("ground finish", scene);
  water.diffuseTexture = base;
  water.specularPower = 72;
  water.specularColor = color(city ? 0x4775af : 0x202122);
  deck.material = water;
  deck.receiveShadows = true;

  return { water, deck };
}
