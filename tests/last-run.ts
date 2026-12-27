import { openingShot, duelInput } from "./duel-pilot";
import R from "@dimforge/rapier3d-compat";
import assert from "node:assert/strict";
import { LastRun } from "../src/last-run";
import { idle, type Loadout } from "../src/match";
import { tuning } from "../src/drive";
import { wall, p, offset } from "../src/arena";
import { floor, clear, selectField } from "../src/arena";

import { Recorder } from "../src/recorder";
await R.init();
selectField(0);
const kit: Loadout = {
  right: "gat",
  left: "shield",
  back: "jet",
  legs: "spring",
};
for (const lane of [1, -1] as const) {
  for (const play of ["idle", "counter", "timeout"]) {
    const g = new LastRun(kit, lane),
      a = g.player,
      b = g.boss,
      stats = new Recorder();
    assert.deepEqual(g.score, [2, 2]);
    assert.equal(g.bots.filter((b) => !b.dead).length, 2);
    assert.equal(g.carrier, b);
    assert.equal(g.drops.length, 1);
    assert.ok(clear(a.eye, b.eye));
    assert.equal(floor(a.pos.x, a.pos.z, 0.88), 0);
    assert.equal(floor(g.drops[0].pos.x, g.drops[0].pos.z, 0.4), 0);
    // Check ADS and its approach. A short boom can hit side cover even if a long one clears.
    for (let range = 3.9; range <= 5.2; range += 0.1)
      assert.ok(
        wall(
          p(a.pos.x, 3.32, a.pos.z),
          offset(
            p(),
            a.yaw,
            tuning.shoulder,
            range * Math.sin(0.052),
            -range * Math.cos(0.052),
          ),
          0.18,
        ) > 1.035,
      );
    if (play === "timeout") g.time = 0.001;
    while (g.winner < 0 && g.clock < 91) {
      if (!g.clock) assert.equal(openingShot(g).part, "back");
      g.tick(play === "counter" ? duelInput(g) : { ...idle(), yaw: a.yaw });
      for (const e of g.events) {
        assert.ok(!e.recovered);
        stats.log(e, g.clock);
      }
      g.events.length = 0;
    }
    assert.equal(g.winner, play === "counter" ? 0 : 1);
    assert.equal(g.expired, play === "timeout");
    if (play === "counter") {
      assert.ok(g.firstSteal && g.secured);
      assert.ok(stats.stats.forcedDrops > 0);
      assert.deepEqual(g.score, [3, 2]);
    }
    const end = g.clock;
    g.tick(idle());
    assert.equal(g.clock, end);
    assert.equal(kit.right, "gat");
    console.log(
      "Duel",
      lane,
      play,
      g.winner,
      g.score,
      +end.toFixed(2),
      stats.stats.forcedDrops,
    );
    g.dispose();
  }
}
