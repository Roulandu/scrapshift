import { binding, valid, type Action } from "./bindings";
import { Recorder } from "./recorder";
import { Training } from "./training";
import { createElement, Maximize, Minimize } from "lucide";
import { type Input } from "./match";
import { clamp } from "./arena";
import {
  intent,
  pad,
  $,
  canvas,
  sound,
  app,
  active,
  save,
  held,
  unlock,
  lock,
  pressed,
} from "./app-session";
import { keyMenu } from "./menus";
type Commands = {
  pause: () => void;
  back: () => void;
  launch: (play: boolean) => Promise<void>;
};
let commands: Commands;
export function connectControls(handlers: Commands) {
  commands = handlers;
}
document.onfullscreenchange = () =>
  $("[data-do=full]").replaceChildren(
    createElement(document.fullscreenElement ? Minimize : Maximize),
  );
window.onresize = () => {
  app.view?.resize();
  app.hud.resize();
};
window.onblur = () => {
  if (app.state === "play") commands.pause();
};
document.onvisibilitychange = () => {
  if (document.hidden && app.state === "play") commands.pause();
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && app.state === "play") commands.pause();
};
window.onkeydown = (e) => {
  if (app.capture && app.panel === "keys") {
    rebind(e, app.capture);
    return;
  }
  if (e.code === "Escape" && !e.repeat) {
    if (app.state === "play") commands.pause();
    else commands.back();
    return;
  }
  if (app.state !== "play") return;
  if (e.ctrlKey || ["Space", "Tab", "AltLeft", "ControlLeft"].includes(e.code))
    e.preventDefault();
  if (!e.repeat && app.match instanceof Training) {
    if (trainingKey(e, app.match)) return;
  }
  const key = binding(app.options.bindings, e.code);
  if (!key) return;
  e.preventDefault();
  if (!e.repeat) {
    pressed.add(key);
    app.recorder.press();
  }
  held.add(key);
};
window.onkeyup = (e) => {
  held.delete(binding(app.options.bindings, e.code) ?? e.code);
};
canvas.oncontextmenu = (e) => e.preventDefault();
window.addEventListener(
  "pointerdown",
  (e) => {
    if (app.state !== "play" || e.target !== canvas || e.button > 2) return;
    e.preventDefault();
    if (!document.pointerLockElement) lock();
    if (app.net.running && e.button !== 1) {
      const hand = e.button === 2 ? "left" : "right",
        gun = app.match.player.kit[hand];
      if (
        !app.match.player.dead &&
        app.match.player.cd[hand] <= 0 &&
        gun !== "empty" &&
        gun !== "shield"
      ) {
        // Immediate trigger take-up; muzzle, recoil and damage wait for the server.
        sound.play(890, 316, 0.043, 0.112, e.button === 2 ? -0.34 : 0.34, true);
        app.view.rigs[0].spin[e.button === 2 ? 1 : 0] = 0.28;
      }
    }
    app.recorder.press();
    held.add("M" + e.button);
    pressed.add("M" + e.button);
  },
  true,
);
window.addEventListener("pointerup", (e) => held.delete("M" + e.button), true);
window.addEventListener(
  "pointercancel",
  () => {
    for (const k of ["M0", "M1", "M2"]) held.delete(k);
  },
  true,
);
canvas.onwheel = (e) => {
  if (app.state === "garage") {
    e.preventDefault();
    app.view.hangarZoom = clamp(
      app.view.hangarZoom - e.deltaY * 0.0026,
      -1.2,
      2.31,
    );
  }
};
window.onmousemove = (e) => {
  if (app.state === "garage" && e.buttons === 1 && e.target === canvas) {
    app.view.orbit = false;
    app.view.angle += e.movementX * 0.013;
    app.view.hangarTilt = clamp(
      app.view.hangarTilt + e.movementY * 0.012,
      -0.87,
      3.11,
    );
    return;
  }
  if (
    app.state !== "play" ||
    (!document.pointerLockElement &&
      (e.target !== canvas || (app.net.live && !e.buttons)))
  )
    return;
  const f =
    (0.0006 + app.options.sensitivity * 0.000039) *
    (1 - app.view.zoom * (1 - app.options.fine * 0.009 - 0.1));
  app.view.yaw += e.movementX * f;
  app.view.pitch = clamp(
    app.view.pitch -
      (e.movementY * f * (0.0006 + app.options.vertical * 0.000039)) /
        (0.0006 + app.options.sensitivity * 0.000039),
    -1.15,
    0.85,
  );
};
export function input(): Input {
  const check = (k: string) =>
    held.has(k) || pad.previous.has(k) || pressed.has(k);
  const a = clamp(+check("KeyD") - +check("KeyA") + app.stick.x, -1, 1),
    b = clamp(+check("KeyW") - +check("KeyS") + app.stick.z, -1, 1),
    yaw = app.view.yaw,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const i = {
    x: a * c + b * s,
    z: b * c - a * s,
    yaw,
    aim: app.view.aim(app.match).end,
    classic: !app.net.live && !!app.options.classic,
    focus: check("ControlLeft") || check("M1"),
    right: check("M0"),
    left: check("M2"),
    jump: pressed.has("Space"),
    boost: check("Space"),
    dash: pressed.has("ShiftLeft") || pressed.has("ShiftRight"),
    use: pressed.has("KeyE") || pressed.has("KeyC") || pressed.has("KeyV"),
    coreOnly: pressed.has("KeyV"),
    alt: pressed.has("KeyC"),
    ram: pressed.has("KeyF"),
    vent: pressed.has("KeyR"),
    skill: pressed.has("KeyQ"),
  };
  const command = intent.read(app.match, i, pressed);
  pressed.clear();
  return command;
}
function rebind(e: KeyboardEvent, capture: Action) {
  e.preventDefault();
  if (e.code === "Escape") {
    keyMenu();
    return;
  }
  if (!valid(e.code) || e.repeat) return;
  const other = binding(app.options.bindings, e.code);
  if (other) app.options.bindings[other] = app.options.bindings[capture];
  app.options.bindings[capture] = e.code;
  save();
  keyMenu();
  return;
}
function trainingKey(e: KeyboardEvent, match: Training) {
  if (e.code === "KeyG") match.cycle();
  if (e.code === "KeyT" || e.code === "KeyG") {
    intent.clear();
    app.recorder = new Recorder();
    match.resetRange();
    app.view.reset();
    app.view.livery(active(), app.options.shop.parts);
  }
  if (e.code === "KeyB") {
    unlock();
    void commands.launch(false);
    return true;
  }
  return false;
}
