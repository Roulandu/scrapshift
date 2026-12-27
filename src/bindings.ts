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

    const axis = (index: number) => {
      const f = pad?.axes[index] || 0;
      return (Math.sign(f) * Math.max(0, Math.abs(f) - 0.16)) / 0.84;
    };
    const gain = Math.min(dt, 0.05) * (current.has("ControlLeft") ? 1.45 : 3.2);
    return {
      x: axis(0),
      z: -axis(1),
      yaw: axis(2) * gain,
      pitch: -axis(3) * gain * 0.74,
    };
  }
}
