export type Point = { x: number; y: number; z: number };
export const p = (x = 0, y = 0, z = 0): Point => ({ x, y, z });
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));
export const delta = (a: Point, b: Point) => p(b.x - a.x, b.y - a.y, b.z - a.z);
export const length = (a: Point) => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.z - a.z);
export function unit(a: Point) {
  const n = length(a) || 1;
  return p(a.x / n, a.y / n, a.z / n);
}
export function along(a: Point, d: Point, t: number) {
  return p(a.x + d.x * t, a.y + d.y * t, a.z + d.z * t);
}
export function offset(a: Point, yaw: number, x: number, y: number, z: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return p(a.x + c * x + s * z, a.y + y, a.z + c * z - s * x);
}
export const base = (t: number) => p(0, 0, t ? 35 : -35);
export const arena: {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: string;
}[] = [];
type Block = [number, number, number, number, number, string];
const blocks: Block[][] = [
  [
    [0, 15.8, 9.6, 4.7, 3.2, "blast"],
    [10, 25, 10, 3.6, 4, "rust"],
    [-12, 27, 5, 5.5, 9, "hangar"],
    [-8.7, 16, 3.8, 3.6, 6, "blue"],
    [12, 10, 9, 3.6, 4, "blue"],
    [22, 20, 5, 3.6, 10, "white"],
    [-21, 12, 11, 4.6, 7, "deck"],
    [8, -2, 4, 2.3, 6, "case"],
    [25, 0, 5, 3.6, 9, "rust"],
    [-19, 34, 7, 2.3, 4, "case"],
    [19, 35, 8, 3.6, 4, "blue"],
  ],
  [
    [10, 29, 5, 3.1, 6, "lab"],
    [-14, 31, 8, 4, 4, "ice"],
    [-6, 19, 9, 3.3, 6, "ice"],
    [17, 16, 6, 5.1, 15, "lab"],
    [25, 29, 5, 3, 6, "ice"],
    [7, 8, 6, 4.2, 6, "relay"],
    [-25, 10, 8, 2.4, 6, "ice"],
    [-12, 1, 4, 3.8, 8, "lab"],
    [25, 0, 6, 4, 5, "relay"],
  ],
  [
    [-9, 31, 4, 3.4, 8, "kiln"],
    [13, 26, 11, 4.6, 6, "mill"],
    [24, 34, 5, 3.2, 6, "kiln"],
    [-21, 23, 8, 3.8, 6, "mill"],
    [-6, 15, 5, 4.1, 12, "mill"],
    [5, 21, 5, 2.3, 4, "kiln"],
    [10, 10, 11, 2.6, 4, "mill"],
    [-21, 8, 6, 4.3, 10, "kiln"],
    [10, 0, 5, 4.2, 6, "kiln"],
    [27, 15, 4, 3.2, 5, "mill"],
  ],
  [
    [-14, 34, 9, 4.7, 6, "tower"],
    [11, 31, 6, 2.6, 5, "bunker"],
    [-3, 23, 12, 4.3, 4, "tower"],
    [21, 22, 6, 5.3, 16, "tower"],
    [-15, 14, 5, 3.1, 11, "bunker"],
    [-26, 19, 5, 3.1, 8, "bunker"],
    [9, 12, 4, 3.3, 12, "bunker"],
    [-4, 8, 5, 2.3, 4, "tower"],
    [24, 4, 7, 4.4, 6, "tower"],
  ],
];
export let field = 0;
export const bridges: {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  y: number;
}[] = [];
export const pads: Point[] = [];
export const sectors: Point[] = [];
// A server may interleave matches across maps. Restore immutable geometry and
// precomputed paths synchronously before advancing each map's simulation.
const maps = new Map<number, () => void>();
export function selectField(index: number) {
  const restore = maps.get(index);
  if (restore) {
    field = index;
    restore();
    return;
  }
  field = index;
  arena.length =
    bridges.length =
    verts.length =
    edges.length =
    pads.length =
    sectors.length =
      0;
  sectors.push(p());
  populateField(index);
  rebuild();
  function remember<T>(a: T[]) {
    const copy = [...a];
    return () => {
      a.length = 0;
      a.push(...copy);
    };
  }
  const jobs = [
    remember(arena),
    remember(bridges),
    remember(pads),
    remember(sectors),
    remember(verts),
    remember(edges),
  ];
  maps.set(index, () => {
    for (const job of jobs) job();
  });
}
export function platform(x: number, z: number, r = 0) {
  return bridges.find(
    (b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
  );
}
export function floor(x: number, z: number, r = 0, y = 0) {
  let h = 0;
  for (const b of arena)
    if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)
      h = Math.max(h, b.h);
  const bridge = platform(x, z, r);
  return bridge && y >= bridge.y - 0.01 ? bridge.y : h;
}
// Slab intersection. The direction can be a unit vector or an entire segment.
export function boxRay(
  o: Point,
  v: Point,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  let lo = 0,
    hi = Infinity;
  for (const i of [0, 1, 2]) {
    const t = i === 0 ? o.x - x : i === 1 ? o.y - y : o.z - z;
    const a = i === 0 ? v.x : i === 1 ? v.y : v.z;
    const r = (i === 0 ? w : i === 1 ? h : d) / 2;
    if (Math.abs(a) < 1e-8) {
      if (Math.abs(t) > r) return Infinity;
      continue;
    }
    const u = (-r - t) / a,
      b = (r - t) / a;
    lo = Math.max(lo, Math.min(u, b));
    hi = Math.min(hi, Math.max(u, b));
    if (lo > hi) return Infinity;
  }
  return lo;
}
export function wall(o: Point, v: Point, pad = 0) {
  let n = v.y < 0 ? -o.y / v.y : Infinity;
  for (const b of bridges)
    n = Math.min(
      n,
      boxRay(
        o,
        v,
        b.x,
        b.y - b.h / 2,
        b.z,
        b.w + 2 * pad,
        b.h + 2 * pad,
        b.d + 2 * pad,
      ),
    );
  for (const b of arena)
    n = Math.min(
      n,
      boxRay(
        o,
        v,
        b.x,
        b.h / 2,
        b.z,
        b.w + 2 * pad,
        b.h + 2 * pad,
        b.d + 2 * pad,
      ),
    );
  return n;
}
export function clear(a: Point, b: Point) {
  return wall(a, delta(a, b)) >= 1;
}
// Visibility graph around cover with clearance for the chassis.
const verts: Point[] = [],
  edges: number[][] = [];
