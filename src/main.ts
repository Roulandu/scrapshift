import { processEvents } from "./game-events";
import { LastRun } from "./last-run";
import { Induction } from "./induction";
import { defaults, caption, type Action } from "./bindings";
import { Recorder } from "./recorder";
import { Online } from "./online";
import { Training } from "./training";
import { tr, language, english } from "./language";
import { selectField } from "./arena";
import { Bench } from "./workbench";
import R from "@dimforge/rapier3d-compat";
import { Hud } from "./hud";
import { Mech, Match, names, step } from "./match";
import { clamp } from "./arena";
import {
  pad,
  $,
  canvas,
  sound,
  app,
  active,
  vault,
  save,
  refresh,
  decorate,
  btn,
  modal,
  hide,
  held,
  unlock,
  lock,
  home,
  overlay,
  loading,
  pressed,
} from "./app-session";
import { operations, guide, keyMenu, settings } from "./menus";
import { garage, paintPreview, assemble } from "./garage";
import { showResult } from "./debrief";
import { input, connectControls } from "./game-controls";
import "./style.css";
import "./bench.css";
home.inert = true;
void vault.open().then((p) => {
  app.options = p;
  language(app.options.english);
  refresh();
  home.inert = false;
  app.net.invite();
});
decorate();
refresh();
for (let i = 0; i < 46; i++) {
  const f = document.createElement("i");
  f.style.cssText =
    "left:" +
    Math.random() * 96 +
    "%;animation-delay:-" +
    Math.random() * 9 +
    "s;animation-duration:" +
    (4 + Math.random() * 8) +
    "s";
  $("#dust").append(f);
}
let joined = "";
app.net = new Online({
  design: active,
  settings: () => app.options,
  home: menu,
  screen: () => {
    app.state = "online";
    app.panel = "online";
    unlock();
    home.hidden = false;
    app.hud.canvas.hidden = true;
    getNetwork().hidden = true;
  },
  start: async (map, mode) => {
    app.options.field = map;
    app.options.mode = mode;
    await launch(true, false, true);
    return app.state === "warm" ? app.match : undefined;
  },
  ready: () => {
    if (app.state === "warm") {
      app.state = "play";
      last = performance.now();
      hide();
    }
  },
  result: () => {
    processEvents();
    result();
  },
});
function getNetwork() {
  return $("#network");
}
function menu() {
  if (app.net.live) app.net.disconnect();
  app.state = "home";
  home.hidden = false;
  app.hud.canvas.hidden = true;
  hide();
  app.view?.reset();
  unlock();
}
overlay.oninput = (e) => {
  const el = e.target as HTMLInputElement,
    k = el.dataset.key as
      | "sensitivity"
      | "vertical"
      | "chase"
      | "lens"
      | "dynamic"
      | "classic"
      | "difficulty"
      | "shake"
      | "volume"
      | "quality"
      | "gpu"
      | "fine"
      | "recoil";
  if (!k) return;
  app.options[k] = Number(el.value);
  if (el.nextElementSibling) el.nextElementSibling.textContent = el.value;
  if (k === "volume") {
    app.options.muted = false;
    sound.play(484, 235, 0.064, 0.22);
  }
  if (k === "difficulty" && app.match && !app.net.live)
    app.match.difficulty = app.options.difficulty;
  if (k === "quality") app.view?.settings(app.options.quality);
  save();
};
function pause() {
  app.net.stopInput();
  app.state = "pause";
  unlock();
  modal(
    "pause",
    app.net.live ? "联机对局仍在进行" : "战斗暂停",
    (app.net.live
      ? "<p>" +
        (english
          ? "AI will take over while you are away. Invite a friend to take a free seat."
          : "离开操作约 2.5 秒后由 AI 代驾。好友可通过链接中途加入空位。") +
        '</p><div class="netjoin"><input id="share" readonly aria-label="Invite link"><button class="secondary" data-net="copy">' +
        (english ? "Copy invite" : "复制邀请链接") +
        '</button></div><div id="netError" role="status"></div>'
      : "") +
      btn("resume", "继续战斗", true) +
      btn("telemetry", english ? "Export local run data" : "导出本局数据") +
      (app.match instanceof Training
        ? btn("garage", "返回工坊")
        : app.match instanceof LastRun
          ? btn(
              app.match.lane === 1 ? "run-east" : "run-west",
              english ? "Restart duel" : "重试决胜局",
            )
          : "") +
      btn("settings", "游戏设置") +
      btn("guide", "操作指南") +
      btn("home", "返回主菜单"),
    app.net.live ? "ONLINE　/　" + app.net.id : "PAUSED",
    false,
  );
  if (app.net.live) ($("#share") as HTMLInputElement).value = app.net.url;
}
function back() {
  if (app.panel === "brief") {
    menu();
    return;
  }
  if (app.panel === "keys") {
    app.capture = undefined;
    settings();
    return;
  }
  if (app.state === "online" || app.state === "warm") {
    app.net.exit();
    return;
  }
  if (app.panel === "import") {
    app.pending = undefined;
    garage();
    return;
  }
  if (app.panel === "garage") menu();
  else if (app.panel === "pause") resume();
  else if (app.state === "pause") pause();
  else if (app.state === "home") hide();
}
function result() {
  getNetwork().hidden = true;
  app.state = "result";
  app.view.optics.focus(app.view.quality > 0);
  app.view.engine.beginFrame();
  app.view.scene.render();
  app.view.engine.endFrame();
  unlock();
  showResult();
}
function resume() {
  app.state = "play";
  hide();
  last = performance.now();
  lock();
}
let last = performance.now(),
  acc = 0,
  samples = 0,
  sampleTime = 0;
