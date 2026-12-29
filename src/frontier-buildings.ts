import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { arena, bridges } from "./arena";
import type { Site } from "./frontier";

function snowFacade(
  site: Site,
  {
    x,
    h,
    z,
    w,
    d,
    f,
    side,
    kind,
  }: {
    x: number;
    h: number;
    z: number;
    w: number;
    d: number;
    f: number;
    side: number;
    kind: string;
  },
) {
  const { rand, b, black, orange, white } = site;
  b(x, h - 0.006, z, w + 0.09, 0.15, d + 0.1, white, 0.059);
  b(x, h * 0.544, f, w * 0.94, 0.288, 0.125, orange);
  for (let j = 0; j < 4; j++)
    b(
      x - w * 0.369 + 0.201 * j,
      h * 0.546,
      f + 0.071 * side,
      0.091,
      0.275,
      0.044,
      black,
      0,
      0,
      0.4,
    );
  if (kind !== "ice")
    b(x, h * 0.727, f, w * 0.866, h * 0.15, 0.11, black, 0.02);
  for (let j = 0; j < 8; j++)
    b(
      x + (rand() - 0.5) * (w - 0.4),
      h + 0.044,
      f - side * 0.185,
      0.45 + rand() * 0.72,
      0.105 + rand() * 0.15,
      0.44,
      white,
      0.05,
      0.03,
    );
}

function kilnFacade(
  site: Site,
  {
    w,
    x,
    h,
    f,
    X,
    z,
    d,
    side,
  }: {
    w: number;
    x: number;
    h: number;
    f: number;
    X: number;
    z: number;
    d: number;
    side: number;
  },
) {
  const { strip, lit, b, c, metal, black, steelTone } = site;
  for (let j = 0; j < Math.floor(w / 0.52); j++)
    b(
      x - w / 2 + 0.29 + j * 0.52,
      h * 0.53,
      f,
      0.116,
      h - 0.74,
      0.136,
      metal,
      0.035,
    );
  for (const y of [0.523, 0.834]) c(X, y, z, 0.151, d, steelTone(y), "z", 10);
  b(x, h * 0.466, f, w * 0.672, h * 0.52, 0.243, black, 0.047);
  for (let j = 0; j < 5; j++)
    strip(lit, f + side * 0.144, h * (0.305 + j * 0.077), w * 0.565, 0.031, x);
}

function cityFacade(
  site: Site,
  {
    x,
    h,
    f,
    w,
    side,
    X,
    z,
  }: {
    x: number;
    h: number;
    f: number;
    w: number;
    side: number;
    X: number;
    z: number;
  },
) {
  const { hot, b, metal, black, white } = site;
  b(x, h * 0.47, f, w * 0.877, h * 0.49, 0.108, black, 0.062);
  for (let j = 0; j < 7; j++)
    b(
      x,
      h * 0.281 + j * 0.173,
      f + side * 0.069,
      w * 0.84,
      0.059,
      0.064,
      metal,
    );
  for (let j = 0; j < 4; j++)
    hot.box(
      X + side * 0.151,
      h * 0.466,
      z + (j - 1.5) * 0.39,
      0.039,
      h * 0.536,
      0.084,
      white,
    );
}

function structureTint(snow: boolean, kind: string, fire: boolean) {
  const color = snow
    ? kind === "ice"
      ? 0x9dcfe4
      : 0xd6e0e2
    : fire
      ? kind === "kiln"
        ? 0x9f4227
        : 0x5d5d62
      : kind === "tower"
        ? 0x34324b
        : 0x34496a;

  return color;
}

function buildingSides(
  site: Site,
  {
    z,
    d,
    x,
    w,
    h,
    idx,
    kind,
  }: {
    z: number;
    d: number;
    x: number;
    w: number;
    h: number;
    idx: number;
    kind: string;
  },
) {
  const { snow, fire, city, strip, lit, hot, b, metal, coal, sign } = site;
  for (const side of [-1, 1]) {
    const f = z + (d * side) / 2,
      X = x + (w * side) / 2;
    for (const a of [-1, 1])
      b(x + (w / 2 - 0.16) * a, h * 0.5, f, 0.33, h, 0.23, coal, 0.05);
    b(X, h * 0.48, z, 0.23, h * 0.92, d * 0.35, coal, 0.073);
    b(X, h * 0.81, z, 0.28, 0.21, d, metal);
    for (const y of [0.24, h - 0.33]) b(x, y, f, w, 0.38, 0.21, coal, 0.034);
    strip(
      idx % 3 || !city ? lit : hot,
      f + side * 0.124,
      h - 0.419,
      w - 0.55,
      0.073,
      x,
    );
    if (snow) {
      snowFacade(site, { x, h, z, w, d, f, side, kind });
    } else if (fire) {
      kilnFacade(site, { w, x, h, f, X, z, d, side });
    } else {
      cityFacade(site, { x, h, f, w, side, X, z });
    }
    if (w > 3.9)
      sign(
        x,
        h * 0.589,
        f + 0.182 * side,
        Math.min(3.68, w * 0.613),
        Math.min(0.922, h * 0.27),
        side,
        city
          ? ["東区 09", "機甲", "NOVA", "零号線"][idx % 4]
          : snow
            ? "RX–" + (idx + 10)
            : "F–" + (idx + 12),
      );
  }
}

export function buildings(site: Site) {
  const { snow, fire, b } = site;
  arena.forEach(({ x, z, w, h, d, kind }, idx) => {
    const color = structureTint(snow, kind, fire);
    b(x, h / 2, z, w, h, d, color, 0.18);
    buildingSides(site, { z, d, x, w, h, idx, kind });
  });
}

export function walkways(site: Site) {
  const { strip, bg, lit, hot, b, metal, coal, black, orange } = site;
  for (const { x, y, z, w, h, d } of bridges) {
    b(x, y - h / 2, z, w, h, d, coal, 0.047);
    // Overhead suspension stays leave the traversable area below the deck clear.
    for (const s of [-1, 1]) {
      const support = new V(33 * Math.sign(x || s), y + 6, z + s * (d / 2 + 2));
      bg.box(
        support.x,
        (y + 6) / 2,
        support.z,
        0.51,
        y + 6,
        0.58,
        metal,
        0.066,
      );
      bg.box(support.x, y + 5.166, support.z, 0.74, 1.557, 0.78, orange, 0.071);
      const end = new V(x + s * w * 0.496, y - 0.09, z + s * d * 0.46);
      bg.beam(support, end, 0.065, black);
      bg.beam(support.add(new V(0, -0.57, 0)), end, 0.046, metal);
    }
    for (const s of [-1, 1]) {
      strip(hot, z + s * d * 0.5, y - 0.24, w, 0.11, x);
      strip(lit, z, y - 0.25, 0.119, d, x + w * 0.5 * s);
      for (let i = 0; i < w; i += 0.65)
        b(x - w * 0.5 + i, y - 0.234, z, 0.112, 0.368, d + 0.07, metal);
    }
  }
}
