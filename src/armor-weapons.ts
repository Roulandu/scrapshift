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
function gatCooling(tools: ArmorTools) {
  const { hi, b, c } = tools;
  if (hi)
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18;
      b(
        0.414 * Math.cos(a),
        0.414 * Math.sin(a),
        0.616,
        0.043,
        0.08,
        0.29,
        i % 3 ? iron : steel,
        0.008,
        0,
        a,
      );
      c(
        0.422 * Math.cos(a),
        0.422 * Math.sin(a),
        0.768,
        0.016,
        0.016,
        rod,
        "z",
        6,
      );
    }
}
function gatBarrels(tools: ArmorTools) {
  const { paint, n, b, c, bolt, s } = tools;
  for (const a of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      b(0.334 * a, 0.143 - i * 0.051, 0.244, 0.048, 0.022, 0.294, steel, 0.007);
    b(0.253 * a, 0.283, 0.45, 0.11, 0.097, 0.553, steel, 0.031, -0.051);
    bolt(0.252 * a, 0.281, 0.728);
  }
  gatCooling(tools);
  for (let j = 0; j < 6; j++)
    c(
      0,
      0,
      0.441 + j * 0.087,
      0.392 + (j % 2) * 0.042,
      0.086,
      j === 3 || j === 4 ? paint : j % 2 ? steel : iron,
      "z",
      n,
    );
  c(0, 0, 0.909, 0.38, 0.067, rod, "z", n);
  c(0.351 * s, 0, 0.306, 0.223, 0.47, steel, "z", n);
  c(0.351 * s, 0, 0.081, 0.198, 0.06, paint, "z", n);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.125,
      x = s * (0.34 + 0.267 * Math.sin(a)),
      y = 0.27 * Math.cos(a);
    c(x, y, 0.331, 0.032, 0.262, 0xba8543, "z", 10);
  }
}
function shieldTrim(tools: ArmorTools) {
  const { b, s } = tools;
  b(
    -s * 0.211,
    -0.086,
    0.949,
    0.169,
    0.179,
    0.317,
    iron,
    0.035,
    -0.32,
    s * 0.51,
  );
  b(-s * 0.118, -0.177, 1.071, 0.245, 0.15, 0.132, steel, 0.022, 0, -s * 0.41);
}
function shieldPlate(tools: ArmorTools) {
  const { n, b, c, h, bolt } = tools;
  for (let j = 0; j < 4; j++)
    c(
      0,
      0,
      0.61 + 0.054 * j,
      0.243 - j * 0.013,
      0.063,
      j % 2 ? rod : iron,
      "z",
      n,
    );
  h(
    0,
    -0.017,
    0.856,
    [
      [-0.237, 0.102],
      [-0.162, 0.213],
      [0.213, 0.142],
      [0.232, -0.18],
      [-0.161, -0.202],
    ],
    0.287,
    steel,
    0.048,
  );
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.118,
      z = 0.984 - Math.abs(x) * 0.336;
    c(x, 0.067, z, 0.086, 0.108, iron, "x", 12);
    b(x, -0.008, z + 0.093, 0.109, 0.226, 0.143, steel, 0.026, -0.17);
    b(x, -0.156, z + 0.037, 0.107, 0.139, 0.207, iron, 0.027, 0.27);
    b(x, 0.058, z + 0.16, 0.081, 0.127, 0.027, rod, 0.006, -0.22);
    bolt(x, 0.072, z + 0.175, 0.015);
  }
  shieldTrim(tools);
}
function railContacts(tools: ArmorTools, a: number) {
  const { b, bolt } = tools;
  for (const side of [-1, 1]) {
    b(0.187 * side, 0.19 * a, 2.23, 0.041, 0.099, 0.541, rod, 0.009);
    b(0.219 * side, 0.176 * a, 2.671, 0.036, 0.114, 0.269, iron, 0.007);
    bolt(0.153 * side, 0.212 * a, 2.901, 0.013);
    for (let j = 0; j < 8; j++) {
      b(
        0.18 * side,
        0.213 * a,
        0.853 + j * 0.156,
        0.04,
        0.109,
        0.082,
        copper,
        0.008,
      );
      b(
        0.101 * side,
        0.331 * a,
        0.782 + j * 0.156,
        0.042,
        0.024,
        0.083,
        iron,
        0.002,
      );
    }
  }
}
function railBarrel(tools: ArmorTools) {
  const { paint, lamp, b } = tools;
  for (let a of [-1, 1]) {
    b(0, 0.197 * a, 1.65, 0.379, 0.19, 2.36, iron, 0.05);
    b(0, 0.102 * a, 1.672, 0.325, 0.044, 2.31, lamp, 0.014);
    for (let j = 0; j < 9; j++)
      b(
        0,
        0.238 * a,
        0.782 + j * 0.156,
        0.44,
        0.185,
        0.102,
        j === 0 || j === 8 ? paint : steel,
        0.027,
      );
    b(0, 0.205 * a, 2.68, 0.429, 0.248, 0.428, ivory, 0.061);
    b(0, 0.21 * a, 2.892, 0.337, 0.159, 0.02, steel, 0.009);
    b(0, 0.205 * a, 2.905, 0.289, 0.084, 0.031, rubber, 0.009);
    b(0, 0.207 * a, 2.925, 0.211, 0.019, 0.012, lamp);
    railContacts(tools, a);
    for (let j = 0; j < 4; j++)
      b(
        0,
        0.331 * a,
        2.531 + 0.068 * j,
        0.282,
        0.018,
        0.041,
        j === 0 ? amber : iron,
        0.004,
      );
    b(0, 0.296 * a, 2.213, 0.286, 0.047, 0.331, paint, 0.019);
    b(0, 0.32 * a, 2.219, 0.14, 0.015, 0.288, steel, 0.005);
  }
}
export function weapon(tools: ArmorTools) {
  const { paint, lamp, n, b, c, bolt, grille, part } = tools;
  b(0, 0, 0.286, 0.632, 0.611, 0.833, iron, 0.091);
  b(0, 0.056, 0.297, 0.663, 0.502, 0.682, ivory, 0.086);
  for (const a of [-1, 1]) {
    c(0.245 * a, 0.17, 0.226, 0.064, 0.652, rod, "z", n);
    bolt(a * 0.231, 0.16, -0.05);
  }
  grille(0, 0.01, -0.139, 0.468, 0.306, -1);
  if (part === "gat") return gatBarrels(tools);
  if (part === "shield") return shieldPlate(tools);
  if (part === "blade") {
    b(0, 0, 0.823, 0.423, 0.668, 0.311, steel, 0.064);
    b(0, 0, 1.86, 0.106, 0.378, 2.06, lamp, 0.05, -0.12);
    b(0, 0.169, 1.752, 0.156, 0.118, 1.77, rod, 0.032, -0.12);
  } else if (part === "rail") railBarrel(tools);
  else {
    for (const a of [-1, 1]) {
      c(a * 0.183, 0, 0.98, 0.177, 1.209, steel, "z", n);
      for (let j = 0; j < 6; j++)
        c(a * 0.183, 0, 1.195 + j * 0.068, 0.191, 0.042, iron, "z", n);
      c(a * 0.183, 0, 1.593, 0.144, 0.027, rubber, "z", n);
    }
    b(0, 0, 0.811, 0.822, 0.535, 0.438, paint, 0.075);
  }
}
