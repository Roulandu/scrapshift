import { Pad, type Action } from "./bindings";
import { Intent } from "./intent";
import { Recorder } from "./recorder";
import { Online } from "./online";
import { tr, localize, english } from "./language";
import { fields, rules, teamLabel } from "./operations";
import { Vault } from "./vault";
import { Bench } from "./workbench";
import { profile, type Profile } from "./workshop";
import {
  createElement,
  Bot,
  Settings,
  Swords,
  Users,
  ChevronRight,
  ChevronsRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Gamepad2,
  MapPin,
  X,
  ChevronLeft,
} from "lucide";
import { Hud } from "./hud";
import { Sound } from "./sound";
import { Mech, Match } from "./match";
import type { View } from "./render";
export const intent = new Intent();
export const pad = new Pad();
const icons = {
  Bot,
  Gamepad2,
  Settings,
  Swords,
  Users,
  ChevronRight,
  ChevronsRight,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  MapPin,
  X,
  ChevronLeft,
};
export const $ = (s: string) => document.querySelector(s) as HTMLElement;
export const canvas = $("#world") as HTMLCanvasElement,
  home = $("#home"),
  overlay = $("#overlay"),
  loading = $("#load");
export const sound = new Sound();
class Session {
  capture?: Action;
  stick = { x: 0, z: 0 };
  recorder = new Recorder();
  hud = new Hud($("#hud") as HTMLCanvasElement);
  state = "home";
  panel = "";
  view!: View;
  match!: Match;
  preview!: Mech;
  options = profile();
  bench = new Bench();
  net!: Online;
  pending?: Profile;
}
export const app = new Session();
export const active = () => app.options.shop.designs[app.options.shop.active];
export const vault = new Vault((msg) => {
  const warning = $("#storage-warning");
  warning.hidden = false;
  warning.textContent = tr(msg);
});
export function save() {
  vault.write(app.options);
  refresh();
}
export function refresh() {
  $("#sortie").textContent = app.options.induction
    ? english
      ? "Replay sortie"
      : "重温首战"
    : english
      ? "First sortie"
      : "紧急启动";
  $("#location").textContent =
    fields[app.options.field].name +
    "　/　" +
    teamLabel(app.options.mode) +
    " · " +
    rules[app.options.mode].name +
    "　›";
  $("#load small").textContent =
    fields[app.options.field].name + "　/　" + rules[app.options.mode].name;
  localize($("#location"));
  localize($("#load"));
  sound.volume = app.options.muted ? 0 : app.options.volume / 100;
  $("[data-do=audio]").replaceChildren(
    createElement(app.options.muted || !app.options.volume ? VolumeX : Volume2),
  );
  $("#level").textContent =
    "LV. " + String(1 + Math.floor(app.options.games / 3)).padStart(2, "0");
  $(".xp div").style.width = 12 + (app.options.games % 3) * 32 + "%";
}
export function decorate() {
  document
    .querySelectorAll<HTMLElement>("[data-icon]")
    .forEach((e) =>
      e.replaceWith(createElement(icons[e.dataset.icon as keyof typeof icons])),
    );
}
export const btn = (id: string, name: string, primary = false) =>
  '<button class="' +
  (primary ? "primary" : "secondary") +
  '" data-do="' +
  id +
  '">' +
  name +
  "</button>";
export function modal(
  id: string,
  title: string,
  content: string,
  en: string,
  close = true,
) {
  app.capture = undefined;
  app.panel = id;
  overlay.hidden = false;
  overlay.className = id === "garage" ? "garage" : "";
  overlay.innerHTML =
    '<section class="panel">' +
    (close
      ? '<button aria-label="关闭" class="close" data-do="back"><i data-icon="X"></i></button>'
      : "") +
    "<small>" +
    en +
    "</small><h2>" +
    title +
    "</h2>" +
    content +
    "</section>";
  decorate();
  localize(overlay);
}
export function hide() {
  overlay.hidden = true;
  overlay.className = "";
  app.panel = "";
}
export const held = new Set<string>(),
  pressed = new Set<string>();
export function unlock() {
  sound.ambience();
  if (document.pointerLockElement) document.exitPointerLock();
  app.recorder.pending = undefined;
  intent.clear();
  held.clear();
  pressed.clear();
}
export function lock() {
  canvas.focus({ preventScroll: true });
  try {
    canvas.requestPointerLock?.()?.catch(() => {});
  } catch {}
}
