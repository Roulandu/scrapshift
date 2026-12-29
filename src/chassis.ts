import { Kit, paints } from "./model";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
const alloy = 0x516577,
  frame = 0x253748,
  rubber = 0x14202d,
  chrome = 0x99aabd,
  bone = 0xefdfc3,
  lamp = 0x37faff,
  paint = paints[0],
  gold = 0xffa81b;
export type Shell = "monocular" | "ranger" | "bulwark" | "aero";
const TAU = 2 * Math.PI;
function shellTools(k: Kit, model: Shell, s: number) {
  const b = k.box.bind(k),
    h = k.hull.bind(k),
    c = k.cyl.bind(k),
    n = k.level ? 10 : 24;
  const screw = (x: number, y: number, z: number) => {
    if (k.level) return;
    c(x, y, z, 0.026, 0.018, rubber, "z", 10);
    c(x, y, z, 0.017, 0.026, chrome, "z", 6);
  };
  return { k, model, s, b, h, c, n, screw };
}
type ShellTools = ReturnType<typeof shellTools>;
export function moduleShell(k: Kit, model: Shell, s: number) {
  const tools = shellTools(k, model, s);
  if (model === "monocular" || model === "ranger") {
    visorBase(tools);
    if (model === "monocular") monocular(tools);
    else ranger(tools);
  } else if (model === "bulwark") bulwark(tools);
  else aero(tools);
  return k;
}
function visorBase(tools: ShellTools) {
  const { b, h, c, n, screw } = tools;
  c(0, -0.19, 0, 0.217, 0.221, frame, "y", n);
  h(
    0,
    0,
    0,
    [
      [-0.339, -0.061],
      [-0.272, 0.159],
      [-0.139, 0.26],
      [0.165, 0.26],
      [0.31, 0.123],
      [0.339, -0.077],
      [0.148, -0.215],
      [-0.149, -0.215],
    ],
    0.551,
    frame,
    0.041,
    -0.09,
  );
  for (const a of [-1, 1]) {
    c(a * 0.306, -0.01, -0.04, 0.166, 0.131, rubber, "x", n);
    c(a * 0.359, -0.01, -0.04, 0.12, 0.084, alloy, "x", n);
    c(a * 0.404, -0.01, -0.04, 0.084, 0.043, bone, "x", n);
    for (let j = 0; j < 4; j++)
      b(
        0.19 * a,
        0.036 - j * 0.041,
        -0.279,
        0.21,
        0.025,
        0.048,
        j === 0 ? lamp : alloy,
        0,
        0.1,
      );
    b(
      a * 0.293,
      -0.091,
      0.174,
      0.09,
      0.16,
      0.308,
      bone,
      0.022,
      -0.19,
      a * 0.26,
    );
    screw(a * 0.282, -0.078, 0.332);
  }
}
function monocular(tools: ShellTools) {
  const { b, c, n } = tools;
  b(0, 0.21, -0.057, 0.426, 0.129, 0.496, paint, 0.046);
  for (const [r, z, tint] of [
    [0.244, 0.235, rubber],
    [0.216, 0.284, alloy],
    [0.184, 0.316, chrome],
    [0.167, 0.344, frame],
    [0.117, 0.364, lamp],
    [0.077, 0.386, alloy],
    [0.063, 0.407, lamp],
  ])
    c(0, 0.017, z, r, 0.06, tint, "z", n);
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8;
    b(
      0.201 * Math.sin(a),
      0.017 + 0.201 * Math.cos(a),
      0.338,
      0.061,
      0.035,
      0.028,
      frame,
      0.004,
      0,
      -a,
    );
  }
  for (const a of [-1, 1])
    b(0.261 * a, 0.117, 0.177, 0.132, 0.188, 0.202, paint, 0.028, 0, a * 0.33);
  c(-0.298, 0.251, -0.109, 0.024, 0.534, chrome, "y", 9);
  c(-0.298, 0.465, -0.109, 0.039, 0.077, frame, "y", 9);
}
function rangerSides(tools: ShellTools) {
  const { b, h, screw } = tools;
  for (const a of [-1, 1]) {
    b(
      0.151 * a,
      0.014,
      0.287,
      0.318,
      0.099,
      0.154,
      rubber,
      0.012,
      0,
      0.199 * a,
    );
    b(0.151 * a, 0.015, 0.366, 0.249, 0.041, 0.024, lamp, 0.005, 0, 0.199 * a);
    const pts = [
      [0.122, 0.094],
      [0.207, 0.183],
      [0.468, 0.476],
      [0.395, 0.19],
      [0.266, 0.093],
    ].map(([x, y]) => [a * x, y]);
    h(0, 0, 0.262, pts, 0.086, paint, 0.012, -0.1);
    b(a * 0.26, 0.116, 0.307, 0.137, 0.039, 0.049, chrome, 0.006, 0, a * 0.44);
    screw(0.263 * a, 0.103, 0.327);
  }
}
function ranger(tools: ShellTools) {
  const { b, h } = tools;
  h(
    0,
    0.14,
    0,
    [
      [-0.341, -0.045],
      [-0.253, 0.112],
      [0.098, 0.186],
      [0.278, 0.117],
      [0.358, -0.086],
      [0, -0.018],
    ],
    0.64,
    bone,
    0.039,
    -0.164,
  );
  rangerSides(tools);
  h(
    0,
    -0.086,
    0.317,
    [
      [-0.113, 0.031],
      [0, 0.151],
      [0.113, 0.031],
      [0.06, -0.131],
      [0, -0.167],
      [-0.06, -0.131],
    ],
    0.164,
    alloy,
    0.018,
    -0.024,
  );
  for (let i = 0; i < 3; i++)
    b(0, -0.066 - 0.037 * i, 0.409, 0.106 - 0.017 * i, 0.019, 0.023, rubber);
}
function bulwarkFlaps(tools: ShellTools) {
  const { s, b, h, screw } = tools;
  const flap = [
    [-0.311, 0.536],
    [-0.229, 0.722],
    [0.265, 0.784],
    [0.684, 0.492],
    [0.71, 0.359],
    [0.319, 0.582],
  ].map(([x, y]) => [x * s, y]);
  h(0, 0, 0, flap, 1.229, frame, 0.045);
  h(0, 0.039, 0, flap, 1.088, paint, 0.033);
  for (const a of [-1, 1]) {
    h(
      0,
      0,
      0.367 * a,
      [
        [0.52, 0.281],
        [0.667, 0.471],
        [0.766, 0.32],
        [0.749, -0.312],
        [0.591, -0.414],
        [0.47, -0.351],
      ].map(([x, y]) => [x * s, y]),
      0.434,
      bone,
      0.029,
    );
    b(
      0.761 * s,
      0.025,
      0.353 * a,
      0.09,
      0.543,
      0.295,
      frame,
      0.021,
      0,
      -s * 0.121,
    );
    b(0.806 * s, 0.122, 0.356 * a, 0.061, 0.183, 0.233, paint, 0.013);
    for (let j = 0; j < 3; j++)
      b(
        0.68 * s,
        0.014 - 0.081 * j,
        0.589 * a,
        0.107,
        0.042,
        0.044,
        alloy,
        0.006,
        0,
        -s * 0.222,
      );
    screw(0.615 * s, 0.329, 0.591 * a);
  }
}
function bulwark(tools: ShellTools) {
  const { s, b } = tools;
  bulwarkFlaps(tools);
  for (let j = -2; j <= 2; j++)
    b(
      0.12 * s,
      0.796,
      0.119 * j,
      0.377,
      0.046,
      0.065,
      alloy,
      0.008,
      0,
      0.038 * s,
    );
}
function aero(tools: ShellTools) {
  const { k, s, b, h, c, n } = tools;
  for (let j = 0; j < 3; j++) {
    const top = 0.94 - 0.131 * j;
    h(
      0,
      0,
      -0.424 + 0.153 * j,
      [
        [0.07, 0.48],
        [0.216, 0.636],
        [0.743, top],
        [0.588, 0.455],
        [0.412, 0.316],
      ].map(([x, y]) => [x * s, y]),
      0.109,
      j === 1 ? frame : paint,
      0.017,
    );
    b(
      0.405 * s,
      0.69 - 0.068 * j,
      -0.362 + 0.153 * j,
      0.29,
      0.043,
      0.017,
      j === 1 ? lamp : bone,
      0,
      0,
      0.48 * s,
    );
  }
  for (const a of [-1, 1]) {
    const x = s * (0.497 + a * 0.101);
    c(x, 0.343, -0.519, 0.129, 0.51, frame, "z", n);
    c(x, 0.343, -0.774, 0.125, 0.143, alloy, "z", n);
    c(x, 0.343, -0.845, 0.096, 0.022, rubber, "z", n);
    c(x, 0.343, -0.862, 0.067, 0.012, lamp, "z", n);
  }
  k.beam(
    new V(0.311 * s, 0.027, -0.441),
    new V(0.582 * s, 0.522, -0.392),
    0.045,
    chrome,
  );
  b(0.562 * s, 0.302, 0.617, 0.046, 0.202, 0.043, gold, 0.005, 0, 0.27 * s);
}