async function runBrief() {
  if (app.state !== "garage") await launch(false);
  if (app.state !== "garage") return;
  app.view.angle = 2.44;
  const kit = active().kit;
  modal(
    "brief",
    english ? "Last Delivery" : "末班运送",
    '<div class="dispatch"><strong>' +
      (english
        ? "SHIPYARD　/　DUEL　·　2–2"
        : "拆船厂　/　单人决胜　·　2 比 2") +
      "</strong><p>" +
      (english
        ? "R-13 has the core. Shoot its pack or destroy it. Steal with "
        : "R-13 正在充能。击断背挂或击毁敌机，按 ") +
      caption(app.options.bindings.KeyV) +
      (english
        ? ", finish linking at either relay and return to the blue base within 90 seconds. Practice only."
        : " 夺核。到任一蓝色中继站充满后，90 秒内送回蓝色基地。不计战绩与入库。") +
      '</p><div class="row">' +
      (english ? "Your loadout" : "当前方案") +
      "<b>" +
      tr(names[kit.right]) +
      " / " +
      tr(names[kit.left]) +
      "</b></div></div>" +
      btn(
        "run-east",
        english ? "East · Shotgun cache" : "东侧出击　/　霰弹炮补给",
        true,
      ) +
      btn(
        "run-west",
        english ? "West · Blade cache" : "西侧出击　/　激光刀补给",
      ) +
      btn("garage", "返回工坊"),
    "02　 /　 LAST DELIVERY",
  );
  overlay.className = "garage briefing";
}
async function briefing() {
  await launch(false);
  if (app.state !== "garage") return;
  app.view.angle = 2.58;
  modal(
    "brief",
    english ? "Emergency Start" : "紧急启动",
    '<div class="dispatch"><strong>' +
      (english ? "TIDAL DOCKS · RECOVERY TEAM" : "潮汐拆船厂　/　07 号回收组") +
      "</strong><p>" +
      (english
        ? "R-13 has gone rogue. Its railgun is our way out. Disable the arm, mount the gun and make it back to the blue ring."
        : "警戒机 R-13 失控，封锁了船坞。打断它的炮臂，装上电磁炮，用它打开撤离通道。") +
      '</p><div class="row">' +
      (english ? "Issued loadout" : "本次配发") +
      "<b>M-07　/　" +
      (english ? "Gatling + Shield" : "加特林 + 能量盾") +
      '</b></div><div class="row">' +
      (english ? "First recovery" : "首次回收") +
      "<b>R-13　/　" +
      (english ? "Railgun" : "电磁炮") +
      "</b></div></div>" +
      btn("deploy-intro", english ? "Deploy" : "启动机甲", true) +
      btn(
        "run-brief",
        english ? "02 · Last Delivery · Duel" : "02　末班运送 · 决胜局",
      ) +
      btn("play", english ? "Skip to skirmish" : "跳过教学，直接对战"),
    "FIRST SORTIE   /   01",
  );
  overlay.className = "garage briefing";
}
async function launch(
  play: boolean,
  practice = false,
  online = false,
  intro = false,
  lane?: 1 | -1,
) {
  if (app.state === "load") return;
  app.state = "load";
  hide();
  loading.hidden = false;
  refresh();
  if (play && !online) lock();
  try {
    selectLocation(play, practice, intro, lane);
    if (!app.view) {
      const { create } = await import("./render");
      await R.init();
      app.view = await create(canvas, !!app.options.gpu);
      app.view.settings(app.options.quality);
    }
    app.view.config = app.options;
    app.view.shoulder = 1;
    app.view.sideBlend = 1;
    app.view.reset();
    startMatch(play, practice, online, intro, lane);
    app.recorder = new Recorder();
    app.hud = new Hud(app.hud.canvas);
    app.hud.canvas.hidden = !play;
    home.hidden = true;
    app.preview = new Mech(0);
    paintPreview();
    app.view.orbit = false;
    app.view.angle = 2.796;
    app.view.hangarZoom = 0;
    app.view.hangarTilt = 0;
    app.view.draw(app.match, 0, 0, play ? undefined : app.preview);
    app.state = online ? "warm" : play ? "play" : "garage";
    if (!play) garage();
    last = performance.now();
    acc = sampleTime = samples = 0;
  } catch (e) {
    console.error(e);
    menu();
    modal(
      "error",
      "无法启动 3D 战场",
      "<p>请启用浏览器硬件加速，并检查 WebGL 2 支持。</p>" +
        btn("back", "返回", true),
      "ENGINE ERROR",
    );
  } finally {
    loading.hidden = true;
  }
}
function startMatch(
  play: boolean,
  practice: boolean,
  online: boolean,
  intro: boolean,
  lane?: 1 | -1,
) {
  app.match?.dispose();
  app.match = lane
    ? new LastRun(active().kit, lane)
    : intro
      ? new Induction(app.options.induction)
      : practice
        ? new Training(active().kit)
        : new Match(undefined, play ? app.options.mode : 0, {
            ...active().kit,
          });
  if (!online) app.match.difficulty = app.options.difficulty;
  if (app.match instanceof LastRun) {
    app.view.yaw = app.match.player.yaw;
    app.view.pitch = -0.052;
  }
  if (play && !practice && !lane) {
    const key = online ? app.net.id + "/" + app.net.room?.round : "";
    if (!online || key !== joined) app.options.shop.match++;
    joined = key;
    save();
  } else if (!practice && !lane) app.bench = new Bench();
}
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-do]");
  if (!b) return;
  const id = b.dataset.do!;
  if (id === "telemetry") {
    exportTelemetry();
    return;
  }
  sound.start();
  sound.play(640, 285, 0.12, 0.22);
  if (app.state === "garage") assemble(id);
  if (systemCommand(id)) return;
  operationCommand(id);
  deploymentCommand(id);
  if (id === "keys") keyMenu();
  if (id === "defaults") {
    app.options.bindings = defaults();
    save();
    keyMenu();
  }
  if (id.startsWith("bind-")) {
    keyMenu();
    app.capture = id.slice(5) as Action;
    $('[data-do="' + id + '"]').textContent = "…";
  }
  if (id === "settings") settings();
  if (id === "guide") guide();
  if (id === "home") menu();
  if (id === "back") back();
  if (id === "resume") resume();
});
function exportTelemetry() {
  app.recorder.export(
    app.match,
    app.match instanceof Training && app.match.crossfire
      ? "range/crossfire"
      : app.match instanceof LastRun
        ? app.match.lane === 1
          ? "last-run/east"
          : "last-run/west"
        : undefined,
  );
}
function systemCommand(id: string) {
  if (id === "language") {
    app.options.english = !english;
    if (!vault.usable || vault.conflict) {
      language(!english);
      refresh();
      return true;
    }
    save();
    void vault.queue.then(() => window.location.reload());
    return true;
  }
  if (id === "online") {
    app.net.open();
    return true;
  }
  if (id === "return-room") {
    app.net.draw();
    return true;
  }
  return false;
}
function operationCommand(id: string) {
  if (id === "operations") {
    if (app.state === "result") menu();
    operations();
  }
  if (id.startsWith("field-") || id.startsWith("mode-") || id === "shuffle") {
    if (id === "shuffle") {
      app.options.field =
        (app.options.field + 1 + Math.floor(Math.random() * 3)) % 4;
      app.options.mode =
        (app.options.mode + 1 + Math.floor(Math.random() * 4)) % 5;
    } else if (id.startsWith("field-"))
      app.options.field = Number(id.split("-")[1]);
    else app.options.mode = Number(id.split("-")[1]);
    save();
    operations();
  }
  if (id === "audio") {
    app.options.muted = !app.options.muted;
    if (!app.options.volume) {
      app.options.volume = 48;
      app.options.muted = false;
    }
    save();
  }
  if (id === "full") {
    (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch(() => {});
  }
}
function deploymentCommand(id: string) {
  if (id === "induction") void briefing();
  if (id === "run-brief") void runBrief();
  if (id === "run-east" || id === "run-west")
    void launch(true, false, false, false, id === "run-east" ? 1 : -1);
  if (id === "deploy-intro") void launch(true, false, false, true);
  if (id === "practice") void launch(true, true);
  if (id === "play" || id === "garage") void launch(id === "play");
}
connectControls({ pause, back, launch });
function frame(now: number) {
  requestAnimationFrame(frame);
  if (app.net.live && app.state === "pause" && app.net.game) {
    processEvents();
    sound.ambience();
    return;
  }
  if (app.state !== "garage" && app.state !== "play" && app.state !== "warm")
    return;
  const dt = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  if (app.state === "garage") {
    app.view.draw(app.match, dt, 0, app.preview);
    return;
  }
  if (app.state === "warm") {
    app.view.draw(app.match, dt, 0);
    return;
  }
  const next = pad.read(dt, pressed);
  app.stick = next;
  app.view.yaw += next.yaw;
  app.view.pitch = clamp(app.view.pitch + next.pitch, -1.15, 0.85);
  if (pressed.delete("KeyX")) app.view.swapShoulder(app.match);
  app.view.config = app.options;
  app.hud.bindings = app.options.bindings;
  app.hud.deploying = held.has("Space") || pad.previous.has("Space");
  app.view.recoil = app.options.recoil / 100;
  if (app.net.live) app.net.tick(dt, app.view.yaw, input, pressed.size > 0);
  else {
    acc += dt;
    while (acc >= step) {
      app.match.tick(input());
      acc -= step;
    }
  }
  processEvents();
  app.view.draw(app.match, dt, app.options.shake / 100);
  app.hud.draw(app.match, app.view, held.has("Tab") || pad.previous.has("Tab"));
  app.recorder.draw(app.match, pressed.size === 0);
  if (app.match.winner >= 0) result();
  adaptResolution(dt);
}
requestAnimationFrame(frame);
function adaptResolution(dt: number) {
  if (app.options.quality === 1) {
    samples++;
    sampleTime += dt;
    if (sampleTime > 2) {
      const fps = samples / sampleTime,
        scale = clamp(
          app.view.scale + (fps < 47 ? 0.18 : fps > 58 ? -0.08 : 0),
          1,
          1.78,
        );
      if (scale !== app.view.scale) {
        app.view.adapt(scale);
      }
      samples = sampleTime = 0;
    }
  }
}
function selectLocation(
  play: boolean,
  practice: boolean,
  intro: boolean,
  lane?: 1 | -1,
) {
  const location = play && !practice && !intro && !lane ? app.options.field : 0;
  if (lane)
    $("#load small").textContent = english ? "Last Delivery" : "末班运送";
  if (intro)
    $("#load small").textContent = english ? "Emergency Start" : "紧急启动";
  if (practice) $("#load small").textContent = tr("工坊试射");
  selectField(location);
  if (app.view && app.view.location !== location) {
    app.view = app.view.rebuild();
    app.view.settings(app.options.quality);
  }
}
