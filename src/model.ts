import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Gear } from "./match";

const black = 0x14202d,
  dark = 0x253748,
  steel = 0x516577,
  metal = 0x99aabd,
  white = 0xede7d7,
  gold = 0xffb728,
  cyan = 0x37faff;
export const paints = [
  0xff6517, 0x147ecd, 0x338fbd, 0xda3640, 0xdb3048, 0xb42136,
];
// Flat shaded chamfered plates. Each rigid assembly is a single indexed mesh.
export class Kit {
  uv: number[] = [];
  tan: number[] = [];
  industrial = false;
  private chipSeed = 27183;
  private wear() {
    this.chipSeed = (Math.imul(1664525, this.chipSeed) + 1013904223) >>> 0;
    return this.chipSeed / 4294967296;
  }
  level = 1;
  xyz: number[] = [];
  rgb: number[] = [];
  n: number[] = [];
  indices: number[] = [];
  face(v: V[], color: number, center: V) {
    const a = v[0],
      normal = V.Cross(v[1].subtract(a), v[2].subtract(a)).normalize();
    if (V.Dot(normal, a.subtract(center)) < 0) {
      v.reverse();
      normal.scaleInPlace(-1);
    }
    const j = this.xyz.length / 3;
    const T = V.Cross(
      Math.abs(normal.y) > 0.96 ? V.Forward() : V.Up(),
      normal,
    ).normalize();
    const B = V.Cross(normal, T);
    const us = v.map((u) => V.Dot(T, u)),
      vs = v.map((u) => V.Dot(B, u));
    const l = Math.min(...us),
      r = Math.max(...us),
      bottom = Math.min(...vs),
      top = Math.max(...vs);
    const tile =
      color === cyan || color === 0xff6155 || color === 0xffdd75
        ? 7
        : color === metal
          ? 4
          : color === black
            ? 5
            : color === steel ||
                color === dark ||
                color === 0x516578 ||
                color === 0x223849
              ? 1
              : this.industrial
                ? 2
                : 0;
    const full = Math.max(r - l, top - bottom) > (this.industrial ? 1.5 : 0.18);
    const uvscale = full ? 0.984 : 0.52,
      margin = (1 - uvscale) * 0.5;
    let q = 0;
    for (const u of v) {
      const x = (us[q] - l) / (r - l || 1),
        y = (vs[q] - bottom) / (top - bottom || 1);
      this.uv.push(
        ((tile % 4) + margin + x * uvscale) / 4,
        ((tile >> 2) + margin + y * uvscale) / 2,
      );
      this.tan.push(T.x, T.y, T.z, 1);
      q++;
      this.xyz.push(u.x, u.y, u.z);
      this.n.push(normal.x, normal.y, normal.z);
      const lin = (a: number) => Math.pow(a, 1.89);
      this.rgb.push(
        lin((color >> 16) / 255),
        lin(((color >> 8) & 255) / 255),
        lin((color & 255) / 255),
        1,
      );
    }
    for (let k = 2; k < v.length; k++) this.indices.push(j, j + k, j + k - 1);
    // Cut irregular bare-metal slivers into the actual boundaries of the painted panels.
    const trim = color === 0xefdfc3 || color === 0xf1dfc0 || color === white;
    if (
      !this.industrial &&
      this.level === 0 &&
      (trim || color === paints[0]) &&
      Math.min(r - l, top - bottom) > 0.086
    ) {
      const mid = v
        .reduce((sum, x) => sum.addInPlace(x), V.Zero())
        .scaleInPlace(1 / v.length);
      for (let i = 0; i < v.length; i++) {
        const start = v[i],
          end = v[(i + 1) % v.length],
          edge = end.subtract(start),
          len = edge.length();
        if (len < 0.132) continue;
        const inward = V.Cross(normal, edge).normalize();
        if (V.Dot(mid.subtract(start), inward) < 0) inward.scaleInPlace(-1);
        for (
          let t = this.wear() * 0.14;
          t < 0.97;
          t += 0.11 + this.wear() * 0.31
        ) {
          const span = Math.min(
            0.99 - t,
            (0.007 + 0.099 * this.wear() ** 2) / len,
          );
          const origin = start.add(edge.scale(t)).add(normal.scale(0.0011));
          const tip = (along: number, across: number) =>
            origin.add(edge.scale(span * along)).add(inward.scale(across));
          const h = 0.002 + 0.012 * this.wear() ** 3;
          this.face(
            [tip(0, 0.0002), tip(0.23, h), tip(0.61, h * 0.49), tip(1, 0.0001)],
            trim ? 0x9baaac : 0x9aaabd,
            center,
          );
        }
      }
    }
  }
  solid(c: V, rings: V[][], color: number) {
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i],
        b = rings[i + 1];
      for (let j = 0; j < a.length; j++) {
        const k = (j + 1) % a.length;
        this.face([a[j], a[k], b[k], b[j]], color, c);
      }
    }
    this.face([...rings[0]], color, c);
    this.face([...rings.at(-1)!], color, c);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    bev = 0,
    tilt = 0,
    roll = 0,
  ) {
    const c = new V(x, y, z),
      b = Math.min(bev, w * 0.29, h * 0.29, d * 0.29);
    const section = (depth: number, q: number) => {
      const a = w / 2 - q,
        f = h / 2 - q,
        k = b * 0.72;
      return (
        b
          ? [
              [-a + k, -f],
              [a - k, -f],
              [a, -f + k],
              [a, f - k],
              [a - k, f],
              [-a + k, f],
              [-a, f - k],
              [-a, -f + k],
            ]
          : [
              [-a, -f],
              [a, -f],
              [a, f],
              [-a, f],
            ]
      ).map(([u, v]) => {
        const xx = u * Math.cos(roll) - v * Math.sin(roll),
          yy = v * Math.cos(roll) + u * Math.sin(roll);
        return new V(
          x + xx,
          y + yy * Math.cos(tilt) - depth * Math.sin(tilt),
          z + depth * Math.cos(tilt) + yy * Math.sin(tilt),
        );
      });
    };
    this.solid(
      c,
      b
        ? [
            section(-d / 2, b * 0.65),
            section(-d / 2 + b, 0),
            section(d / 2 - b, 0),
            section(d / 2, b * 0.65),
          ]
        : [section(-d / 2, 0), section(d / 2, 0)],
      color,
    );
  }
  cyl(
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    col: number,
    axis = "z",
    n = 10,
    ratio = 1,
  ) {
    const start = this.xyz.length;
    const c = new V(x, y, z);
    this.solid(
      c,
      [-1, 1].map((s) =>
        Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) * 2 * Math.PI) / n,
            u = Math.cos(a) * r * (s > 0 ? ratio : 1),
            v = Math.sin(a) * r * (s > 0 ? ratio : 1),
            f = (s * d) / 2;
          return c.add(
            axis === "z"
              ? new V(u, v, f)
              : axis === "y"
                ? new V(u, f, v)
                : new V(f, u, v),
          );
        }),
      ),
      col,
    );
    if (!this.industrial && n >= 10)
      for (let i = start; i < start + 12 * n; i += 3) {
        const u = new V(
          this.xyz[i] - x,
          this.xyz[i + 1] - y,
          this.xyz[i + 2] - z,
        );
        if (axis === "y") u.y = (r * (1 - ratio)) / d;
        else if (axis === "x") u.x = (r * (1 - ratio)) / d;
        else u.z = (r * (1 - ratio)) / d;
        u.normalize();
        this.n[i] = u.x;
        this.n[i + 1] = u.y;
        this.n[i + 2] = u.z;
      }
  }
  beam(a: V, b: V, r: number, color: number) {
    const u = b.subtract(a).normalize(),
      v = V.Cross(u, Math.abs(u.y) > 0.95 ? V.Right() : V.Up())
        .normalize()
        .scale(r),
      w = V.Cross(u, v);
    this.solid(
      V.Center(a, b),
      [a, b].map((c) => [
        c.add(v).add(w),
        c.add(v).subtract(w),
        c.subtract(v).subtract(w),
        c.subtract(v).add(w),
      ]),
      color,
    );
  }
  hull(
    x: number,
    y: number,
    z: number,
    outline: number[][],
    depth: number,
    col: number,
    bevel = 0.03,
    lean = 0,
  ) {
    const c = new V(x, y, z);
    const section = (t: number, f: number) =>
      outline.map(([a, b]) => new V(x + a * f, y + b * f + lean * t, z + t));
    const h = depth * 0.5,
      cut = Math.min(h * 0.6, bevel);
    this.solid(
      c,
      [
        section(-h, 0.86),
        section(-h + cut, 1),
        section(h - cut, 1),
        section(h, 0.86),
      ],
      col,
    );
  }
  hose(points: number[][], radius: number, col: number, corrugated = false) {
    const v = points.map((t) => new V(...t)),
      n = this.level === 0 ? 36 : 14,
      sides = this.level === 0 ? 12 : 7;
    const path = (t: number) => {
      const s = 1 - t;
      return v[0]
        .scale(s * s * s)
        .add(v[1].scale(3 * s * s * t))
        .add(v[2].scale(3 * s * t * t))
        .add(v[3].scale(t * t * t));
    };
    let prev: V[] | undefined,
      axis = V.Forward();
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = path(t),
        dir = path(t + 0.001)
          .subtract(path(t - 0.001))
          .normalize();
      if (Math.abs(V.Dot(axis, dir)) > 0.99) axis = V.Up();
      const u = V.Cross(dir, axis).normalize();
      axis = V.Cross(u, dir).normalize();
      const ring = Array.from({ length: sides }, (_, j) => {
        const f = (j * Math.PI * 2) / sides;
        return c
          .add(
            axis.scale(Math.cos(f) * radius * (corrugated && i % 2 ? 0.89 : 1)),
          )
          .add(
            u.scale(Math.sin(f) * radius * (corrugated && i % 2 ? 0.89 : 1)),
          );
      });
      if (prev)
        for (let j = 0; j < sides; j++) {
          const h = (j + 1) % sides;
          this.face(
            [prev[j], prev[h], ring[h], ring[j]],
            i % 2 && corrugated ? dark : col,
            c,
          );
        }
      prev = ring;
    }
  }
  mesh(mat: Material, name = "plate") {
    const m = new Mesh(name, mat.getScene()),
      v = new VertexData();
    // Templates outlive a round. Retain compact GPU-width buffers, not growable JS arrays.
    v.positions = Float32Array.from(this.xyz);
    v.indices =
      this.xyz.length / 3 > 65535
        ? Uint32Array.from(this.indices)
        : Uint16Array.from(this.indices);
    v.normals = Float32Array.from(this.n);
    v.colors = Float32Array.from(this.rgb);
    v.uvs = Float32Array.from(this.uv);
    v.tangents = Float32Array.from(this.tan);
    v.applyToMesh(m);
    m.material = mat;
    m.receiveShadows = true;
    m.isPickable = false;
    return m;
  }
}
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
  } else if (part === "tank" || part === "spring" || part === "empty") {
    if (part === "tank") {
      b(0, -0.66, 0, 0.87, 0.88, 2, black, 0.23);
      b(0, -0.48, 0, 0.88, 0.51, 1.96, paint, 0.13);
      for (let j = -1; j <= 1; j++) {
        c(s * 0.41, -0.82, j * 0.61, 0.27, 0.12, steel, "x");
        c(s * 0.48, -0.82, j * 0.61, 0.13, 0.04, dark, "x");
      }
      for (let j = -5; j <= 5; j++)
        b(0, -1.11, j * 0.154, 0.9, 0.12, 0.11, dark);
      b(0, -0.08, 0, 0.61, 0.66, 0.88, steel, 0.1);
    } else {
      c(0, 0, 0, 0.26, 0.65, black, "x");
      b(0, -0.32, -0.04, 0.43, 0.66, 0.45, steel, 0.07, 0.15);
      for (const t of [-1, 1])
        c(0.14 * t, -0.72, -0.13, 0.072, 0.61, metal, "y");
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
  } else if (part === "jet" || part === "pod") {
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
  } else if (part === "core") {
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
  } else {
    c(0, 0, 0, 0.33, 0.66, black, "x");
    b(0, 0.15, 0, 0.96, 0.78, 1.07, paint, 0.14, 0, s * -0.14);
    b(0, 0.15, -0.52, 0.77, 0.15, 0.065, white, 0.014, 0, s * -0.14);
    b(0, 0.15, 0.52, 0.77, 0.15, 0.065, white, 0.014, 0, s * -0.14);
    if (!lite)
      for (const t of [-1, 1]) {
        b(0, 0.353, 0.53 * t, 0.48, 0.115, 0.03, dark, 0.018);
        for (let j = -2; j < 3; j++)
          b(
            j * 0.087,
            0.355,
            0.55 * t,
            0.035,
            0.076,
            0.016,
            steel,
            0,
            0,
            -0.21,
          );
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
      for (let t of [-1, 1]) {
        c(0.2 * t, -0.6, 1.12, 0.2, 1.22, dark);
        c(0.2 * t, -0.6, 1.74, 0.156, 0.02, black);
      }
      b(0, -0.61, 0.94, 0.86, 0.53, 0.48, paint, 0.09);
    } else {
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
  }
  return k;
}
