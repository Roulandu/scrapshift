export const actions = {
  KeyW: ["前进", "Forward"],
  KeyS: ["后退", "Back"],
  KeyA: ["左移", "Strafe left"],
  KeyD: ["右移", "Strafe right"],
  ShiftLeft: ["冲刺", "Dash"],
  Space: ["跳跃 / 飞行", "Jump / fly"],
  ControlLeft: ["精瞄", "Focus"],
  KeyX: ["切换肩侧", "Swap shoulder"],
  KeyQ: ["背部技能", "Back module"],
  KeyF: ["撞击", "Ram"],
  KeyR: ["散热", "Vent"],
  KeyE: ["右臂换装", "Fit right"],
  KeyC: ["左臂换装", "Fit left"],
  KeyV: ["夺核", "Core"],
  Tab: ["战况", "Score"],
} as const;
export type Action = keyof typeof actions;
export const keys = Object.keys(actions) as Action[];
export type Bindings = Record<Action, string>;
export const defaults = () =>
  Object.fromEntries(keys.map((k) => [k, k])) as Bindings;
export const valid = (s: unknown): s is string =>
  typeof s === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ControlLeft|Tab|Arrow(Up|Down|Left|Right))$/.test(
    s,
  ) &&
  !["KeyG", "KeyT", "KeyB"].includes(s);
export function restoreKeys(k?: Bindings) {
  return k &&
    keys.every((a) => valid(k[a])) &&
    new Set(keys.map((a) => k[a])).size === keys.length
    ? (Object.fromEntries(keys.map((a) => [a, k[a]])) as Bindings)
    : defaults();
}
export const caption = (k: string) =>
  k === "ControlLeft"
    ? "Ctrl"
    : k === "ShiftLeft"
      ? "Shift"
      : k.replace(/^Key|^Digit/, "");
export function binding(k: Bindings, code: string) {
  if (code === "ShiftRight") code = "ShiftLeft";
  return keys.find((a) => k[a] === code);
}
export function stickPair(x: number, y: number, look = false) {
  const n = Math.hypot(x, y);
  if (n <= 0.16) return [0, 0];
  const t = Math.min(1, (n - 0.16) / 0.84);
  const gain = (look ? t * (0.38 + 0.62 * t) : t) / n;
  return [x * gain, y * gain];
}
export class Pad {
  previous = new Set<string>();
  read(dt: number, pressed: Set<string>) {
    const pad = Array.from(navigator.getGamepads?.() || []).find(
      (p) => p?.mapping === "standard",
    );
    const current = new Set<string>();
    const map = [
      "Space",
      "KeyF",
      "KeyE",
      "KeyR",
      "ControlLeft",
      "KeyQ",
      "M2",
      "M0",
      "Tab",
      "",
      "ShiftLeft",
      "KeyX",
      "KeyV",
      "KeyC",
    ];
    map.forEach((key, i) => {
      if (key && pad?.buttons[i]?.pressed) {
        current.add(key);
        if (!this.previous.has(key)) pressed.add(key);
      }
    });
    this.previous = current;

    const axes = pad?.axes ?? [];
    const [mx, my] = stickPair(axes[0] || 0, axes[1] || 0);
    const [rx, ry] = stickPair(axes[2] || 0, axes[3] || 0, true);
    const gain = Math.min(dt, 0.05) * (current.has("ControlLeft") ? 1.45 : 3.2);
    return {
      x: mx,
      z: -my,
      yaw: rx * gain,
      pitch: -ry * gain * 0.74,
    };
  }
}
