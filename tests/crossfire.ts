import R from "@dimforge/rapier3d-compat";
import assert from "node:assert/strict";
import { Match, idle, step, type Loadout } from "../src/match";
import { p, distance, selectField } from "../src/arena";
import { Intent } from "../src/intent";
import { tuning } from "../src/drive";
import { Recorder } from "../src/recorder";
import { Training } from "../src/training";
await R.init();
selectField(0);
const kit: Loadout = {
  right: "gat",
  left: "shield",
  back: "pod",
  legs: "tank",
};
for (const team of [0, 1]) {
  const g = new Match(42),
    a = g.bots[team * 3],
    b = g.bots[3 - 3 * team],
    c = g.bots[b.id + 1];
  const hit = (s: typeof b) => g.hurt(a, s, "body", 3);
  a.pos = p();
  a.kit.back = "empty";
  a.cd.dash = 0.08;
  a.energy = 0;
  hit(b);
  hit(b);
  assert.equal(a.evadeUntil, 0);
  g.clock += 0.76;
  hit(c);
  assert.equal(a.evadeUntil, 0);
  g.clock += 0.2;
  hit(b);
  hit(c);
  assert.equal(a.evadeUntil, g.clock + tuning.evadeWindow);
  assert.equal(g.events.filter((e) => e.type === "crossfire").length, 1);
  const tap = { ...idle(), dash: true, x: team ? -1 : 1 };
  const input = team ? tap : new Intent().read(g, tap, new Set(["ShiftLeft"]));
  assert.ok(input.dash);
  g.updateMech(a, input);
  assert.ok(a.dash > 0);
  assert.equal(a.evadeUntil, 0);
  const hp = a.hp;
  hit(b);
  hit(c);
  assert.equal(a.hp, hp - 6);
  assert.equal(a.evadeUntil, 0);
  for (let i = 0; i < 13; i++) {
    g.clock += step;
    g.updateMech(a, idle());
  }
  assert.ok(Math.abs(a.pos.x) > 4 && Math.abs(a.pos.z) < 0.001);
  assert.equal(g.events.filter((e) => e.type === "evade").length, 1);
  g.clock += 6;
  hit(b);
  hit(c);
  assert.ok(a.evadeUntil > g.clock);
  g.clock += 1.2;
  g.updateMech(a, tap);
  assert.equal(a.dash, 0);
  g.clock += 6;
  g.carrier = a;
  hit(b);
  hit(c);
  assert.ok(a.evadeUntil <= g.clock);
  g.carrier = null;
  hit(b);
  assert.ok(a.evadeUntil > g.clock);
  g.carrier = a;
  g.updateMech(a, tap);
  assert.equal(a.dash, 0);
  assert.equal(a.evadeUntil, 0);
  g.carrier = null;
  a.dead = step;
  g.updateMech(a, idle());
  assert.equal(a.evadeReady, 0);
  assert.equal(a.evadeAim, undefined);
  g.dispose();
  for (const deficit of [-2, 0, 1, 2]) {
    const game = new Match(504);
    game.unlock = 1;
    game.linkedTeam = 1 - team;
    game.attune = 0.8;
    game.score[team] = Math.max(0, -deficit);
    game.score[1 - team] = Math.max(0, deficit);
    const m = game.bots[team * 3];
    m.pos = p();
    game.use(m);
    assert.equal(game.carrier, m);
    assert.ok(
      Math.abs(
        game.attune - (deficit === 2 ? 0.72 : deficit === 1 ? 0.56 : 0.4),
      ) < 1e-6,
    );
    const saved = game.attune;
    game.carrier = null;
    m.cd.use = 0;
    game.use(m);
    assert.equal(game.attune, saved);
    game.dispose();
  }
}
const g = new Training(kit);
g.cycle();
g.resetRange();
assert.ok(g.moving);
g.cycle();
for (const direction of [null, -1, 1, 0, null]) {
  g.resetRange();
  const stats = new Recorder();
  let fired = false;
  for (let n = 0; n < 150; n++) {
    const tap: boolean = direction != null && !fired && n >= 86;
    g.tick({ ...idle(), dash: tap, x: tap ? direction! : 0 });
    fired ||= tap;
    for (const e of g.events) stats.log(e, g.clock);
    g.events.length = 0;
  }
  console.log(
    "Drill",
    direction,
    g.volley,
    g.impacts,
    g.player.hp,
    g.player.pos.x,
    stats.stats.crossfires,
    stats.stats.evades,
  );
  assert.equal(g.volley, 2);
  assert.equal(stats.stats.crossfires, 1);
  assert.equal(g.impacts, direction === null ? 2 : 0);
  assert.equal(stats.stats.evades, direction === null ? 0 : 1);
  if (direction !== null) assert.ok(distance(g.player.pos, p(0, 0, -35)) > 4);
}
g.cycle();
g.resetRange();
assert.ok(!g.crossfire && !g.moving && g.bots[4].dead);
assert.equal(g.player.evadeUntil, 0);
assert.deepEqual(g.player.kit, kit);
g.dispose();
console.log(
  "Crossfire gates, damage during evasion, expiry, cooldown, core restrictions, mirrored steals and double volley passed",
);
