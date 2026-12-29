import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import type { Gear } from "./match";

import {
  Kit,
  paints,
  black,
  cyan,
  gold,
  dark,
  steel,
  metal,
  white,
} from "./kit";
export { Kit, paints } from "./kit";
export function build(
  part: Gear | "body" | "core",
  paint: number,
  s = 1,
  lite = false,
) {
  const k = new Kit(),
    b = k.box.bind(k),
    c = k.cyl.bind(k),
    light = paints.indexOf(paint) >= 3 ? 0xff6155 : cyan;
  if (part === "body") {
    bodyFrame(b, c, paint, lite, light);
  } else if (part === "tank" || part === "spring" || part === "empty") {
    legFrame(part, b, paint, c, s);
  } else if (part === "jet" || part === "pod") {
    backPack(b, part, c, paint, light);
  } else if (part === "core") {
    powerCore(c, b);
  } else {
    armFrame(c, b, paint, s, lite, k);
    weaponFrame(part, b, s, paint, light, c);
  }
  return k;
}

function bodyFrame(
  b: Kit["box"],
  c: Kit["cyl"],
  paint: number,
  lite: boolean,
  light: number,
) {
  b(0, 1.54, 0, 1.26, 0.48, 0.78, dark, 0.1);
  b(0, 1.64, 0.37, 0.67, 0.43, 0.33, white, 0.09, -0.24);
  c(0, 1.9, 0, 0.48, 0.5, black, "y");
  for (let t of [-1, 1]) {
    b(0.56 * t, 1.65, 0, 0.32, 0.5, 0.91, paint, 0.08, 0, -t * 0.21);
    c(0.35 * t, 2, 0, 0.11, 0.52, metal, "y");
    b(0.59 * t, 2.5, 0, 0.47, 0.82, 1.12, paint, 0.13, 0, t * 0.07);
    c(0.83 * t, 2.5, 0, 0.29, 0.42, steel, "x");
    b(0.5 * t, 2.48, 0.565, 0.35, 0.38, 0.09, black, 0.04);
    if (!lite)
      for (let j = 0; j < 4; j++)
        b(0.5 * t, 2.34 + j * 0.093, 0.62, 0.295, 0.03, 0.045, steel);
    b(0.58 * t, 2.8, 0.28, 0.36, 0.12, 0.59, white, 0.035);
    b(0.41 * t, 3.18, 0, 0.14, 0.32, 0.48, white, 0.04);
    c(0.425 * t, 3.19, 0, 0.089, 0.16, dark, "x");
  }
  b(0, 2.48, 0, 1.34, 0.95, 1.01, dark, 0.18);
  b(0, 2.58, 0.45, 0.79, 0.77, 0.54, paint, 0.15, 0.22);
  b(0, 2.22, 0.57, 0.56, 0.16, 0.1, dark, 0.035);
  b(0, 2.3, 0.702, 0.33, 0.044, 0.04, light);
  b(0, 3.17, 0, 0.81, 0.55, 0.76, white, 0.1);
  b(0, 3.18, 0.312, 0.82, 0.36, 0.27, black, 0.075);
  b(0, 3.2, 0.458, 0.67, 0.091, 0.04, light, 0.015);
  b(0, 3.41, 0.08, 0.79, 0.15, 0.73, paint, 0.055);
  b(0, 3.28, -0.365, 0.55, 0.1, 0.05, black);
  b(0, 3.29, -0.396, 0.4, 0.04, 0.02, light);
  c(0.37, 3.6, -0.23, 0.024, 0.71, black, "y");
  c(0.37, 3.95, -0.23, 0.034, 0.07, paint, "y");
}

