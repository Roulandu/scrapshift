import "@babylonjs/core/Meshes/instancedMesh";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";

import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { FresnelParameters } from "@babylonjs/core/Materials/fresnelParameters";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";
import { Kit } from "./model";
import { arena } from "./arena";
import { lettering } from "./finish";
import { distance, p, type Point } from "./arena";
const dark = 0x253748,
  black = 0x14202d,
  light = 0xdce3df,
  metal = 0x99aabd,
  orange = 0xfc5b15,
  steel = 0x516577,
  gold = 0xfbb32b;
export function scuffs(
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
  for (const r of arena) {
    const x = (r.x + 32) * 24,
      y = (44 - r.z) * 24;
    a.strokeStyle = "#f1bf36";
    a.lineWidth = 4;
    a.setLineDash([19, 8]);
    a.strokeRect(
      x - r.w * 12 - 11,
      y - r.d * 12 - 11,
      r.w * 24 + 22,
      r.d * 24 + 22,
    );
    a.setLineDash([]);
    a.shadowColor = "#071525a1";
    a.shadowBlur = 26;
    a.fillStyle = "#263949";
    a.fillRect(x - r.w * 12, y - r.d * 12, r.w * 24, r.d * 24);
    a.shadowBlur = 0;
  }
  for (const s of [-1, 1]) {
    a.save();
    a.translate(768, 1056);
    a.scale(s, s);
    a.fillStyle = "#f4e4c9";
    a.font = "900 44px Arial";
    a.textAlign = "center";
    a.fillText("DOCK  07", 0, 463);
    for (let j = -8; j <= 8; j++) {
      a.save();
      a.translate(j * 21, 486);
      a.transform(1, 0, -0.44, 1, 0, 0);
      a.fillRect(0, 0, 11, 16);
      a.restore();
    }
    a.restore();
  }
}
export function port(
  scene: Scene,
  mat: Material,
  water: StandardMaterial,
  rand: () => number,
) {
  const warning = lettering(scene, "stripe", true);
  const markers = ["C-07", "A-21", "B-05", "D-19"].map((x) =>
    lettering(scene, x),
  );
  const boxLabel = (
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rot: number,
  ) => {
    const q = CreatePlane("stencil", { width: w, height: h }, scene);
    q.material = mat;
    q.rotation.y = rot;
    q.position.set(x, y, z);
    return q;
  };
  const zones = arena.map(({ x, z, w, d, h, kind }, i) => {
    const k = new Kit(),
      b = k.box.bind(k),
      c = k.cyl.bind(k),
      extras = [];
    k.industrial = true;
    const shop = kind === "hangar" || kind === "deck";
    for (const a of [-1, 1]) {
      const zf = z + a * (d / 2 + 0.122),
        side = x + a * (w / 2 + 0.104);
      if (!shop) {
        if (w <= d) {
          for (const u of [-1, 1]) {
            b(
              x + u * w * 0.222,
              h * 0.5,
              zf,
              w * 0.421,
              h - 0.51,
              0.12,
              kind === "blue"
                ? 0x215886
                : kind === "rust"
                  ? 0xca5223
                  : 0xbfcaca,
              0.05,
            );
            for (const q of [-1, 1]) {
              const col = x + u * w * (q > 0 ? 0.36 : 0.09);
              c(col, h / 2, zf + a * 0.12, 0.047, h - 0.45, metal, "y", 8);
              for (let j = 0; j < 4; j++)
                b(
                  col,
                  0.33 + (j * (h - 0.66)) / 3,
                  zf + a * 0.14,
                  0.163,
                  0.095,
                  0.107,
                  dark,
                );
              b(
                col + u * 0.114,
                h * 0.38,
                zf + a * 0.19,
                0.315,
                0.066,
                0.064,
                metal,
              );
            }
            for (let j = 0; j < 4; j++)
              b(
                x + u * w * 0.427,
                0.51 + (j * (h - 1.02)) / 3,
                zf + a * 0.102,
                0.34,
                0.125,
                0.081,
                steel,
              );
          }
          extras.push(
            boxLabel(
              markers[i % 4],
              x - w * 0.224,
              h * 0.758,
              zf + a * 0.075,
              w * 0.192,
              0.391,
              a < 0 ? 0 : Math.PI,
            ),
          );
        } else {
          extras.push(
            boxLabel(
              markers[i % 4],
              x + w * 0.17,
              h * 0.63,
              zf,
              w * 0.23,
              0.7,
              a < 0 ? 0 : Math.PI,
            ),
          );
        }
        for (const u of [-1, 1]) {
          extras.push(
            boxLabel(
              warning,
              x + w * 0.398 * u,
              h * 0.14,
              zf + a * 0.104,
              0.607,
              0.172,
              a < 0 ? 0 : Math.PI,
            ),
          );
          for (let j = 0; j < 4; j++)
            b(
              side,
              h * 0.68 - j * 0.094,
              z + u * d * 0.335,
              0.043,
              0.031,
              d * 0.115,
              light,
            );
        }
      } else {
        for (let j = 0; j < w - 1; j += 0.85) {
          b(x - w * 0.5 + 0.643 + j, h - 1.61, zf, 0.744, 0.61, 0.13, black);
          b(
            x - w * 0.5 + 0.643 + j,
            h - 1.55,
            zf + a * 0.085,
            0.661,
            0.411,
            0.086,
            0x508194,
          );
        }
        for (const t of [-1, 1])
          c(
            x + w * 0.321 + t * 0.351,
            (h - 0.33) / 2,
            zf + 0.211 * a,
            0.042,
            h - 0.18,
            orange,
            "y",
          );
        for (let j = 0; j < h - 0.21; j += 0.338)
          b(x + w * 0.321, j, zf + 0.207 * a, 0.711, 0.04, 0.044, metal);
        for (let j = 0; j < 3; j++)
          c(
            side + a * 0.108,
            0.55 + j * 0.245,
            z,
            0.107,
            d - 0.3,
            j === 2 ? orange : steel,
          );
        b(x - w * 0.242, 1.22, zf, 0.631, 1.31, 0.35, 0xbd3424, 0.066);
        b(x - w * 0.242, 1.44, zf + a * 0.189, 0.406, 0.282, 0.045, light);
        for (let j = 0; j < 11; j++)
          b(x, 1.46 - j * 0.105, zf, 0.92, 0.054, 0.23, dark);
        extras.push(
          boxLabel(
            markers[i % 4],
            x - w * 0.14,
            h - 0.73,
            zf + a * 0.26,
            1.612,
            0.52,
            a < 0 ? 0 : Math.PI,
          ),
        );
      }
    }
    const mesh = k.mesh(mat, "cargo hardware");
    return { pos: p(x, 0, z), mesh, extras };
  });
  const bg = new Kit();
  bg.industrial = true;
  const b = bg.box.bind(bg),
    c = bg.cyl.bind(bg),
    beam = bg.beam.bind(bg);
  const hooks: import("@babylonjs/core/Meshes/mesh").Mesh[] = [];
  for (const [x, z, dir, h] of [
    [-37, 16, 1, 24],
    [39, -18, -1, 28],
    [26, 58, -1, 21],
    [-26, -59, 1, 21],
  ]) {
    const u = x + dir * 20;
    for (const t of [-1, 1]) {
      b(x + dir * 6, h + 3.42, z + t * 1.5, 36, 0.068, 0.064, steel);
      for (let j = -12; j <= 24; j += 1.8)
        b(x + dir * j, h + 3, z + t * 1.5, 0.057, 0.79, 0.057, steel);
      for (let j = 0; j < 14; j++)
        b(
          x - dir * 11 + j * 0.45 * dir,
          h - 1,
          z + t * 2.59,
          0.39,
          0.622,
          0.17,
          black,
        );
      for (let j = 0; j < 4; j++)
        c(
          u,
          h + 0.82 + j * 0.02,
          z + t * (0.46 + j * 0.25),
          0.926,
          0.186,
          steel,
          "z",
          16,
        );
      b(x - dir * 7, h + 3, z + t * 1.74, 3, 1.3, 0.37, light);
      b(x - dir * 7, h + 3, z + t * 1.97, 2.6, 0.62, 0.088, black);
      c(x + dir * (t * 1.8), h / 2, z + t * 1.61, 0.151, h, steel, "y");
    }
    const k = new Kit();
    for (let t of [-1, 1]) k.cyl(0, -4.84, t * 0.72, 0.053, 9.7, black, "y");
    k.box(0, -9.64, 0, 1.31, 1.397, 2.2, orange, 0.19);
    for (let j = 0; j < 5; j++)
      k.box(0, -10.22 + j * 0.273, 0, 1.33, 0.108, 2.22, dark);
    k.hose(
      [
        [0, -10.1, 0],
        [0, -12.2, 0],
        [1.92, -11.99, 0],
        [1.4, -10.78, 0],
      ],
      0.161,
      dark,
    );
    const hook = k.mesh(mat, "crane winch");
    hook.position.set(u, h, z);
    hooks.push(hook);
  }

  for (const t of [-1, 1]) {
    for (let j = 0; j < 43; j++) {
      b((-38 + j * 1.226) * t, 2.41, t * 70.45, 0.8, 0.492, 0.154, black);
      b((-38 + j * 1.226) * t, 4.65, t * 70.45, 0.044, 1.43, 0.071, metal);
    }
    for (let j = 0; j < 12; j++)
      b((-27 + j * 0.91) * t, 14.21, t * 72.92, 0.711, 0.698, 0.26, black);
    for (let j = 0; j < 4; j++) {
      const y = 15.31 + j * 1.95;
      b(-22 * t, y, t * 77, 9 - j * 1.91, 0.174, 1.299, steel);
      beam(
        new V(-22 * t, y + 3, 77 * t),
        new V((-29 + j * 1.4) * t, y - 0.4, t * 77),
        0.043,
        black,
      );
      beam(
        new V(-22 * t, y + 3, 77 * t),
        new V((-15 - j * 1.4) * t, y - 0.4, t * 77),
        0.043,
        black,
      );
    }
    c(-21 * t, 23.5, t * 77, 0.102, 7, black, "y");
    c(-16 * t, 10, 76 * t, 1.51, 7, orange, "y");
    c(-16 * t, 13.7, 76 * t, 1.57, 1.38, dark, "y");
    for (let j = 0; j < 8; j++) {
      const x = (j * 3 - 10) * t;
      b(x, 5.627, t * 77, 2.85, 2.34, 9, j % 3 ? steel : orange, 0.11);
      c(x, 6.72, 77 * t, 0.112, 8, light);
    }
    for (let j = 0; j < 10; j++) {
      const x = (j - 4) * 16 + t * 2,
        h = 8 + rand() * 29;
      c(x, h * 0.5, 107 * t, 1.156, h, steel, "y");
      for (let a = 0; a < 4; a++)
        c(x, h - 1.22 * a, 107 * t, 1.23, 1.19, a % 2 ? light : orange, "y");
    }
    for (let j = -34; j <= 34; j += 5) {
      b(t * 30, 13.17, j, 1.69, 0.622, 0.782, steel);
      beam(new V(t * 30, 13.3, j), new V(t * 30, 14, j + 4.63), 0.1, metal);
    }
    for (let j = 0; j < 6; j++)
      b(
        t * 30,
        12.43,
        -26 + j * 10,
        1.28,
        1.52,
        2.3,
        j % 2 ? orange : light,
        0.09,
      );
  }
  const flags: {
    flag: ReturnType<typeof CreateGround>;
    points: Float32Array | number[];
  }[] = [];
  for (const sign of [-1, 1]) {
    const x = sign * 11,
      z = -sign * 27;
    c(x, 7.7, z, 0.045, 4.6, steel, "y");
    const flag = CreateGround(
      "signal pennant",
      {
        width: 3,
        height: 1.54,
        subdivisionsX: 18,
        subdivisionsY: 1,
        updatable: true,
      },
      scene,
    );
    flag.position.set(x + 1.5, 8.9, z);
    flag.rotation.x = Math.PI / 2;
    const m = new StandardMaterial("signal", scene);
    m.backFaceCulling = false;
    const cloth = new DynamicTexture(
      "woven",
      { width: 512, height: 256 },
      scene,
      true,
    );
    const ctx = cloth.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle = sign > 0 ? "#11557c" : "#a52b1b";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#e9ece6";
    ctx.fillRect(34, 0, 11, 256);
    ctx.fillRect(60, 0, 26, 256);
    ctx.font = "900 180px Arial";
    ctx.fillText(sign > 0 ? "01" : "02", 155, 190);
    for (let j = 0; j < 256; j += 3) {
      ctx.fillStyle = "#08152423";
      ctx.fillRect(0, j, 512, 1);
    }
    cloth.update(false);
    m.diffuseTexture = cloth;
    flag.material = m;
    flags.push({ flag, points: flag.getVerticesData("position")! });
  }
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
  const skyline = bg.mesh(mat, "shipyard detail");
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
  const birdKit = new Kit();
  for (const s of [-1, 1]) {
    birdKit.beam(new V(0, 0, 0), new V(0.53 * s, 0.14, 0.14), 0.038, black);
    birdKit.beam(
      new V(0.53 * s, 0.14, 0.14),
      new V(0.94 * s, 0.023, 0),
      0.025,
      black,
    );
  }
  const master = birdKit.mesh(mat, "gull");
  master.setEnabled(false);
  const birds = Array.from({ length: 11 }, (_, i) =>
    master.createInstance("gull" + i),
  );
  return {
    skyline,
    update(time: number, pos: Point, quality: number) {
      wash.uOffset = time * 0.112;
      wash.vOffset = 0.119 * Math.sin(1.8 * time);
      for (const { flag, points } of flags) {
        for (let i = 0; i < points.length; i += 3) {
          const x = points[i] + 1.5;
          points[i + 1] =
            x * 0.116 * Math.sin(x * 3 - time * 5.7 + points[i + 2] * 0.7);
        }
        flag.updateVerticesData("position", points);
      }
      waves.uOffset = time * 0.043;
      waves.vOffset = time * 0.071;
      for (const z of zones) {
        const enabled = distance(z.pos, pos) < (quality ? 49 : 29);
        z.mesh.setEnabled(enabled);
        for (const e of z.extras) e.setEnabled(enabled);
      }
      hooks.forEach(
        (q, i) => (q.rotation.z = 0.058 * Math.sin(time * 0.87 + i)),
      );
      birds.forEach((q, i) => {
        const a = i * 0.281 + time * 0.107;
        q.position.set(
          34 * Math.cos(a),
          14 + Math.sin(i * 21) * 2,
          54 * Math.sin(a) + 4 * i,
        );
        q.rotation.y = -a;
        q.rotation.z = 0.31 * Math.sin(a * 18);
        q.scaling.y = Math.cos(time * 3.22 + i) * 0.61 + 0.85;
      });
    },
  };
}