function pass(a: Point, b: Point) {
  return wall(a, delta(a, b), 0.96) >= 1;
}
function rebuild() {
  for (const b of arena)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const x = b.x + i * (b.w / 2 + 1.32),
          z = b.z + j * (b.d / 2 + 1.32);
        if (!floor(x, z, 1.1) && Math.abs(x) < 31 && Math.abs(z) < 43)
          verts.push(p(x, 0.1, z));
      }

  edges.push(
    ...verts.map((a) =>
      verts.map((b) => (pass(a, b) ? distance(a, b) : Infinity)),
    ),
  );
}
selectField(0);
export function navigate(start: Point, end: Point) {
  const a = p(start.x, 0.1, start.z),
    b = p(end.x, 0.1, end.z);
  if (pass(a, b) || floor(a.x, a.z, 0.96)) return end;
  const costs = verts.map((v) => (pass(a, v) ? distance(a, v) : Infinity));
  const first = verts.map((_, i) => i),
    done = new Set<number>();
  let best = Infinity,
    index = -1;
  for (;;) {
    let u = -1,
      min = best;
    for (let i = 0; i < costs.length; i++)
      if (!done.has(i) && costs[i] < min) {
        min = costs[i];
        u = i;
      }
    if (u < 0) break;
    done.add(u);
    const v = verts[u],
      total = min + distance(v, b);
    if (total < best && pass(v, b)) {
      best = total;
      index = first[u];
    }
    for (let i = 0; i < costs.length; i++) {
      const next = min + edges[u][i];
      if (next < costs[i]) {
        costs[i] = next;
        first[i] = first[u];
      }
    }
  }
  return index < 0 ? end : verts[index];
}

function populateField(index: number) {
  for (const s of [1, -1]) {
    for (const [x, z, w, h, d, kind] of blocks[index])
      arena.push({ x: s * x, z: s * z, w, h, d, kind });
    const [x, z, w, d, y] = [
      [19, -1.5, 4, 10, 5.6],
      [1, 16, 14, 5, 6.1],
      [18, 15, 5, 13, 5.9],
      [14, 7, 6, 19, 6.2],
    ][index];
    bridges.push({ x: s * x, z: s * z, w, h: 0.45, d, y });
    const [sx, sz] = [
      [15, 1],
      [19, 0],
      [16, -3],
      [14, 0],
    ][index];
    sectors.push(p(s * sx, 0, s * sz));
    if (index)
      for (const [x, z] of [
        [],
        [
          [0, 24],
          [20, 5],
        ],
        [
          [0, 14],
          [16, 2],
        ],
        [
          [14, 21],
          [4, 6],
        ],
      ][index])
        pads.push(p(s * x, 0, s * z));
  }
}
