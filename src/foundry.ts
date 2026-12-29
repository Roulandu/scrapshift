import { Kit, paints } from "./model";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
const steel = 0x516577,
  seam = 0x14202d,
  cast = 0x253748,
  polish = 0x99aabd,
  cream = 0xefdfc3,
  brass = 0xc78434;
// Revolve a stepped cross-section without capping the compressor intake.
function lathe(k: Kit, x: number, y: number, profile: number[][], n: number) {
  const at = (r: number, z: number, j: number) =>
    new V(
      x + r * Math.cos((j * Math.PI * 2) / n),
      y + r * Math.sin((j * Math.PI * 2) / n),
      z,
    );
  for (let i = 1; i < profile.length; i++) {
    const [r0, z0] = profile[i - 1],
      [r1, z1, tint] = profile[i];
    for (let j = 0; j < n; j++) {
      const a = at(r0, z0, j),
        b = at(r1, z1, j),
        c = at(r1, z1, j + 1),
        d = at(r0, z0, j + 1);
      const sign = profile[0][1] < 0 ? 1 : -1;
      const origin = at(
        (r0 + r1) * 0.5 + sign * (z1 - z0),
        (z0 + z1) * 0.5 - sign * (r1 - r0),
        j + 0.5,
      );
      k.face([a, b, c, d], tint, origin);
    }
  }
}
function foundryTools(k: Kit, id: number, s: number) {
  const b = k.box.bind(k),
    h = k.hull.bind(k),
    c = k.cyl.bind(k),
    hi = !k.level;
  const paint = paints[id],
    led = id > 2 ? 0xff6155 : 0x37faff;
  const cap = (x: number, y: number, z: number) => {
    if (!hi) return;
    c(x, y, z, 0.021, 0.019, cast, "z", 8);
    c(x, y, z, 0.014, 0.024, polish, "z", 6);
  };
  const panel = (z: number, outline: number[][], depth: number, col: number) =>
    h(
      0,
      0,
      z,
      outline.map(([x, y]) => [x * s, y]),
      depth,
      col,
      0.017,
    );
  return { k, s, b, h, c, hi, paint, led, cap, panel };
}
type FoundryTools = ReturnType<typeof foundryTools>;
export function foundry(k: Kit, part: string, id: number, s: number) {
  const tools = foundryTools(k, id, s);
  if (part === "jet") return jet(tools);
  if (part === "fan") return fan(tools);
  if (part === "cowl") return cowl(tools);
  if (part === "face") return face(tools);
  if (part === "spine") return spine(tools);
  if (part === "gat") gat(tools);
}
function compressor(tools: FoundryTools, x: number) {
  const { k, b, hi, paint, led } = tools;
  lathe(
    k,
    x,
    0.07,
    [
      [0.341, -0.387],
      [0.343, -0.462, cast],
      [0.313, -0.504, steel],
      [0.304, -0.517, polish],
      [0.298, -0.522, cast],
      [0.269, -0.53, steel],
      [0.257, -0.54, polish],
      [0.245, -0.54, cast],
      [0.238, -0.491, seam],
    ],
    hi ? 42 : 16,
  );
  for (let j = 0; j < 12; j++) {
    const r = ((j + 0.5) * Math.PI) / 6;
    const tab = (
      rad: number,
      z: number,
      w: number,
      t: number,
      d: number,
      col: number,
    ) =>
      b(
        x + rad * Math.cos(r),
        0.07 + rad * Math.sin(r),
        z,
        w,
        t,
        d,
        col,
        0,
        0,
        r,
      );
    tab(0.304, -0.509, 0.047, 0.094, 0.029, j % 3 ? cast : paint);
    if (j % 3 === 0) tab(0.306, -0.526, 0.038, 0.051, 0.012, cream);
    if (hi) tab(0.265, -0.537, 0.014, 0.059, 0.011, j % 3 ? steel : led);
  }
}
function wing(tools: FoundryTools, side: number, x: number) {
  const { b, h, led, cap } = tools;
  const wing = [
    [-0.29, 0.386],
    [-0.23, 0.744],
    [-0.061, 0.803],
    [0.245, 0.74],
    [0.34, 0.49],
    [0.272, 0.37],
    [0.18, 0.455],
    [-0.122, 0.48],
  ].map(([a, b]) => [a * side, b]);
  h(x, 0, -0.504, wing, 0.15, steel, 0.017);
  h(x, 0, -0.54, wing, 0.113, cream, 0.019);
  h(
    x,
    0,
    -0.595,
    [
      [-0.201, 0.555],
      [-0.133, 0.708],
      [0.153, 0.692],
      [0.215, 0.528],
    ].map(([a, b]) => [a * side, b]),
    0.018,
    seam,
    0.004,
  );
  for (let j = 0; j < 4; j++)
    b(
      x,
      0.56 + 0.038 * j,
      -0.612,
      0.298 - j * 0.009,
      0.017,
      0.034,
      j === 0 ? led : steel,
      0.003,
      -0.25,
    );
  cap(x + side * 0.24, 0.535, -0.603);
  cap(x - side * 0.19, 0.692, -0.603);
}
function wingTrim(tools: FoundryTools, side: number, x: number) {
  const { b, hi } = tools;
  for (let j = 0; j < 4; j++)
    b(
      x + side * 0.278,
      -0.318 - j * 0.054,
      -0.312,
      0.104,
      0.024,
      0.087,
      j === 1 ? brass : steel,
      0.005,
      0.21,
      -side * 0.26,
    );
  if (hi)
    for (const sign of [-1, 1])
      b(
        side * 0.086,
        0.24 * sign,
        -0.51,
        0.033,
        0.145,
        0.042,
        polish,
        0.005,
        0,
        -sign * side * 0.13,
      );
}
function jet(tools: FoundryTools) {
  const { b, h, led } = tools;
  for (const side of [-1, 1]) {
    const x = 0.511 * side;
    compressor(tools, x);
    wing(tools, side, x);
    wingTrim(tools, side, x);
  }
  h(
    0,
    0,
    -0.517,
    [
      [-0.112, 0.42],
      [0.112, 0.42],
      [0.152, 0.328],
      [0.078, 0.18],
      [-0.078, 0.18],
      [-0.152, 0.328],
    ],
    0.109,
    cast,
    0.016,
  );
  for (let j = 0; j < 3; j++)
    b(0, 0.255 + j * 0.047, -0.58, 0.108 + j * 0.023, 0.023, 0.015, led);
}
function fan(tools: FoundryTools) {
  const { k, c, led } = tools;
  for (let i = 0; i < 13; i++) {
    const a = (i * 2 * Math.PI) / 13;
    const path = (r: number, t: number, z: number) =>
      new V(r * Math.cos(t + a), r * Math.sin(t + a), z);
    const blade = [
      path(0.056, 0, -0.018),
      path(0.135, 0.12, -0.037),
      path(0.232, 0.44, -0.033),
      path(0.229, 0.726, 0.001),
      path(0.128, 0.46, 0.009),
      path(0.059, 0.32, 0.014),
    ];
    for (let j = 1; j < 5; j++)
      k.face(
        [blade[0], blade[j], blade[j + 1]],
        j <= 2 ? polish : steel,
        new V(0, 0, 1),
      );
    k.face(
      [
        blade[0],
        blade[1],
        blade[2],
        path(0.231, 0.406, -0.044),
        path(0.136, 0.082, -0.047),
      ],
      cast,
      new V(0, 0, 1),
    );
  }
  c(0, 0, -0.035, 0.092, 0.057, cast, "z", 20, 0.84);
  c(0, 0, -0.069, 0.068, 0.021, polish, "z", 16);
  c(0, 0, -0.086, 0.052, 0.018, led, "z", 12);
  c(0, 0, -0.099, 0.025, 0.02, steel, "z", 6);
}
function cheekPanel(tools: FoundryTools, side: number) {
  const { s, b, paint, cap, panel } = tools;
  const cheek = [
    [0.33, 0.624],
    [0.533, 0.552],
    [0.733, 0.348],
    [0.792, -0.017],
    [0.621, -0.282],
    [0.458, -0.314],
    [0.556, -0.06],
    [0.46, 0.338],
  ];
  panel(side * 0.517, cheek, 0.228, seam);
  panel(side * 0.565, cheek, 0.168, paint);
  panel(
    side * 0.651,
    [
      [0.597, 0.443],
      [0.718, 0.349],
      [0.769, 0.041],
      [0.671, 0.04],
    ],
    0.025,
    cream,
  );
  b(
    0.641 * s,
    -0.103,
    0.657 * side,
    0.122,
    0.067,
    0.021,
    cast,
    0.009,
    0,
    -s * 0.43,
  );
  cap(0.648 * s, -0.094, 0.676 * side);
}
function panelTrim(tools: FoundryTools, side: number) {
  const { s, b, hi, paint, cap, panel } = tools;
  panel(
    side * 0.469,
    [
      [-0.365, 0.483],
      [-0.271, 0.68],
      [0.182, 0.744],
      [0.464, 0.633],
      [0.262, 0.541],
      [-0.196, 0.539],
    ],
    0.23,
    paint,
  );
  if (hi) {
    for (let j = 0; j < 4; j++)
      b(
        (-0.199 + j * 0.054) * s,
        0.62 + j * 0.006,
        side * 0.59,
        0.034,
        0.056,
        0.026,
        cast,
        0.003,
        0,
        0.11 * s,
      );
    cap(0.272 * s, 0.639, 0.59 * side);
  }
}
function cowl(tools: FoundryTools) {
  const { s, b } = tools;
  for (const side of [-1, 1]) {
    cheekPanel(tools, side);
    panelTrim(tools, side);
  }
  b(-0.116 * s, 0.641, 0, 0.123, 0.148, 0.918, steel, 0.026, 0, 0.098 * s);
  for (const j of [-1, 1])
    b(
      -0.094 * s,
      0.723,
      j * 0.366,
      0.143,
      0.033,
      0.158,
      brass,
      0.008,
      0,
      0.098 * s,
    );
  b(0.706 * s, 0.186, 0, 0.09, 0.439, 0.713, cast, 0.024, 0, 0.183 * s);
  for (let i = 0; i < 6; i++)
    b(
      0.76 * s,
      0.167,
      -0.289 + i * 0.116,
      0.038,
      0.323,
      0.049,
      i === 5 ? brass : steel,
      0.007,
      0.086,
      0.19 * s,
    );
}
function face(tools: FoundryTools) {
  const { b, h, c, led } = tools;
  b(0, 0.004, 0.458, 0.333, 0.032, 0.014, led, 0.004);
  b(0, -0.024, 0.459, 0.26, 0.012, 0.009, led);
  for (const a of [-1, 1]) {
    h(
      0,
      0,
      0.37,
      [
        [0.293, 0.052],
        [0.254, 0.156],
        [0.112, 0.203],
        [0.039, 0.147],
        [0.151, 0.127],
        [0.236, 0.059],
      ].map(([u, v]) => [a * u, v]),
      0.107,
      cream,
      0.011,
    );
    c(a * 0.178, -0.056, 0.433, 0.021, 0.023, brass, "z", 9);
    c(a * 0.178, -0.056, 0.451, 0.014, 0.019, led, "z", 9);
  }
}
function spineRibs(tools: FoundryTools, a: number) {
  const { b, cap } = tools;
  for (let j = 0; j < 3; j++)
    b(
      a * (0.422 + 0.048 * j),
      2.893 - 0.007 * j,
      0.789,
      0.025,
      0.044,
      0.014,
      brass,
      0,
      0,
      -0.44 * a,
    );
  cap(a * 0.739, 2.854, 0.761);
  for (let j = 0; j < 4; j++)
    b(
      0.583 * a,
      2.51 + j * 0.072,
      0.839,
      0.409,
      0.009,
      0.011,
      polish,
      0,
      0.12,
      a * 0.046,
    );
}
function spine(tools: FoundryTools) {
  const { b, h, paint } = tools;
  for (const a of [-1, 1]) {
    h(
      0,
      0,
      0.677,
      [
        [0.238, 2.84],
        [0.347, 2.989],
        [0.735, 2.949],
        [0.876, 2.806],
        [0.718, 2.776],
        [0.461, 2.821],
      ].map(([x, y]) => [x * a, y]),
      0.166,
      paint,
      0.022,
    );
    b(a * 0.471, 2.885, 0.776, 0.164, 0.067, 0.021, cast, 0.006, 0, -a * 0.14);
    spineRibs(tools, a);
  }
}
function gat(tools: FoundryTools) {
  const { k, b, hi, paint } = tools;
  lathe(
    k,
    0,
    0,
    [
      [0.467, 0.57],
      [0.471, 0.728, cast],
      [0.458, 0.802, paint],
      [0.426, 0.824, polish],
      [0.392, 0.824, steel],
      [0.384, 0.779, seam],
    ],
    hi ? 36 : 16,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    b(
      0.462 * Math.cos(a),
      0.462 * Math.sin(a),
      0.723,
      0.029,
      0.114,
      0.149,
      i % 4 === 0 ? brass : steel,
      0.006,
      0,
      a,
    );
  }
}
