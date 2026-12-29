// A deterministic firing range. Only the test harness replaces bot input with stationary targets.
import R from "@dimforge/rapier3d-compat";
import { Match, step, idle, type Input } from "../src/match";
import { p, delta, unit, length } from "../src/arena";
import { create } from "../src/render";
import { Hud } from "../src/hud";

async function createRange() {
  await R.init();
  const game = new Match(837),
    a = game.player,
    b = game.bots[3];
  game.ai = (m) => ({ ...idle(), yaw: m.yaw });
  b.kit.right = "rail";
  a.pos = p(0, 0, -9);
  b.pos = p(3.005, 0, 1);
  const view = await create(
    document.querySelector("#world")!,
    !!(window as any).gpuTest,
  );
  view.settings(2);
  const hud = new Hud(document.querySelector("#hud")!);
  const seen: string[] = [];
  const motion = { moving: false, rotating: false };
  const frame = (input?: Input) => {
    if (input) game.tick(input);
    for (const e of game.events) {
      seen.push(e.type + "/" + e.gear);
      view.event(e);
      hud.event(e, game.clock);
    }
    game.events.length = 0;
    const d = game.drops.find((d) => d.owner === 3 && d.gear === "rail");
    if (d) {
      motion.moving ||= length(d.body.linvel()) > 2;
      motion.rotating ||= length(d.body.angvel()) > 1;
    }
    view.draw(game, step, 0);
    hud.draw(game, view, false);
  };
  const aim = () => {
    view.pitch = Math.atan2(2.27 - 3.32, 10) - view.kick;
    view.yaw = -view.side;
    return view.aim(game);
  };
  const draw = (n: number) => {
    for (let i = 0; i < n; i++) frame();
  };
  for (let i = 0; i < 15; i++) {
    aim();
    frame({ ...idle(), focus: true });
  }
  return { draw, game, view, a, b, frame, aim, seen, motion, hud };
}
type RangeContext = Awaited<ReturnType<typeof createRange>>;
function recycleChecks({ view, frame }: RangeContext) {
  return {
    recycle() {
      let max = 0;
      const paintCallbacks = view.coats.refreshers.length;
      const gun = view.rigs[0].node("gun1")!;
      for (let n = 0; n < 20; n++) {
        const fresh = view.piece("blade", 0, -1, 0);
        const other = view.piece("shot", 4, -1, 0);
        fresh.dispose();
        other.dispose();
        view.reset();
        max = Math.max(max, view.coats.refreshers.length);
      }
      frame();
      return [
        gun.isDisposed(),
        gun.getTotalVertices() > 0,
        max <= paintCallbacks,
        !view.templates.has("M07/blade/0/-1/0"),
      ];
    },
  };
}
function cameraRouteChecks({ view, a, frame, aim }: RangeContext) {
  return {
    cameraRoute() {
      view.reset();
      a.focused = false;
      a.pos = p(0, 0, -13);
      frame();
      const near = [
        view.boom,
        view.cam.position.z,
        view.rigs[0].parts[0].visibility,
      ];
      a.pos = p(0, 0, -3);
      frame();
      const releasing = view.boom;
      for (let n = 0; n < 22; n++) frame();
      const right = view.cam.position.x;
      const wide = view.cam.fov;
      view.shoulder = -1;
      for (let n = 0; n < 20; n++) frame();
      const left = view.cam.position.x;
      a.focused = true;
      for (let n = 0; n < 12; n++) frame();
      return {
        near,
        releasing,
        right,
        left,
        wide,
        aim: view.cam.fov,
        boom: view.boom,
        visible: view.rigs[0].parts[0].visibility,
      };
    },
  };
}
function maneuversChecks({ game, view, a, b, hud, draw }: RangeContext) {
  return {
    thrust() {
      const engine = view.engine;
      let draws = 0;
      view.exhaust.pass.onApplyObservable.add(() => draws++);
      a.dash = 0.25;
      draw(4);
      const attached = view.exhaust.attached;
      a.dash = 0;
      draw(2);
      return [engine.isWebGPU, attached, draws, view.exhaust.attached];
    },
    intercept() {
      a.pos = p(0, 0, -9);
      a.focused = false;
      a.dead = 2.3;
      a.hp = 0;
      game.clock = 45;
      game.time = 435;
      game.unlock = 1;
      game.reset = 0;
      hud.notice = "";
      hud.until = 0;
      hud.numbers.clear();
      game.carrier = b;
      b.pos = p(11, 0, 12);
      game.attune = 1;
      game.score = [0, 1];
      view.reset();
      hud.reason = "R-13  /  电磁炮";
      draw(6);
      return [!!game.interceptPoint(a), game.interceptsLeft(0)];
    },
  };
}
function impactChecks({ view, a, b, hud }: RangeContext) {
  return {
    impactCheck() {
      const hit = {
        type: "hit",
        id: 0,
        pos: a.pos,
        dir: p(1, 0, 0),
        amount: 56,
      };
      view.rigs[0].root.rotation.y = 0;
      view.event(hit);
      const tilt = view.rigs[0].impactRoll;
      view.event({
        type: "fire",
        gear: "rail",
        id: 0,
        pos: a.eye,
        hit: true,
        surface: "armor",
        hand: "right",
        end: b.eye,
        dir: p(0, 0, 1),
      });
      const pause = view.rigs[0].hold[0];
      view.event({ type: "spawn", pos: a.pos, id: 0 });
      hud.hit = 0;
      hud.event({ type: "fire", id: 0, pos: a.eye, hit: true }, 4);
      const noFalseHit = hud.hit === 0;
      hud.event(
        {
          type: "damage",
          source: 0,
          id: 3,
          amount: 8,
          pos: b.eye,
          surface: "shield",
        },
        4,
      );
      return [
        tilt > 0,
        pause === 0.042,
        !view.rigs[0].hold[0] && !view.kickV,
        noFalseHit,
        hud.defended && hud.hit > 4,
      ];
    },
  };
}
function shoulderChecks({ game, view, a, frame, aim, draw }: RangeContext) {
  return {
    anchor() {
      const initial = view.aim(game).end;
      let error = 0;
      view.swapShoulder(game);
      for (let i = 0; i < 24; i++) {
        frame();
        const { pos, dir } = view.camera(a);
        const v = delta(pos, initial);
        const depth = v.x * dir.x + v.y * dir.y + v.z * dir.z;
        error = Math.max(
          error,
          Math.hypot(
            v.x - depth * dir.x,
            v.y - depth * dir.y,
            v.z - depth * dir.z,
          ),
        );
      }
      const hit = view.aim(game);
      return [error, hit.target?.id, hit.part, view.sideBlend];
    },
    returnShoulder() {
      view.swapShoulder(game);
      draw(24);
      return [view.sideBlend, view.yaw];
    },
    flex() {
      const r = view.rigs[3];
      r.absorb("right", 52);
      r.settle(0.04);
      const a = [...r.flex];
      r.settle(1.2);
      return [
        a[0] > 0.25,
        a.slice(1).every((x) => x === 0),
        r.flex.every((x) => Math.abs(x) < 0.001),
      ];
    },
  };
}
function railgunChecks({
  game,
  view,
  b,
  frame,
  aim,
  seen,
  motion,
}: RangeContext) {
  return {
    acquire() {
      const hit = aim();
      frame({ ...idle(), focus: true, aim: hit.end });
      return [
        hit.target?.id,
        hit.part,
        view.outlined?.name,
        view.rigs[0].node("right")!.visibility,
      ];
    },
    fire() {
      for (let i = 0; i < 95 && b.kit.right !== "empty"; i++) {
        const hit = aim();
        frame({ ...idle(), focus: true, right: true, aim: hit.end });
      }
      return [
        b.kit.right,
        game.drops.some((d) => d.owner === 3 && d.gear === "rail"),
        motion.moving,
        motion.rotating,
        seen.includes("break/rail"),
      ];
    },
    flight() {
      for (let i = 0; i < 15; i++) frame({ ...idle(), focus: true });
      const drop = game.drops.find((d) => d.owner === 3 && d.gear === "rail")!;
      return [drop.pos.y, view.loot.has(drop.id)];
    },
  };
}
function collectChecks({ game, view, a, b, frame, aim, seen }: RangeContext) {
  return {
    collect() {
      for (let i = 0; i < 190 && a.kit.right !== "rail"; i++) {
        const drop = game.drops.find((d) => d.owner === 3 && d.gear === "rail");
        if (!drop) break;
        const dir = unit(delta(a.pos, drop.pos));
        frame({
          ...idle(),
          x: dir.x,
          z: dir.z,
          use: game.nearby(a)?.id === drop.id,
        });
      }
      const ready = a.cd.right === 0;
      frame({ ...idle(), right: true, aim: b.eye });
      const charged = a.charge.right > 0;
      for (let j = 0; j < 22; j++) frame({ ...idle(), aim: b.eye });
      return [
        a.kit.right,
        view.rigs[0].node("gun1")?.name,
        ready,
        charged,
        seen.includes("fire/rail"),
      ];
    },
  };
}
async function run() {
  const range = await createRange();
  return {
    draw: range.draw,
    ...recycleChecks(range),
    ...cameraRouteChecks(range),
    ...maneuversChecks(range),
    ...impactChecks(range),
    ...shoulderChecks(range),
    ...railgunChecks(range),
    ...collectChecks(range),
  };
}
Object.assign(window, { range: run() });
