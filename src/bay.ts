import type { View } from "./render";
import { Kit } from "./model";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
// Maintenance bay. Fixtures have their own unlit meshes, all steelwork shares one draw call.
export function serviceBay(v: View) {
  const root = new TransformNode("drydock 07", v.scene),
    k = new Kit(),
    blue = new Kit(),
    amber = new Kit(),
    white = new Kit();
  k.industrial = true;
  blue.industrial = amber.industrial = white.industrial = true;
  const b = k.box.bind(k),
    c = k.cyl.bind(k),
    cool = 0x91d9ff,
    orange = 0xf47521,
    ink = 0x091421,
    iron = 0x1d2d3a,
    alloy = 0x395369;
  b(0, -0.194, 0, 36, 0.34, 28, iron);
  b(0, 4.25, 7.7, 36, 10, 0.5, ink);
  b(0, 8.58, 1, 31, 0.4, 26, ink);
  // Inset servicing pit and concentric rotating platform.
  turntable(iron, alloy, ink, c, k, amber, orange, blue, cool);
  bayLighting(b, iron, alloy, ink, white, blue, cool, amber, orange);
  servicePlatforms(b, ink, alloy, iron, amber, orange, k, white, c);
  for (const [kit, mat] of [
    [k, v.mat],
    [blue, v.glow(cool)],
    [amber, v.glow(orange)],
    [white, v.glow(0xeaf6ff)],
  ] as const) {
    kit.mesh(mat, "bay").parent = root;
  }
  sectorSign(v, root);
  return root;
}

function turntable(
  iron: number,
  alloy: number,
  ink: number,
  c: Kit["cyl"],
  k: Kit,
  amber: Kit,
  orange: number,
  blue: Kit,
  cool: number,
) {
  for (const [r, y, tint] of [
    [3.94, -0.054, iron],
    [3.54, -0.049, alloy],
    [3.49, -0.045, ink],
    [3.1, -0.04, alloy],
    [3.055, -0.035, iron],
    [2.6, -0.032, ink],
    [2.44, -0.03, alloy],
    [2.417, -0.027, iron],
  ]) {
    c(0, y, 0, r, 0.072, tint, "y", 128);
  }
  for (let j = 0; j < 128; j++) {
    const a = (j * Math.PI) / 64,
      x = Math.sin(a),
      z = Math.cos(a);
    const mark = (
      p: Kit,
      r: number,
      l: number,
      w: number,
      col: number,
      height = 0.016,
    ) =>
      p.beam(
        new V(x * (r - l), height, z * (r - l)),
        new V(x * r, height, z * r),
        w,
        col,
      );
    mark(k, 3.44, 0.276, 0.043, j % 4 ? iron : alloy);
    if (!(j % 4)) mark(k, 2.54, 0.132, 0.013, alloy);
    if (j % 32 < 7) mark(amber, 2.97, 0.026, 0.018, orange);
    if (j % 16 < 9) {
      const p = (t: number) =>
        new V(Math.sin(t) * 3.075, 0.007, Math.cos(t) * 3.075);
      blue.beam(p(a), p(a + Math.PI / 64), 0.009, cool);
    }
    if (j % 8 === 0) c(2.711 * x, 0.014, 2.711 * z, 0.056, 0.022, ink, "y", 8);
  }
}

function bayLighting(
  b: Kit["box"],
  iron: number,
  alloy: number,
  ink: number,
  white: Kit,
  blue: Kit,
  cool: number,
  amber: Kit,
  orange: number,
) {
  for (let j = -4; j <= 4; j++) {
    const x = j * 3.4;
    b(x, 3.2, 7.18, 3.29, 6.51, 0.48, iron, 0.084);
    for (let r = 0; r < 16; r++)
      b(
        x,
        r * 0.369 + 0.15,
        6.89,
        3.236,
        0.331,
        0.109,
        r % 3 ? iron : 0x253c50,
        0.024,
      );
    for (let i = 0; i < 5; i++)
      b(x - 1.583 + i * 0.083, 3, 6.664, 0.067, 6.42, 0.32, alloy, 0.018);
    b(x, 5.19, 6.526, 2.39, 0.47, 0.57, ink, 0.062);
    white.box(x, 5.1, 6.22, 1.985, 0.145, 0.12, 0xfff1cf);
    b(x, 0.43, 6.29, 2.745, 0.813, 0.715, iron, 0.076);
    for (let i = 0; i < 6; i++)
      b(x - 0.882 + i * 0.359, 0.43, 5.879, 0.277, 0.64, 0.114, ink, 0.022);
    for (const d of [-1, 1]) {
      blue.box(x + d * 1.13, 2.051, 6.705, 0.054, 2.58, 0.22, cool);
      amber.box(x + d * 0.94, 0.627, 5.786, 0.121, 0.046, 0.053, orange);
    }
  }
}

