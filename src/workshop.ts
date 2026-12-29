import {
  type Gear,
  type Slot,
  type Loadout,
  slots,
  names,
  weights,
  pilots,
} from "./match";
import { defaults, restoreKeys } from "./bindings";
import { fields, rules } from "./operations";
export const choices: Record<Slot, Gear[]> = {
  right: ["gat", "shot", "rail", "blade", "shield"],
  left: ["shield", "blade", "gat", "shot", "rail"],
  back: ["jet", "pod"],
  legs: ["spring", "tank"],
};
export const parts = [...choices.right, ...choices.back, ...choices.legs];
export const palettes = [
  ["船厂橙", "#ff681d", "#eeddbf", "#48edff"],
  ["极地白", "#dce9e6", "#455c79", "#8effec"],
  ["深潜蓝", "#186dbf", "#d8e8ed", "#ffb542"],
  ["钛黑金", "#2f3745", "#d99533", "#ff7435"],
  ["赤焰红", "#bd2b23", "#372f35", "#ffc04e"],
  ["救援黄", "#ffb412", "#384357", "#4cffff"],
  ["林地绿", "#5c7041", "#c4be9a", "#ffac3b"],
  ["星云紫", "#7046b8", "#222842", "#ff74da"],
];
export type Paint = {
  main: string;
  trim: string;
  light: string;
  clean: boolean;
};
export type Design = {
  helmet: number;
  shoulder: number;
  number: number;
  kit: Loadout;
  paint: Paint;
  serial: Partial<Record<Slot, number>>;
};
export type Trophy = {
  id: number;
  gear: Gear;
  source: number;
  pilot?: string;
  sortie?: true;
  map: number;
  mode: number;
  match: number;
};
export type Shop = {
  active: number;
  designs: Design[];
  parts: Trophy[];
  match: number;
};
export function scheme(index = 0): Paint {
  const [, main, trim, light] = palettes[index];
  return { main, trim, light, clean: false };
}
export function factory(): Design {
  return {
    helmet: 0,
    shoulder: 0,
    number: 7,
    kit: { right: "gat", left: "shield", back: "jet", legs: "spring" },
    paint: scheme(),
    serial: {},
  };
}
export function fresh(): Shop {
  return {
    active: 0,
    designs: [factory(), factory(), factory()],
    parts: [],
    match: 0,
  };
}
export const digits = (i: number) => String(i).padStart(4, "0");
export const origin = (t: Trophy) =>
  t.pilot
    ? t.pilot
    : t.source === -2
      ? "旧版收藏"
      : t.source === -1
        ? "战场补给"
        : t.source === 3 && t.mode === 4
          ? "焚城者"
          : pilots[t.source];
export const stamp = (t: Trophy) =>
  t.sortie
    ? "紧急启动"
    : t.source === -2
      ? "历史档案"
      : fields[t.map].name + " · " + rules[t.mode].name;
