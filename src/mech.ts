import { Drive } from "./drive";
import R from "@dimforge/rapier3d-compat";
import { p, offset, type Point } from "./arena";
export const step = 1 / 60;
export const names = {
  gat: "加特林",
  rail: "电磁炮",
  shot: "霰弹炮",
  shield: "能量盾",
  blade: "激光刀",
  jet: "喷射背包",
  pod: "导弹舱",
  spring: "弹射机械腿",
  tank: "重装履带",
  empty: "已损毁",
  pulse: "脉冲枪",
};
export type Gear = keyof typeof names;
export const slots = ["right", "left", "back", "legs"] as const;
export type Slot = (typeof slots)[number];
export const labels = {
  right: "右臂",
  left: "左臂",
  back: "背部",
  legs: "腿部",
  body: "机体",
};
export const durability = { right: 65, left: 65, back: 55, legs: 90 };
export const weights = {
  gat: 5,
  rail: 6,
  shot: 3,
  shield: 4,
  blade: 2,
  jet: 2,
  pod: 5,
  spring: 2,
  tank: 7,
  empty: 0,
  pulse: 0,
};
export type Loadout = Record<Slot, Gear>;
export const pilots = ["你", "磐石", "疾风", "猎隼", "拾荒者", "铁卫"];
export const roles = ["驾驶员", "重装", "突击", "狙击", "掠夺", "护卫"];
export type Input = {
  x: number;
  z: number;
  yaw: number;
  aim?: Point;
  focus?: boolean;
  right?: boolean;
  left?: boolean;
  jump?: boolean;
  boost?: boolean;
  dash?: boolean;
  skill?: boolean;
  use?: boolean;
  coreOnly?: boolean;
  classic?: boolean;
  alt?: boolean;
  ram?: boolean;
  vent?: boolean;
};
export const idle = (): Input => ({ x: 0, z: 0, yaw: 0 });
export class Mech {
  pos = p();
  yaw = 0;
  vy = 0;
  hp = 220;
  maxHp = 220;
  size = 1;
  padReady = 0;
  assists = new Map<number, number>();
  energy = 100;
  dead = 0;
  immune = 0;
  forwardSpawn = false;
  evadeUntil = 0;
  evadeReady = 0;
  evadeAim?: Point;
  evadeEnd = 0;
  dash = 0;
  dx = 0;
  dz = 0;
  boost = false;
  shield = false;
  guardLock = 0;
  ramWindup = 0;
  salvo = 0;
  spool = { right: 0, left: 0 };
  cd = { right: 0, left: 0, skill: 0, ram: 0, dash: 0, use: 0, vent: 0 };
  charge = { right: 0, left: 0 };
  heat = { right: 0, left: 0 };
  armor = { ...durability };
  kit: Loadout;
  // Only unregistered field hardware may enter the permanent inventory.
  takenFrom: Partial<Record<Slot, number>> = {};
  registered: Partial<Record<Slot, boolean>> = {};
  issued: Partial<Record<Slot, number>> = {};
  kills = 0;
  deaths = 0;
  captures = 0;
  salvage = 0;
  team: number;
  stride = 0;
  drive = new Drive();
  speed = 0;
  focused = false;
  pitch = 0;
  nextThink = 0;
  target = -1;
  lastSeen = p();
  memory = 0;
  react = 0;
  waypoint = p();
  goal = p();
  lastHit = -10;
  constructor(public id: number) {
    this.team = +(id > 2);
    this.pos = p([0, -5, 5, 0, 5, -5][id], 0, this.team ? 35 : -35);
    this.yaw = this.team ? Math.PI : 0;
    this.kit = {
      right: (["gat", "shot", "gat", "rail", "shot", "gat"] as Gear[])[id],
      left: id === 2 || id === 4 ? "blade" : "shield",
      back: id === 1 || id === 5 ? "pod" : "jet",
      legs: id === 1 || id === 5 ? "tank" : "spring",
    };
  }
  get mass() {
    return slots.reduce((a, s) => a + weights[this.kit[s]], 0);
  }
  get eye() {
    return offset(this.pos, 0, 0, 2.5 * this.size, 0);
  }
  callsign = "";
  helmet = 0;
  shoulder = 0;
  human = false;
  get name() {
    if (this.callsign) return this.callsign;
    return this.size > 1 ? "焚城者" : pilots[this.id];
  }
}

export type Drop = {
  id: number;
  gear: Gear;
  pos: Point;
  until: number;
  body: R.RigidBody;
  owner: number;
  registered: boolean;
  issued?: number;
  ready: number;
};
export type Effect = {
  type: string;
  pos: Point;
  end?: Point;
  id: number;
  gear?: Gear;
  text?: string;
  hit?: boolean;
  amount?: number;
  hand?: Slot | "skill";
  part?: Slot | "body";
  normal?: Point;
  dir?: Point;
  source?: number;
  recovered?: boolean;
  stolen?: boolean;
  victim?: number;
  surface?: "armor" | "shield" | "ground" | "metal" | "sea" | "air";
};
export function socket(gear: Gear, alt = false): Slot {
  if (gear === "spring" || gear === "tank") return "legs";
  if (gear === "pod" || gear === "jet") return "back";
  return alt ? "left" : "right";
}
