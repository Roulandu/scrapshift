import { type Kit } from "./model";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Component } from "./armor";
import {
  factory,
  channel,
  type Design,
  type Paint,
  type Trophy,
} from "./workshop";
import type { Slot, Loadout } from "./match";
function zone(kind: Component, side: number): Slot | undefined {
  if (["hip", "shin", "foot", "spring", "tank", "sleeve", "rod"].includes(kind))
    return "legs";
  if (["jet", "pod", "vent", "lid", "fan"].includes(kind)) return "back";
  if (["spine", "face", "core", "monocular", "ranger"].includes(kind)) return;
  return side < 0 ? "left" : "right";
}
const linear = (hex: string) =>
  [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 1.89));
// Paint the shared player buffers in place. Authoring colours identify materials, never team meshes.
export class Livery {
  current = factory();
  pool: Trophy[] = [];
  refreshers: Array<() => void> = [];
  private meshRefreshers = new Map<Mesh, () => void>();
  release(mesh: Mesh) {
    const refresh = this.meshRefreshers.get(mesh);
    if (!refresh) return;
    this.meshRefreshers.delete(mesh);
    const at = this.refreshers.indexOf(refresh);
    if (at >= 0) this.refreshers.splice(at, 1);
  }
  set(
    design: Design,
    items: Trophy[],
    kit?: Loadout,
    registered?: Partial<Record<Slot, boolean>>,
  ) {
    this.current = structuredClone(design);
    if (kit && registered)
      for (const s of Object.keys(kit) as Slot[]) {
        if (kit[s] !== design.kit[s] || registered[s])
          delete this.current.serial[s];
      }
    this.pool = items;
    this.refreshers.forEach((refresh) => refresh());
  }
  bind(kind: Component, s: number, k: Kit, m: Mesh) {
    const slot = zone(kind, s);
    const color = new Float32Array(k.rgb),
      uv = new Float32Array(k.uv);
    const mask = new Uint8Array(color.length / 4);
    for (let i = 0; i < mask.length; i++) {
      const rgb = [0, 1, 2].reduce(
        (c, j) =>
          c * 256 + Math.round(Math.pow(color[i * 4 + j], 1 / 1.89) * 255),
        0,
      );
      mask[i] =
        rgb === 0xff6517
          ? 1
          : [0xf1dfc0, 0xefdfc3, 0xede7d7].includes(rgb)
            ? 2
            : rgb === 0x37faff
              ? 3
              : rgb === 0x9aaabd
                ? 4
                : rgb === 0x9baaac
                  ? 5
                  : 0;
    }
    let last = "";
    const update = () => {
      const p: Paint = channel(this.current, slot, this.pool);
      const key = p.main + p.trim + p.light + p.clean;
      if (key === last) return;
      last = key;
      const shades = [[], linear(p.main), linear(p.trim), linear(p.light)];
      for (let i = 0; i < mask.length; i++) {
        const role = mask[i];
        if (!role) continue;
        const src =
          role < 4
            ? shades[role]
            : p.clean
              ? shades[role - 3]
              : [0.44, 0.49, 0.54];
        for (let j = 0; j < 3; j++)
          color[i * 4 + j] = src[j] * (role === 3 ? 1.8 : 1);
        if (role !== 3 && role < 4) {
          // Tiles 0 and 6 share the same layout.
          uv[i * 2] = (uv[i * 2] % 0.5) + (p.clean ? 0.5 : 0);
          uv[i * 2 + 1] = (uv[i * 2 + 1] % 0.5) + (p.clean ? 0.5 : 0);
        }
      }
      m.setVerticesData("color", color, true);
      m.setVerticesData("uv", uv, true);
    };
    this.meshRefreshers.set(m, update);
    this.refreshers.push(update);
    update();
  }
}
