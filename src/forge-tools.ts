import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import { Kit, paints } from "./model";
export const seal = 0x14202d,
  steel = 0x516577,
  chrome = 0x99aabd,
  cast = 0x253748,
  bone = 0xefdfc3,
  brass = 0xbf813f;

function castShell(k: Kit) {
  function shell(col: number, ...rows: number[][]) {
    const rings = rows.map(([y, x, z, w, d, q = 0.21]) => {
      const a = w / 2,
        f = d / 2,
        t = Math.min(w, d) * q;
      return [
        [-a + t, -f],
        [a - t, -f],
        [a, -f + t],
        [a, f - t],
        [a - t, f],
        [-a + t, f],
        [-a, f - t],
        [-a, -f + t],
      ].map(([u, v]) => new V(x + u, y, z + v));
    });
    const center = rings
      .flat()
      .reduce((a, b) => a.addInPlace(b), V.Zero())
      .scaleInPlace(1 / (8 * rows.length));
    k.solid(center, rings, col);
  }
  return shell;
}
function makeStrut(k: Kit, hi: boolean) {
  function strut(
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    r: number,
  ) {
    const a = new V(x, y, z),
      d = new V(X - x, Y - y, Z - z),
      u = d.normalizeToNew(),
      v = V.Cross(u, V.Forward()).normalize(),
      w = V.Cross(v, u);
    for (const [start, stop, R, col] of [
      [0, 1, r * 0.69, chrome],
      [0, 0.47, r, cast],
      [0.06, 0.36, r * 1.04, steel],
      [0.44, 0.51, r * 1.12, chrome],
      [0.83, 1, r * 1.09, steel],
    ]) {
      k.solid(
        a.add(d.scale((start + stop) / 2)),
        [start, stop].map((t) =>
          Array.from({ length: hi ? 12 : 6 }, (_, i) => {
            const angle = (i * Math.PI) / (hi ? 6 : 3);
            return a
              .add(d.scale(t))
              .add(v.scale(R * Math.sin(angle)))
              .add(w.scale(R * Math.cos(angle)));
          }),
        ),
        col,
      );
    }
  }
  return strut;
}
export function forgeTools(k: Kit, id: number, s: number, hi: boolean) {
  const paint = paints[id],
    light = id > 2 ? 0xff6155 : 0x37faff,
    n = hi ? 24 : 10;
  const b = k.box.bind(k),
    c = k.cyl.bind(k),
    h = k.hull.bind(k),
    tube = k.hose.bind(k);
  const rivet = (x: number, y: number, z: number, r = 0.022) => {
    if (!hi) return;
    c(x, y, z, r * 1.44, 0.017, seal, "z", 12);
    c(x, y, z, r, 0.027, chrome, "z", 6);
    c(x, y, z, r * 0.51, 0.029, cast, "z", 6);
  };
  function bearing(x: number, y: number, z: number, r: number) {
    for (const [a, l, t] of [
      [1, 1.74, seal],
      [0.93, 1.91, steel],
      [0.73, 2, cast],
      [0.54, 2.09, chrome],
      [0.4, 2.13, steel],
      [0.2, 2.18, seal],
    ])
      c(x, y, z, r * a, r * l, t, "x", n);
    if (hi)
      for (let i = 0; i < 10; i++)
        c(
          x,
          y + Math.sin(i * 0.628) * r * 0.81,
          z + Math.cos(i * 0.628) * r * 0.81,
          0.016,
          r * 1.97,
          chrome,
          "x",
          6,
        );
  }
  return {
    k,
    paint,
    light,
    n,
    b,
    c,
    h,
    tube,
    rivet,
    bearing,
    shell: castShell(k),
    strut: makeStrut(k, hi),
    s,
    hi,
  };
}
export type ForgeTools = ReturnType<typeof forgeTools>;