function legFrame(
  part: "spring" | "tank" | "empty",
  b: Kit["box"],
  paint: number,
  c: Kit["cyl"],
  s: number,
) {
  if (part === "tank") {
    b(0, -0.66, 0, 0.87, 0.88, 2, black, 0.23);
    b(0, -0.48, 0, 0.88, 0.51, 1.96, paint, 0.13);
    for (let j = -1; j <= 1; j++) {
      c(s * 0.41, -0.82, j * 0.61, 0.27, 0.12, steel, "x");
      c(s * 0.48, -0.82, j * 0.61, 0.13, 0.04, dark, "x");
    }
    for (let j = -5; j <= 5; j++) b(0, -1.11, j * 0.154, 0.9, 0.12, 0.11, dark);
    b(0, -0.08, 0, 0.61, 0.66, 0.88, steel, 0.1);
  } else {
    c(0, 0, 0, 0.26, 0.65, black, "x");
    b(0, -0.32, -0.04, 0.43, 0.66, 0.45, steel, 0.07, 0.15);
    for (const t of [-1, 1]) c(0.14 * t, -0.72, -0.13, 0.072, 0.61, metal, "y");
    b(0, -1, 0.1, 0.72, 0.34, 1.12, dark, 0.08);
    b(0, -1.135, 0.09, 0.73, 0.09, 1.14, black, 0.024);
    if (part !== "empty") {
      b(0, 0.17, 0, 0.59, 0.54, 0.64, white, 0.09, -0.18);
      b(0, -0.56, 0, 0.68, 0.66, 0.69, white, 0.095, 0.15);
      b(0, -0.29, 0.33, 0.62, 0.51, 0.31, paint, 0.09, 0.3);
      b(0, -0.49, -0.36, 0.58, 0.44, 0.21, paint, 0.055, -0.14);
      for (const j of [-1, 1])
        b(0.21 * j, -0.99, -0.379, 0.083, 0.085, 0.042, steel, 0.012);
      b(0, -0.436, -0.463, 0.34, 0.064, 0.016, dark);
      for (const j of [-1, 0, 1])
        b(j * 0.093, -0.286, 0.493, 0.052, 0.145, 0.017, dark, 0, 0, -0.29);
      b(0, -0.56, -0.48, 0.46, 0.08, 0.025, white);
      b(0, -0.94, 0.51, 0.69, 0.26, 0.4, paint, 0.06, 0.2);
      c(s * 0.32, -0.21, 0.01, 0.17, 0.09, black, "x");
      c(s * 0.37, -0.21, 0.01, 0.09, 0.045, metal, "x");
    }
  }
}

function backPack(
  b: Kit["box"],
  part: "jet" | "pod",
  c: Kit["cyl"],
  paint: number,
  light: number,
) {
  b(0, 0, 0, 1.2, 1, 0.53, black, 0.12);
  for (const t of [-1, 1]) {
    const x = t * 0.51;
    if (part === "jet") {
      c(x, -0.13, 0, 0.275, 1.16, steel, "y", 8);
      b(x, 0.13, -0.02, 0.57, 0.91, 0.61, paint, 0.1, -0.1);
      b(x, 0.16, -0.334, 0.39, 0.44, 0.09, dark, 0.035);
      for (let j = 0; j < 4; j++)
        b(
          x,
          0.01 + j * 0.095,
          -0.384,
          0.32,
          0.045,
          0.035,
          j === 3 ? light : metal,
        );
      c(x, -0.51, 0, 0.32, 0.16, black, "y");
      c(x, -0.74, 0, 0.28, 0.32, dark, "y", 10, 0.72);
      c(x, -0.907, 0, 0.22, 0.036, light, "y");
      b(x, -0.11, -0.352, 0.55, 0.067, 0.023, white);
    } else {
      b(x, 0.46, 0, 0.72, 1.02, 0.83, dark, 0.08);
      b(x, 0.79, 0.27, 0.73, 0.74, 1.13, white, 0.08);
      b(x, 0.79, 0.82, 0.66, 0.67, 0.12, black, 0.04);
      for (let a of [-1, 1])
        for (let j of [-1, 1])
          c(x + 0.148 * a, 0.79 + 0.148 * j, 0.89, 0.116, 0.12, paint);
    }
  }
  b(0, 0.02, -0.29, 0.39, 0.77, 0.22, steel, 0.045);
  for (let j = 0; j < 6; j++)
    b(
      0,
      -0.22 + j * 0.091,
      -0.406,
      0.285,
      0.048,
      0.03,
      j === 5 ? light : black,
    );
}

function powerCore(c: Kit["cyl"], b: Kit["box"]) {
  c(0, 0, 0, 0.38, 0.81, gold, "y", 6);
  for (let j of [-1, 1]) {
    c(0, j * 0.34, 0, 0.49, 0.18, dark, "y", 6);
    c(0, j * 0.46, 0, 0.4, 0.08, gold, "y", 6);
  }
  for (let j = 0; j < 6; j++)
    b(
      Math.cos(j * 1.047) * 0.37,
      0,
      Math.sin(j * 1.047) * 0.37,
      0.08,
      0.56,
      0.08,
      white,
    );
}

function armTrim(lite: boolean, b: Kit["box"], c: Kit["cyl"], s: number) {
  if (!lite)
    for (const t of [-1, 1]) {
      b(0, 0.353, 0.53 * t, 0.48, 0.115, 0.03, dark, 0.018);
      for (let j = -2; j < 3; j++)
        b(j * 0.087, 0.355, 0.55 * t, 0.035, 0.076, 0.016, steel, 0, 0, -0.21);
      for (const q of [-1, 1])
        c(q * 0.29, -0.076, 0.531 * t, 0.033, 0.042, metal, "z", 6);
      for (let j = 0; j < 3; j++)
        b(
          (j * 0.083 - 0.09) * s,
          -0.105,
          0.539 * t,
          0.04,
          0.099,
          0.019,
          black,
          0,
          0,
          -0.36,
        );
    }
}

