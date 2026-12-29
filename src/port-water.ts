import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { FresnelParameters } from "@babylonjs/core/Materials/fresnelParameters";
import type { Scene } from "@babylonjs/core/scene";

export function seaFoam(scene: Scene, rand: () => number) {
  const wash = new DynamicTexture("surf", 512, scene, true);
  const w = wash.getContext() as CanvasRenderingContext2D;
  for (let j = 0; j < 16000; j++) {
    const v = rand(),
      y = 256 + (rand() - 0.5) * 426 * v;
    w.fillStyle = "rgba(193,246,255," + 0.24 * (1 - v) + ")";
    w.fillRect(rand() * 512, y, rand() * 12, rand() * 7);
  }
  wash.hasAlpha = true;
  wash.uScale = 10;
  wash.update();
  const foam = new StandardMaterial("shore foam", scene);
  foam.diffuseTexture = wash;
  foam.useAlphaFromDiffuseTexture = true;
  foam.disableDepthWrite = true;
  for (const sign of [-1, 1])
    for (const side of [true, false]) {
      const strip = CreateGround(
        "sea spray",
        { width: side ? 88 : 64, height: 4.1 },
        scene,
      );
      strip.position.set(side ? sign * 32.4 : 0, -2.14, side ? 0 : 44.4 * sign);
      strip.rotation.y = side ? Math.PI / 2 : 0;
      strip.material = foam;
    }

  return wash;
}

export function waveTexture(
  scene: Scene,
  rand: () => number,
  water: StandardMaterial,
) {
  const waves = new DynamicTexture("swell", 256, scene, true),
    ctx = waves.getContext() as CanvasRenderingContext2D;
  const data = ctx.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const x = ((i % 256) * Math.PI) / 128,
      y = (Math.floor(i / 256) * Math.PI) / 128;
    data.data.set(
      [
        128 + 24 * Math.sin(6 * x + Math.sin(21 * y)) + rand() * 9,
        128 + 42 * Math.cos(13 * y + 2 * Math.sin(5 * x)) + rand() * 15,
        245,
        255,
      ],
      i * 4,
    );
  }
  ctx.putImageData(data, 0, 0);
  waves.update();
  waves.uScale = waves.vScale = 26;
  waves.level = 0.81;
  water.bumpTexture = waves;
  const fresnel = (water.reflectionFresnelParameters = new FresnelParameters());
  fresnel.bias = 0.28;
  fresnel.power = 3;
  water.specularPower = 128;

  return waves;
}

export function abrasions(
  a: CanvasRenderingContext2D,
  rand: () => number,
  wet: CanvasRenderingContext2D,
) {
  for (const x of [247, 491, 1050, 1311]) {
    a.fillStyle = "#344553";
    a.fillRect(x, 0, 12, 2112);
    for (let i = 0; i < 2112; i += 5) {
      a.fillStyle = "#98a5ab";
      a.fillRect(x, i, 12, 1.6);
    }
  }
  for (let j = 0; j < 34; j++) {
    a.save();
    a.translate(rand() * 1536, rand() * 2112);
    a.rotate((rand() - 0.5) * 1.9);
    for (const t of [-1, 1]) {
      a.fillStyle = "#0c172b22";
      a.fillRect(t * 41, 0, 14, 206);
      for (let i = 0; i < 40; i++) {
        a.fillStyle = "#13222f20";
        a.fillRect(t * 41, i * 5, 14, 1.5);
      }
    }
    a.restore();
  }
  for (let i = 0; i < 58; i++) {
    const x = rand() * 1536,
      y = rand() * 2112;
    a.beginPath();
    wet.beginPath();
    for (let k = 0; k < 36; k++) {
      const ang = (k * Math.PI) / 18,
        r = 0.6 + rand() * 0.42,
        u = x + Math.cos(ang) * r * 63,
        v = y + Math.sin(ang) * r * 28;
      a.lineTo(u, v);
      wet.lineTo(u, v);
    }
    wet.fillStyle = i % 2 ? "#ff565a" : "#ff1939";
    wet.fill();
    a.fillStyle = i % 2 ? "#0d172a38" : "#4b768251";
    a.fill();
  }
}