export function recover(
  shop: Shop,
  gear: Gear,
  source: number,
  map: number,
  mode: number,
) {
  const item: Trophy = {
    id: (shop.parts.at(-1)?.id ?? 0) + 1,
    gear,
    source,
    map,
    mode,
    match: shop.match,
  };
  shop.parts.push(item);
  return item;
}
export function fit(d: Design, s: Slot, g: Gear, t?: Trophy) {
  if (!choices[s].includes(g) || (t && t.gear !== g)) return false;
  if (t) for (const a of slots) if (d.serial[a] === t.id) delete d.serial[a];
  d.kit[s] = g;
  if (t) d.serial[s] = t.id;
  else delete d.serial[s];
  return true;
}
export function channel(d: Design, s: Slot | undefined, pool: Trophy[]): Paint {
  const id = s && d.serial[s],
    part = id && pool[id - 1];
  if (!part || !s || d.kit[s] !== part.gear) return d.paint;
  const main =
    part.source < 0
      ? "#dc9c37"
      : ["#ff6918", "#147ecd", "#338fbd", "#db3640", "#db3048", "#b42136"][
          part.source
        ];
  return {
    ...d.paint,
    main,
    trim: part.source < 0 ? "#485364" : "#384350",
    clean: false,
  };
}
export function inventory(d: Design) {
  const mass = slots.reduce((m, s) => m + weights[d.kit[s]], 0);
  return {
    mass,
    speed: (9.7 - mass * 0.15).toFixed(2),
    jet: d.kit.back === "jet",
    jump: d.kit.legs === "tank" ? 10 : 14.6,
  };
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("存档损坏或版本不兼容");
}
const count = (v: number) => Number.isSafeInteger(v) && v >= 0;
export function restore(data: unknown, legacy: Gear[] = []) {
  const shop = fresh();
  if (data == null) {
    for (const g of new Set(legacy))
      if (parts.includes(g)) recover(shop, g, -2, 0, 0);
    return shop;
  }
  const raw = data as Shop;
  check(
    [0, 1, 2].includes(raw.active) &&
      count(raw.match) &&
      Array.isArray(raw.parts) &&
      Array.isArray(raw.designs) &&
      raw.designs.length === 3,
  );
  shop.match = raw.match;
  shop.active = raw.active;
  for (const t of raw.parts) {
    restoreTrophy(check, t, shop);
  }
  restoreDesigns(raw, shop, check, fit);
  return shop;
}
export function profile() {
  return {
    english: false,
    field: 0,
    mode: 0,
    recoil: 70,
    fine: 53,
    sensitivity: 45,
    vertical: 45,
    lens: 46,
    chase: 53,
    dynamic: 1,
    classic: 0,
    bindings: defaults(),
    difficulty: 1,
    driveVersion: 1,
    induction: false,
    volume: 48,
    muted: false,
    shake: 55,
    quality: 1,
    gpu: 0,
    games: 0,
    wins: 0,
    collections: [] as Gear[],
    shop: fresh(),
  };
}
export type Profile = ReturnType<typeof profile>;
export function migrate(data: unknown): Profile {
  const out = profile();
  if (data == null) return out;
  const p = data as Profile;
  for (const k of [
    "difficulty",
    "field",
    "mode",
    "recoil",
    "fine",
    "sensitivity",
    "vertical",
    "lens",
    "chase",
    "dynamic",
    "classic",
    "volume",
    "shake",
    "quality",
    "gpu",
    "games",
    "wins",
  ] as const) {
    const cap =
      (
        {
          field: fields.length - 1,
          mode: rules.length - 1,
          gpu: 1,
          classic: 1,
          dynamic: 1,
          difficulty: 3,
          quality: 2,
          games: Number.MAX_SAFE_INTEGER,
          wins: Number.MAX_SAFE_INTEGER,
        } as Record<string, number>
      )[k] ?? 100;
    if (count(p[k]) && p[k] <= cap) out[k] = p[k];
  }
  out.bindings = restoreKeys(p.bindings);
  out.induction = p.induction === true;
  if (p.vertical === undefined) out.vertical = out.sensitivity;
  out.english = p.english === true;
  out.muted = !!p.muted;
  out.shop = restore(p.shop, Array.isArray(p.collections) ? p.collections : []);
  out.collections = Array.from(new Set(out.shop.parts.map((t) => t.gear)));
  return out;
}
export function backup(p: Profile) {
  return JSON.stringify({ format: "scrapshift/4", profile: p });
}
export function parseBackup(text: string) {
  const data = JSON.parse(text);
  check(
    data?.format === "scrapshift/4" &&
      data.profile?.shop &&
      count(data.profile.games) &&
      count(data.profile.wins) &&
      data.profile.wins <= data.profile.games,
  );
  return migrate(data.profile);
}
export const description: Record<string, string> = {
  gat: "六管旋转 · 持续压制",
  shot: "近距散射 · 爆发破甲",
  rail: "蓄能穿击 · 远距拆卸",
  shield: "正面减伤 · 持续耗能",
  blade: "近身斩击 · 快速突袭",
  jet: "冲刺和空中推进 · Q 弹升",
  pod: "Q 发射导弹 · 无法冲刺",
  spring: "轻量化 · 高跳跃",
  tank: "低重心 · 散布降低 30%",
};
export const summary = (t: Trophy) => "#" + digits(t.id) + " " + names[t.gear];

function restoreTrophy(
  check: (ok: unknown) => asserts ok,
  t: Trophy,
  shop: Shop,
) {
  check(
    t.id === shop.parts.length + 1 &&
      parts.includes(t.gear) &&
      count(t.match) &&
      t.match <= shop.match &&
      [-2, -1, 1, 2, 3, 4, 5].includes(t.source) &&
      count(t.map) &&
      !!fields[t.map] &&
      count(t.mode) &&
      !!rules[t.mode],
  );
  shop.parts.push({
    ...(t.sortie === true ? { sortie: true as const } : {}),
    gear: t.gear,
    id: t.id,
    map: t.map,
    mode: t.mode,
    source: t.source,
    ...(typeof t.pilot === "string" && /^[\p{L}\p{N}_-]{1,12}$/u.test(t.pilot)
      ? { pilot: t.pilot }
      : {}),
    match: t.match,
  });
}

function restoreDesigns(
  raw: Shop,
  shop: Shop,
  check: (ok: unknown) => asserts ok,
  fit: (d: Design, s: Slot, g: Gear, t?: Trophy) => boolean,
) {
  for (const [i, d] of raw.designs.entries()) {
    const draft = shop.designs[i];
    for (const key of ["helmet", "shoulder", "number"] as const) {
      if (d[key] === undefined) continue;
      check(count(d[key]) && d[key] <= (key === "number" ? 99 : 2));
      draft[key] = d[key];
    }
    for (const k of ["main", "trim", "light"] as const) {
      const v = d.paint[k];
      check(typeof v === "string" && /^#[\da-f]{6}$/i.test(v));
      draft.paint[k] = v;
    }
    check(typeof d.paint.clean === "boolean");
    draft.paint.clean = d.paint.clean;
    const used = new Set<number>();
    for (const s of slots) {
      const serial = d.serial[s],
        gear = d.kit[s];
      if (serial != null) {
        check(
          count(serial) &&
            !used.has(serial) &&
            shop.parts[serial - 1]?.gear === gear,
        );
        used.add(serial);
      }
      check(
        fit(
          draft,
          s,
          gear,
          serial == null ? undefined : shop.parts[serial - 1],
        ),
      );
    }
  }
}