function servicePlatforms(
  b: Kit["box"],
  ink: number,
  alloy: number,
  iron: number,
  amber: Kit,
  orange: number,
  k: Kit,
  white: Kit,
  c: Kit["cyl"],
) {
  for (const s of [-1, 1]) {
    const x = s * 4.524;
    for (const z of [1.4, 4.68]) {
      b(x, 3.306, z, 0.887, 7.9, 1.17, ink, 0.083);
      for (const a of [-1, 1])
        b(x + a * 0.399, 3.358, z, 0.156, 6.87, 1.591, alloy, 0.029);
      for (let i = 0; i < 9; i++) {
        b(x, i * 0.772 + 0.4, z - 0.62, 0.565, 0.71, 0.295, iron, 0.042);
        b(x, i * 0.772 + 0.4, z - 0.772, 0.311, 0.516, 0.124, ink);
        if (i % 3 < 2)
          amber.box(x, i * 0.772 + 0.4, z - 0.851, 0.101, 0.513, 0.083, orange);
      }
      k.beam(new V(x, 3.72, z), new V(x - s * 2.683, 6.824, z), 0.145, alloy);
      white.beam(
        new V(x - 0.16 * s, 3.896, z - 0.193),
        new V(x - s * 2.31, 6.383, z - 0.193),
        0.032,
        0xe3f4ff,
      );
      for (let j = 0; j < 4; j++)
        c(x + s * (0.683 + 0.17 * j), 3.82, z, 0.079, 8.444, alloy, "y", 12);
    }
    for (let j = 0; j < 7; j++) {
      const x = s * (3.35 + j * 1.13);
      b(x, 3.16, 4.46, 0.079, 0.948, 0.079, orange);
      b(x, 2.58, 4.88, 1.124, 0.362, 0.98, alloy, 0.042);
      if (j % 2 === 0) white.box(x, 2.321, 4.68, 0.673, 0.034, 0.173, 0xdaefff);
    }
    for (const y of [3.24, 3.64])
      b(6.685 * s, y, 4.46, 6.732, 0.049, 0.056, orange);
    for (let j = 0; j < 7; j++) {
      const z = 4.27 - j * 1.36;
      b(0, 6.918, z, 15, 0.469, 0.27, iron);
      for (const x of [-2.3, 2.3])
        white.box(x, 6.631, z, 2.67, 0.074, 0.197, 0xd0f2ff);
    }
    for (let j = 0; j < 3; j++)
      k.hose(
        [
          [s * 3.42, 6.6, 3 + j * 0.14],
          [s * 3.21, 3.43, 3],
          [s * 2.25, 4.1 + j * 0.41, 3],
          [s * 1.803, 6.9, 3],
        ],
        0.04,
        ink,
      );
  }
}

function sectorSign(v: View, root: TransformNode) {
  const sign = CreatePlane("sector", { width: 3.602, height: 1.79 }, v.scene);
  const tex = new DynamicTexture(
      "bay signage",
      { width: 1024, height: 512 },
      v.scene,
      true,
    ),
    ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "#97adbd";
  ctx.font = "900 380px Arial";
  ctx.textAlign = "center";
  ctx.fillText("07", 512, 372);
  ctx.fillStyle = "#fd993f";
  ctx.font = "bold 44px Arial";
  ctx.fillText("D R Y   D O C K    /    M A I N T E N A N C E", 512, 455, 850);
  tex.hasAlpha = true;
  tex.update();
  const m = new StandardMaterial("lettering", v.scene);
  m.emissiveTexture = tex;
  m.opacityTexture = tex;
  m.useAlphaFromDiffuseTexture = true;
  m.disableLighting = true;
  sign.material = m;
  sign.position.set(3.36, 4.146, 6.144);
  sign.parent = root;
}
