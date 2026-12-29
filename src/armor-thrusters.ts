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
function jetHousing(tools: ArmorTools, a: number) {
  const { b, h } = tools;
  h(
    0.541 * a,
    0.459,
    -0.243,
    [
      [-0.296, -0.165],
      [-0.201, 0.275],
      [0.148, 0.35],
      [0.307, 0.146],
      [0.266, -0.237],
    ].map(([x, y]) => [x * a, y]),
    0.493,
    iron,
    0.041,
  );
  b(
    0.549 * a,
    0.621,
    -0.321,
    0.511,
    0.247,
    0.448,
    ivory,
    0.057,
    0.3,
    0.097 * a,
  );
  for (let i = 0; i < 5; i++)
    b(
      0.533 * a,
      0.534 + i * 0.036,
      -0.558 + i * 0.012,
      0.341,
      0.021,
      0.059,
      steel,
      0,
      0.31,
    );
}
function turbines(tools: ArmorTools) {
  const { paint, lamp, n, b, c, hose, bolt } = tools;
  for (const a of [-1, 1]) {
    const x = a * 0.511;
    c(x, -0.09, 0, 0.29, 1.17, steel, "y", n);
    for (let j = 0; j < 8; j++)
      c(x, -0.637 + j * 0.056, 0, 0.31, 0.03, j % 2 ? rod : iron, "y", n);
    b(x, 0.114, 0, 0.616, 0.881, 0.659, paint, 0.103, -0.087);
    b(x, 0.49, -0.152, 0.597, 0.203, 0.537, ivory, 0.052, -0.103);
    c(x, 0.07, -0.347, 0.309, 0.165, rubber, "z", n);
    c(x, 0.07, -0.413, 0.282, 0.082, rod, "z", n);
    c(x, 0.07, -0.46, 0.253, 0.033, iron, "z", n);
    c(x, 0.07, -0.478, 0.231, 0.014, rubber, "z", n);
    c(x, -0.742, 0, 0.302, 0.258, iron, "y", n, 0.84);
    c(x, -0.884, 0, 0.303, 0.079, rod, "y", n);
    c(x, -0.927, 0, 0.241, 0.039, lamp, "y", n);
    b(x, -0.258, -0.337, 0.406, 0.087, 0.073, ivory, 0.013);
    for (let i = 0; i < 4; i++)
      bolt(
        x + Math.sin(i * 1.57 + 0.785) * 0.308,
        0.07 + Math.cos(i * 1.57 + 0.785) * 0.306,
        -0.4,
        0.021,
      );
    hose(
      [
        [x, 0.437, -0.21],
        [a * 0.177, 0.859, -0.23],
        [a * 0.154, 0.589, -0.578],
        [a * 0.114, 0.325, -0.397],
      ],
      0.04,
      rubber,
      true,
    );
    for (let j = 0; j < 2; j++)
      hose(
        [
          [a * (0.111 + j * 0.058), -0.303, -0.38],
          [a * 0.218, -0.792, -0.622],
          [a * 0.66, -0.761, -0.497],
          [a * 0.719, -0.392, -0.151],
        ],
        0.038,
        j ? copper : rubber,
        true,
      );
  }
}
function jetPipes(tools: ArmorTools) {
  const { hi, b, hose, bolt } = tools;
  if (hi)
    for (const a of [-1, 1]) {
      for (let j = 0; j < 16; j++) {
        const f = (j * TAU) / 16;
        bolt(
          a * 0.511 + Math.cos(f) * 0.271,
          0.07 + Math.sin(f) * 0.271,
          -0.463,
          0.011,
        );
      }
      for (let j = 0; j < 3; j++)
        hose(
          [
            [a * 0.84, 0.08 + j * 0.068, 0.04],
            [a * 1.071, 0.11, -0.422],
            [a * 0.959, -0.43, -0.393],
            [a * 0.79, -0.5, -0.021],
          ],
          0.034,
          j === 1 ? copper : rubber,
          true,
        );
      for (let j = 0; j < 7; j++)
        b(
          0.151 * a,
          0.26 - j * 0.081,
          -0.492,
          0.027,
          0.04,
          0.018,
          j < 2 ? amber : steel,
        );
    }
}
export function jet(tools: ArmorTools) {
  const { paint, lamp, b, c, grille } = tools;
  for (const a of [-1, 1]) {
    jetHousing(tools, a);
    b(
      0.806 * a,
      0.424,
      -0.215,
      0.135,
      0.558,
      0.417,
      paint,
      0.026,
      -0.165,
      0.196 * a,
    );
    c(0.689 * a, 0.932, -0.228, 0.018, a > 0 ? 0.89 : 0.65, iron, "y", 10);
    c(0.689 * a, 0.783, -0.228, 0.051, 0.296, steel, "y", 10);
    for (let j = 0; j < 4; j++)
      c(0.689 * a, 0.884 + j * 0.025, -0.228, 0.056, 0.007, rod, "y", 10);
    for (let j = 0; j < 3; j++)
      b(
        0.511 * a,
        -0.332 - j * 0.081,
        -0.338,
        0.393 - j * 0.031,
        0.044,
        0.109,
        steel,
        0.008,
        -0.26,
      );
    b(0.506 * a, -0.257, -0.384, 0.309, 0.034, 0.034, lamp);
  }
  b(0, 0, 0, 1.26, 1.01, 0.452, iron, 0.088);
  b(0, 0.012, -0.293, 0.383, 0.819, 0.327, steel, 0.057);
  grille(0, 0.089, -0.455, 0.294, 0.449, -1);
  turbines(tools);
  jetPipes(tools);
}
export function rotor(tools: ArmorTools) {
  const { hi, n, b, c } = tools;
  for (let j = 0; j < 6; j++) {
    const x = 0.244 * Math.cos((j * TAU) / 6),
      y = 0.244 * Math.sin((j * TAU) / 6);
    c(x, y, 0.668, 0.11, 1.396, steel, "z", n);
    c(x, y, 1.324, 0.117, 0.183, steel, "z", n);
    c(x, y, 1.406, 0.116, 0.025, rod, "z", n, 0.91);
    c(x, y, 1.419, 0.101, 0.014, steel, "z", n);
    if (hi)
      for (const z of [0.45, 0.517, 0.953, 1.258, 1.292])
        c(x, y, z, 0.114, 0.021, rod, "z", 24);
    c(x, y, 1.425, 0.086, 0.012, rubber, "z", n);
    c(x, y, 1.432, 0.067, 0.009, 0x06090a, "z", n);
    if (hi)
      for (let i = 0; i < 7; i++)
        c(x, y, 0.212 + i * 0.042, 0.122, 0.021, iron, "z", 18);
  }
  for (const f of [0.16, 1.091]) {
    c(0, 0, f, 0.381, 0.149, iron, "z", n);
    c(0, 0, f, 0.393, 0.136, steel, "z", n);
    for (const a of [-1, 1]) c(0, 0, f + 0.068 * a, 0.406, 0.021, rod, "z", n);
    for (let j = 0; j < 18; j++) {
      const u = (j * TAU) / 18;
      c(
        0.366 * Math.cos(u),
        0.366 * Math.sin(u),
        f,
        0.018,
        0.169,
        iron,
        "z",
        6,
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      b(
        0.388 * Math.cos(a),
        0.388 * Math.sin(a),
        f,
        0.035,
        0.142,
        0.111,
        i % 3 ? iron : amber,
        0,
        0,
        a,
      );
    }
  }
}
export function lock(tools: ArmorTools) {
  const { b } = tools;
  b(0, 0, 0, 0.126, 0.205, 0.284, steel, 0.031);
  b(0, 0.065, 0, 0.158, 0.067, 0.229, amber, 0.015);
}
export function lid(tools: ArmorTools) {
  const { paint, b } = tools;
  b(0, 0, 0, 0.69, 0.668, 0.066, paint, 0.027);
  for (let j = -1; j <= 1; j++)
    b(0, j * 0.129, 0.044, 0.475, 0.044, 0.038, iron);
}
export function mag(tools: ArmorTools) {
  const { b } = tools;
  b(0, 0, 0, 0.32, 0.423, 0.713, steel, 0.048);
  for (let j = 0; j < 6; j++)
    b(0, 0, -0.245 + j * 0.085, 0.341, 0.45, 0.045, iron);
}
export function vent(tools: ArmorTools) {
  const { b } = tools;
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10;
    b(
      0.289 * Math.cos(a),
      0,
      0.289 * Math.sin(a),
      0.074,
      0.289,
      0.066,
      steel,
      0.016,
    );
  }
}
