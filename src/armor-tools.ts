import { Kit, paints } from "./model";
import type { Component } from "./armor";
export const rubber = 0x14202d,
  iron = 0x253748,
  steel = 0x516577,
  rod = 0x99aabd,
  ivory = 0xf1dfc0,
  amber = 0xffae19,
  copper = 0xb47a41;
export const TAU = Math.PI * 2;

function boltBuilder(k: Kit, hi: boolean) {
  const c = k.cyl.bind(k);
  const bolt = (x: number, y: number, z: number, r = 0.026) => {
    if (!hi) return;
    c(x, y, z, r * 1.46, 0.024, rubber, "z", 14);
    c(x, y, z, r, 0.031, rod, "z", 6);
    c(x, y, z, r * 0.52, 0.035, iron, "z", 6);
  };
  return bolt;
}
function wheelBuilder(k: Kit, n: number, hi: boolean) {
  const c = k.cyl.bind(k);
  const wheel = (x: number, y: number, z: number, r: number) => {
    for (const [scale, w, col] of [
      [1, 1.9, rubber],
      [0.84, 2, steel],
      [0.62, 2.04, iron],
      [0.35, 2.08, rod],
    ])
      c(x, y, z, r * scale, r * w, col, "x", n);
    if (hi)
      for (let i = 0; i < 8; i++)
        c(
          x,
          y + r * 0.72 * Math.cos((i * TAU) / 8),
          z + r * 0.72 * Math.sin((i * TAU) / 8),
          0.018,
          r * 2.03,
          rubber,
          "x",
          6,
        );
  };
  return wheel;
}
export function armorTools(
  part: Component,
  id: number,
  s: number,
  lod: number,
) {
  const k = new Kit();
  k.level = lod;
  const paint = paints[id],
    lamp = id > 2 ? 0xff6155 : 0x37faff,
    hi = lod === 0,
    n = hi ? 40 : 10;
  const b = k.box.bind(k),
    c = k.cyl.bind(k),
    h = k.hull.bind(k),
    hose = k.hose.bind(k);
  const bolt = boltBuilder(k, hi);
  const grille = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    t: number,
  ) => {
    b(x, y, z, w, d, 0.061, rubber, 0.025);
    const rows = hi ? 8 : 4;
    for (let j = 0; j < rows; j++)
      b(
        x,
        y + d * ((j + 0.5) / rows - 0.5) * 0.88,
        z + t * 0.037,
        w * 0.89,
        (d * 0.42) / rows,
        0.042,
        steel,
        0,
        t * 0.32,
      );
  };
  return {
    k,
    part,
    s,
    paint,
    lamp,
    hi,
    n,
    b,
    c,
    h,
    hose,
    bolt,
    grille,
    wheel: wheelBuilder(k, n, hi),
  };
}
export type ArmorTools = ReturnType<typeof armorTools>;
