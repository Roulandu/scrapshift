import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Vector3 as V } from "@babylonjs/core/Maths/math.vector";
import type { Material } from "@babylonjs/core/Materials/material";
export const black = 0x14202d,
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
    const tile = this.panelTile(color);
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
    this.paintChips(color, r, l, top, bottom, v, normal, center);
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

  private panelTile(color: number) {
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

    return tile;
  }

  private paintChips(
    color: number,
    r: number,
    l: number,
    top: number,
    bottom: number,
    v: V[],
    normal: V,
    center: V,
  ) {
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
}
