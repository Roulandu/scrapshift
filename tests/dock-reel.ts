// Reproduce the benchmark with the real renderer, HUD and audio. Seat 0 uses normal bot decisions.
import R from "@dimforge/rapier3d-compat";
import { LastRun } from "../src/last-run";
import { duelInput } from "./duel-pilot";
import { Match, step } from "../src/match";
import { create } from "../src/render";
import { Hud } from "../src/hud";
import { Sound } from "../src/sound";
async function prepare() {
  await R.init();
  const world = document.querySelector<HTMLCanvasElement>("#world")!;
  const hud = new Hud(document.querySelector<HTMLCanvasElement>("#hud")!);
  const view = await create(world, false);
  const g = (window as any).duel
    ? new LastRun(
        { right: "gat", left: "shield", back: "jet", legs: "spring" },
        1,
      )
    : new Match(840, 0);
  if (g instanceof LastRun) {
    view.yaw = g.player.yaw;
    view.pitch = -0.052;
  }
  view.settings(2);
  const sound = new Sound();
  view.draw(g, 0, 0);
  return async () => {
    const { rec, c, out, finish } = await createRecorder(sound);
    const { frames, events } = await captureFrames(
      g,
      world,
      hud,
      view,
      sound,
      rec,
      c,
      out,
    );
    rec.stop();
    await finish();
    const data = {
      seed: g instanceof LastRun ? 7403 : 840,
      score: g.score,
      simulationSeconds: g.clock,
      frames,
      events,
    };
    g.dispose();
    return data;
  };
}
(window as any).reel = prepare();

async function createRecorder(sound: Sound) {
  sound.start();
  const tap = sound.context!.createMediaStreamDestination();
  sound.master!.connect(tap);
  await sound.context!.resume();
  const out = document.createElement("canvas");
  out.width = innerWidth;
  out.height = innerHeight;
  const c = out.getContext("2d")!;
  const stream = out.captureStream(30);
  stream.addTrack(tap.stream.getAudioTracks()[0]);
  const rec = new MediaRecorder(stream, {
    mimeType: "video/webm;codecs=vp8,opus",
    videoBitsPerSecond: 4400000,
  });
  let saved = Promise.resolve();
  const end = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.ondataavailable = (e) => {
    saved = saved.then(async () => {
      const reader = new FileReader();
      const done = new Promise<void>((yes, no) => {
        reader.onload = () => yes();
        reader.onerror = no;
      });
      reader.readAsDataURL(e.data);
      await done;
      await (window as any).saveChunk(String(reader.result).split(",").at(-1));
    });
  };
  return {
    c,
    out,
    rec,
    async finish() {
      await end;
      await saved;
    },
  };
}
const highlights = ["score", "take", "intercept", "swap", "boom", "counter"];
async function captureFrames(
  g: Match,
  world: HTMLCanvasElement,
  hud: Hud,
  view: Awaited<ReturnType<typeof create>>,
  sound: Sound,
  rec: MediaRecorder,
  c: CanvasRenderingContext2D,
  out: HTMLCanvasElement,
) {
  const events: unknown[] = [];
  let last = performance.now(),
    acc = 0,
    frames = 0;
  rec.start(1500);
  await new Promise<void>((done, reject) => {
    function frame(t: number) {
      try {
        const dt = Math.max(0, Math.min((t - last) / 1000, 0.15));
        last = t;
        acc += dt;
        while (acc >= step) {
          g.tick(g instanceof LastRun ? duelInput(g) : g.ai(g.player));
          acc -= step;
          for (const e of g.events) {
            if (
              highlights.includes(e.type) &&
              (!e.id || e.type === "score" || e.type === "take")
            )
              events.push([+g.clock.toFixed(2), e.type, e.id, e.gear]);
            view.event(e);
            hud.event(e, g.clock);
            sound.effect(e, g.player);
          }
          g.events.length = 0;
        }
        sound.ambience(g.player, true);
        view.yaw = g.player.yaw;
        view.pitch = g instanceof LastRun && g.clock <= 1.55 ? -0.052 : -0.11;
        view.draw(g, dt, 0.35);
        hud.deploying = !!g.player.dead;
        hud.draw(g, view, false);
        c.drawImage(world, 0, 0, out.width, out.height);
        c.drawImage(hud.canvas, 0, 0);
        frames++;
        if (g instanceof LastRun ? g.winner >= 0 : g.clock >= 90.25) done();
        else requestAnimationFrame(frame);
      } catch (e) {
        reject(e);
      }
    }
    requestAnimationFrame(frame);
  });
  return { frames, events };
}
