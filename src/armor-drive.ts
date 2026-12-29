import {
  type ArmorTools,
  rubber,
  iron,
  steel,
  rod,
  ivory,
  amber,
  copper,
  TAU,
} from "./armor-tools";
function mantleExhaust(
  tools: ArmorTools,
  a: number,
  copper: number,
  mask: number,
) {
  const { b, c, hose } = tools;
  for (let i = 0; i < 3; i++) {
    const x = a * (0.714 + 0.216 * i);
    c(x, 3.313, -0.404, 0.127, 0.976 - i * 0.15, iron, "y", 18);
    c(x, 3.714 - i * 0.075, -0.404, 0.142, 0.165, copper, "y", 18);
    c(x, 3.809 - i * 0.075, -0.404, 0.117, 0.026, rubber, "y", 18);
  }
  b(1.234 * a, 3.284, 0.02, 0.977, 0.244, 0.85, mask, 0.085, 0.032, 0.179 * a);
  for (let j = 0; j < 4; j++)
    b(
      (1.029 + j * 0.143) * a,
      3.353 + j * 0.029,
      0.458,
      0.064,
      0.185,
      0.026,
      amber,
      0,
      0,
      -0.32 * a,
    );
  hose(
    [
      [0.44 * a, 3.21, -0.294],
      [1.091 * a, 3.941, -0.518],
      [1.598 * a, 3.781, -0.526],
      [1.578 * a, 3.138, -0.331],
    ],
    0.086,
    iron,
    true,
  );
}
export function mantle(tools: ArmorTools) {
  const { b, c, h } = tools;
  const copper = 0xae5527,
    mask = 0x352b2c;
  for (const a of [-1, 1]) {
    h(
      a * 0.594,
      3.025,
      -0.155,
      [
        [-0.249, -0.164],
        [-0.184, 0.566],
        [0.112, 0.856],
        [0.243, 0.786],
        [0.305, -0.273],
      ].map(([x, y]) => [x * a, y]),
      0.554,
      mask,
      0.057,
      -0.28,
    );
    for (let j = 0; j < 4; j++) {
      b(
        a * (0.628 + j * 0.015),
        3.198 + 0.109 * j,
        0.141,
        0.355,
        0.075,
        0.062,
        iron,
        0.011,
        -0.25,
        -a * 0.088,
      );
      b(
        a * (0.628 + j * 0.015),
        3.224 + 0.109 * j,
        0.18,
        0.279,
        0.018,
        0.018,
        0xff6155,
      );
    }
    mantleExhaust(tools, a, copper, mask);
  }
  for (const [radius, z, col] of [
    [0.314, 0.864, iron],
    [0.269, 0.908, copper],
    [0.213, 0.943, rubber],
    [0.172, 0.98, 0xff6155],
    [0.13, 1.014, mask],
    [0.077, 1.044, 0xffdd75],
  ])
    c(0, 2.536, z, radius, 0.078, col, "z", 18);
}
export function piston(tools: ArmorTools) {
  const { c, part } = tools;
  const outer = part === "sleeve";
  c(0, -0.5, 0, outer ? 0.061 : 0.037, 1, outer ? iron : rod, "y", 14);
  if (outer)
    for (const y of [-0.08, -0.744, -0.95])
      c(0, y, 0, 0.071, 0.085, steel, "y", 12);
  c(0, 0, 0, 0.068, 0.148, steel, "x", 12);
}
export function drive(tools: ArmorTools) {
  const { hi, c, s } = tools;
  for (const [r, d, tint] of [
    [0.287, 0.119, rubber],
    [0.24, 0.136, rod],
    [0.217, 0.158, iron],
    [0.15, 0.179, steel],
    [0.083, 0.199, copper],
  ])
    c(0, 0, 0, r, d, tint, "x", hi ? 26 : 12);
  for (let j = 0; j < 9; j++) {
    const t = (j * TAU) / 9;
    c(
      0.091 * s,
      0.182 * Math.sin(t),
      0.182 * Math.cos(t),
      0.026,
      0.021,
      rod,
      "x",
      6,
    );
  }
}
function trackTreads(tools: ArmorTools, a: number) {
  const { paint, lamp, b, s } = tools;
  for (let j = -5; j <= 5; j++)
    b(0, -0.807 + a * 0.323, 0.128 * j, 0.877, 0.097, 0.105, iron);
  b(0, -0.432, 0.638 * a, 0.89, 0.182, 0.733, paint, 0.037, 0.128 * a);
  b(0, -0.381, 0.814 * a, 0.882, 0.055, 0.131, ivory, 0.009, 0.128 * a);
  b(0, -0.465, 1.007 * a, 0.704, 0.117, 0.073, steel, 0.016);
  b(
    0.247 * s,
    -0.45,
    1.052 * a,
    0.148,
    0.052,
    0.033,
    a > 0 ? lamp : 0xff6155,
    0.007,
  );
  for (let i = 0; i < 4; i++)
    b(
      (-0.17 + i * 0.073) * s,
      -0.45,
      1.054 * a,
      0.041,
      0.063,
      0.013,
      amber,
      0,
      0,
      0.39,
    );
}
export function tank(tools: ArmorTools) {
  const { paint, n, b, c, s } = tools;
  c(0, 0.038, 0, 0.247, 0.611, iron, "x", n);
  for (const a of [-1, 1]) {
    c(0.212 * a, -0.193, 0.1, 0.078, 0.499, rod, "y", 14);
    c(0.212 * a, -0.074, 0.1, 0.105, 0.28, steel, "y", 14);
    c(0.212 * a, -0.181, 0.1, 0.111, 0.049, copper, "y", 14);
  }
  b(0, -0.24, 0, 0.545, 0.467, 0.612, steel, 0.098);
  b(0, -0.223, 0.269, 0.501, 0.326, 0.279, ivory, 0.046, 0.36);
  b(0, -0.153, 0.412, 0.264, 0.068, 0.029, iron, 0.009, 0.27);
  b(0, -0.758, 0, 0.751, 0.604, 1.656, rubber, 0.121);
  for (const a of [-1, 1]) {
    c(0, -0.808, a * 0.679, 0.302, 0.762, iron, "x", 22);
    for (const [r, w, tint] of [
      [0.258, 0.835, steel],
      [0.192, 0.856, iron],
      [0.117, 0.887, rod],
      [0.069, 0.914, rubber],
    ])
      c(0, -0.808, a * 0.679, r, w, tint, "x", 16);
    for (let j = 1; j < 8; j++) {
      const t = (j * Math.PI) / 8;
      b(
        0,
        -0.81 + 0.321 * Math.cos(t),
        a * (0.677 + 0.321 * Math.sin(t)),
        0.867,
        0.093,
        0.111,
        iron,
        0.012,
        a * t,
      );
      b(
        0,
        -0.81 + 0.371 * Math.cos(t),
        a * (0.677 + 0.371 * Math.sin(t)),
        0.653,
        0.017,
        0.052,
        steel,
        0,
        a * t,
      );
    }
    trackTreads(tools, a);
  }
  b(0, -0.37, 0, 0.955, 0.195, 0.86, paint, 0.041);
  for (let j = -2; j <= 2; j++)
    b(0.43 * s, -0.409, 0.126 * j, 0.135, 0.17, 0.079, steel, 0.016, 0.245);
}
export function pod(tools: ArmorTools) {
  const { paint, lamp, hi, b, c, hose, bolt, grille } = tools;
  b(0, 0, 0, 1.29, 1.02, 0.587, iron, 0.108);
  b(0, 0.086, -0.327, 0.419, 0.921, 0.17, steel, 0.047);
  grille(0, 0.071, -0.419, 0.34, 0.551, -1);
  for (const a of [-1, 1]) {
    const x = 0.51 * a;
    b(x, 0.188, -0.05, 0.647, 1.135, 0.734, iron, 0.097);
    b(x, 0.827, 0.204, 0.737, 0.743, 1.321, ivory, 0.097, 0.032);
    b(x, 0.805, 0.198, 0.758, 0.779, 0.237, paint, 0.041);
    b(x, 0.812, -0.471, 0.674, 0.655, 0.118, steel, 0.054);
    b(x, 0.812, -0.534, 0.58, 0.583, 0.036, rubber, 0.021);
    b(x, 0.796, 0.833, 0.696, 0.664, 0.117, iron, 0.047);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const X = x + 0.141 * i,
          Y = 0.803 + 0.141 * j;
        c(X, Y, 0.882, 0.122, 0.089, steel, "z", 16);
        c(X, Y, 0.912, 0.094, 0.057, paint, "z", 16, 0.52);
        c(X, Y, -0.565, 0.123, 0.067, rod, "z", 16);
        c(X, Y, -0.583, 0.098, 0.049, rubber, "z", 16);
        c(X, Y, -0.603, 0.066, 0.017, steel, "z", 12);
        c(X, Y, -0.616, 0.048, 0.015, iron, "z", 12);
        bolt(x + 0.285 * i, 0.809 + 0.291 * j, -0.535, 0.017);
      }
    b(x, 0.405, -0.388, 0.593, 0.153, 0.189, paint, 0.025);
    for (let j = 0; j < 4; j++)
      b(x, 0.235 - 0.079 * j, -0.407, 0.439, 0.048, 0.109, steel, 0.006, -0.37);
    b(x, -0.153, -0.43, 0.445, 0.054, 0.061, lamp, 0.013);
    b(0.833 * a, 0.162, -0.192, 0.083, 0.551, 0.454, ivory, 0.019);
    c(x, -0.458, -0.022, 0.254, 0.317, iron, "y", 18);
    for (let i = 0; i < 4; i++)
      c(x, -0.343 - i * 0.074, -0.022, 0.27, 0.028, steel, "y", 18);
    if (hi)
      hose(
        [
          [a * 0.327, -0.157, -0.145],
          [a * 0.314, -0.826, -0.372],
          [a * 0.853, -0.702, -0.496],
          [a * 0.753, 0.096, -0.301],
        ],
        0.047,
        rubber,
        true,
      );
  }
}
