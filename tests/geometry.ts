import { armor, type Component } from "../src/armor";
import assert from "node:assert/strict";
for (const level of [0, 1]) {
  let total = 0;
  const side: Component[] = ["cowl", "hip", "shin", "foot", "fan", "vent"];
  if (level === 0) side.push("rod", "sleeve", "lock");
  const body: Component[] = ["spine", "face", "jet", "gat", "rotor"];
  for (const [list, sign] of [
    [body, 1],
    [side, 1],
    [side, -1],
    [["shield", "guard"], -1],
  ] as const) {
    for (const part of list) {
      const k = armor(part, 0, sign, level);
      assert.equal(k.indices.length % 3, 0, part);
      assert.equal(k.xyz.length, k.n.length, part);
      assert.equal(k.xyz.length * 2, k.uv.length * 3, part);
      assert.equal(k.xyz.length * 4, k.tan.length * 3, part);
      assert.ok(
        k.indices.every((v) => v >= 0 && v < k.xyz.length / 3),
        part,
      );
      for (const buf of [k.xyz, k.n, k.tan, k.uv])
        assert.ok(buf.every(Number.isFinite), part);
      total += k.indices.length / 3;
    }
  }
  console.log(
    "M-07 LOD",
    level,
    total,
    "base triangles excluding decals and particles",
  );
  if (!level) assert.ok(total <= 150000 && total >= 80000);
}
