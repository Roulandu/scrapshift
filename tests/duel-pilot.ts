import type { LastRun } from "../src/last-run";
import { idle } from "../src/match";
import { tuning } from "../src/drive";
export function openingShot(g: LastRun) {
  const a = g.player;
  const x = Math.sin(a.yaw),
    z = Math.cos(a.yaw);
  return g.trace(
    {
      x: a.pos.x + z * tuning.shoulder,
      y: 3.32,
      z: a.pos.z - x * tuning.shoulder,
    },
    { x, y: -0.052, z },
    0,
  );
}
export function duelInput(g: LastRun) {
  return g.clock > 1.55
    ? g.ai(g.player)
    : {
        ...idle(),
        yaw: g.player.yaw,
        aim: openingShot(g).end,
        right: true,
        focus: true,
      };
}