function armFrame(
  c: Kit["cyl"],
  b: Kit["box"],
  paint: number,
  s: number,
  lite: boolean,
  k: Kit,
) {
  c(0, 0, 0, 0.33, 0.66, black, "x");
  b(0, 0.15, 0, 0.96, 0.78, 1.07, paint, 0.14, 0, s * -0.14);
  b(0, 0.15, -0.52, 0.77, 0.15, 0.065, white, 0.014, 0, s * -0.14);
  b(0, 0.15, 0.52, 0.77, 0.15, 0.065, white, 0.014, 0, s * -0.14);
  armTrim(lite, b, c, s);
  b(s * 0.431, 0.155, 0, 0.08, 0.153, 0.96, white, 0.025, 0, s * -0.14);
  b(0, -0.38, 0.01, 0.54, 0.61, 0.6, steel, 0.08);
  c(0, -0.63, 0.12, 0.27, 0.75, black, "x");
  c(s * 0.37, -0.63, 0.12, 0.18, 0.06, metal, "x");
  b(0, -0.6, 0.41, 0.68, 0.64, 0.84, white, 0.09);
  if (!lite)
    for (const t of [-1, 1]) {
      c(0.22 * t, 0.15, -0.556, 0.038, 0.04, steel);
      k.beam(
        new V(0.26 * t, -0.05, -0.35),
        new V(0.26 * t, -0.67, -0.24),
        0.049,
        metal,
      );
    }
}

function shotBarrels(c: Kit["cyl"], b: Kit["box"], paint: number) {
  for (let t of [-1, 1]) {
    c(0.2 * t, -0.6, 1.12, 0.2, 1.22, dark);
    c(0.2 * t, -0.6, 1.74, 0.156, 0.02, black);
  }
  b(0, -0.61, 0.94, 0.86, 0.53, 0.48, paint, 0.09);
}

function rotaryBarrels(c: Kit["cyl"], paint: number) {
  c(0, -0.6, 0.8, 0.46, 0.73, dark);
  c(0, -0.6, 0.87, 0.47, 0.42, paint);
  for (let j = 0; j < 6; j++) {
    const x = 0.26 * Math.cos(j * 1.047),
      y = -0.6 + 0.26 * Math.sin(j * 1.047);
    c(x, y, 1.55, 0.113, 1.22, steel, "z", 8);
    c(x, y, 2.17, 0.084, 0.028, black, "z", 8);
  }
  for (const z of [1.21, 1.91]) {
    c(0, -0.6, z, 0.414, 0.15, black);
    c(0, -0.6, z, 0.429, 0.047, gold);
  }
}

function weaponFrame(
  part: "gat" | "rail" | "shot" | "shield" | "blade" | "pulse",
  b: Kit["box"],
  s: number,
  paint: number,
  light: number,
  c: Kit["cyl"],
) {
  if (part === "shield") {
    b(s * 0.21, -0.48, 0.78, 0.91, 1.53, 0.34, dark, 0.1);
    b(s * 0.21, -0.46, 0.93, 0.84, 1.4, 0.18, paint, 0.08);
    b(s * 0.21, -0.46, 1.04, 0.59, 0.15, 0.055, light, 0.02);
  } else if (part === "blade") {
    b(0, -0.59, 0.93, 0.43, 0.62, 0.34, dark, 0.08);
    b(0, -0.59, 1.89, 0.12, 0.39, 1.85, light, 0.055, -0.12);
    b(0, -0.42, 1.77, 0.16, 0.12, 1.59, metal, 0.035, -0.12);
  } else if (part === "rail") {
    b(0, -0.58, 1.31, 0.55, 0.44, 1.19, black, 0.065);
    for (const t of [-1, 1]) {
      b(0, -0.58 + t * 0.211, 1.86, 0.39, 0.17, 2.32, steel, 0.055);
      b(0, -0.58 + t * 0.118, 1.87, 0.31, 0.045, 2.19, cyan);
      b(0, -0.58 + t * 0.24, 1.07, 0.44, 0.18, 0.86, paint, 0.05);
    }
  } else if (part === "shot") {
    shotBarrels(c, b, paint);
  } else {
    rotaryBarrels(c, paint);
  }
}
