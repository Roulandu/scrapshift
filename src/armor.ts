import { foundry } from "./foundry";
import { moduleShell, type Shell } from "./chassis";
import { forge } from "./forge";
import { build } from "./model";
import type { Gear } from "./match";
import { armorTools } from "./armor-tools";
import { mantle, piston, drive, tank, pod } from "./armor-drive";
import { hip, shin, foot, guard } from "./armor-legs";
import { jet, rotor, lock, lid, mag, vent } from "./armor-thrusters";
import { weapon } from "./armor-weapons";
export type Component =
  | Gear
  | Shell
  | "spine"
  | "face"
  | "cowl"
  | "hip"
  | "shin"
  | "foot"
  | "rotor"
  | "fan"
  | "mag"
  | "lid"
  | "mantle"
  | "rod"
  | "drive"
  | "sleeve"
  | "guard"
  | "lock"
  | "vent"
  | "core";
export function armor(part: Component, id: number, s: number, lod: number) {
  const tools = armorTools(part, id, s, lod);
  const { k, paint, hi } = tools;
  if (
    part === "monocular" ||
    part === "ranger" ||
    part === "bulwark" ||
    part === "aero"
  )
    return moduleShell(k, part, s);
  foundry(k, part, id, s);
  if (forge(k, part, id, s, hi)) return k;
  if (part === "spring" || part === "core" || part === "empty")
    return build(part, paint, s, lod > 0);
  if (part !== "fan") (builders[part] ?? weapon)(tools);
  return k;
}
const builders: Partial<Record<Component, typeof weapon>> = {
  mantle,
  rod: piston,
  sleeve: piston,
  drive,
  tank,
  pod,
  hip,
  shin,
  foot,
  guard,
  jet,
  rotor,
  lock,
  lid,
  mag,
  vent,
};
