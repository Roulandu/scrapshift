import R from "@dimforge/rapier3d-compat";
import assert from "node:assert/strict";
import { Induction } from "../src/induction";
import { idle } from "../src/match";
import { distance, delta, unit } from "../src/arena";
await R.init();
for (const replay of [false, true]) {
  const g = new Induction(replay);
  const stages = new Set<number>();
  for (let j = 0; j < 60 * 65 && g.winner < 0; j++) {
    const m = g.player,
      q = g.goal,
      d = unit(delta(m.pos, q));
    const frame = { ...idle(), aim: q, focus: true, yaw: Math.atan2(d.x, d.z) };
    stages.add(g.phase);
    switch (g.phase) {
      case 0:
        g.tick({ ...idle(), dash: j === 0, z: j === 0 ? 1 : 0 });
        break;
      case 1:
      case 2:
      case 4:
        g.tick({ ...frame, right: true });
        break;
      default:
        g.tick({
          ...frame,
          x: d.x,
          z: d.z,
          use: !!g.cannon && distance(m.pos, q) < 2.8,
        });
    }
  }
  console.log(
    [...stages],
    g.winner,
    g.clock,
    g.player.pos,
    g.boss.hp,
    g.events.filter((e) => e.type === "counter"),
  );
  assert.ok(
    g.events.some(
      (e) => e.type === "damage" && e.source === 0 && e.stolen && e.amount! > 0,
    ),
  );
  assert.equal(stages.size, 6);
  assert.equal(g.winner, 0);
  assert.equal(g.events.filter((e) => e.recovered).length, replay ? 0 : 1);
  assert.equal(g.events.filter((e) => e.type === "counter").length, 1);
  g.dispose();
}
