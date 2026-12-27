import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Drive, handling, tuning } from "../src/drive";
import { Match, idle, step, type Input } from "../src/match";
import { p, selectField } from "../src/arena";
await R.init();
selectField(0);
function contest(seed: number, x: number, z: number, loot = false) {
  const g = new Match(seed);
  const drivers = new Map<number, Input>();
  g.drivers = drivers;
  g.unlock = 1;
  for (const b of g.bots)
    drivers.set(b.id, {
      ...idle(),
      use: b.id === 0 || b.id === 3,
      coreOnly: !loot,
    });
  g.player.pos = p(0, 0, -x);
  g.boss.pos = p(0, 0, z);
  if (loot) g.drop("blade", p(0, 0.3, 0));
  g.tick(idle());
  const result = loot
    ? g.bots.find((b) => b.kit.right === "blade")?.id
    : g.carrier?.id;
  assert.equal(
    g.events.filter((e) => e.type === (loot ? "swap" : "take")).length,
    1,
  );
  g.dispose();
  return result;
}
for (const loot of [true, false]) {
  assert.equal(contest(21, 2.9, 1, loot), 3);
  assert.equal(contest(21, 1, 2.9, loot), 0);
  assert.equal(contest(21, 1, 1, loot), contest(21, 1, 1, loot));
  assert.equal(
    new Set([31, 888, 1274, 5000, 8800].map((s) => contest(s, 1, 1, loot)))
      .size,
    2,
  );
}
console.log(
  "Core and salvage contests: closest wins, ties replay and both seats can win",
);

{
  const g = new Match(9, 1),
    m = g.player;
  const move = { ...idle(), z: 1 };
  g.updateMech(m, move);
  assert.ok(m.speed > 0 && m.speed < 2);
  for (let n = 0; n < 5; n++) g.updateMech(m, move);
  assert.ok(m.speed > 7.7);
  g.updateMech(m, idle());
  assert.ok(m.speed > 0);
  for (let n = 0; n < 7; n++) g.updateMech(m, idle());
  assert.ok(m.speed < 0.001);
  g.updateMech(m, { ...move, classic: true });
  assert.ok(m.speed > 7.7);
  m.pos = p(0, 0.25, -32);
  m.vy = -7;
  m.drive.edge = 0;
  g.updateMech(m, { ...idle(), jump: true });
  for (let n = 0; n < 4; n++) g.updateMech(m, idle());
  assert.ok(m.vy > 10);
  g.dispose();
}
console.log("Drive ramps, braking, classic response and buffered jump passed");

{
  const g = new Match(120);
  g.drivers = new Map(g.bots.map((b) => [b.id, idle()]));
  g.player.pos = p();
  g.drivers.set(0, { ...idle(), coreOnly: true, use: true });
  g.tick(idle());
  assert.equal(g.carrier, null);
  for (let i = 0; i < 730; i++) g.tick(idle());
  assert.equal(g.carrier, g.player);
  g.player.pos = p(0, 0, -35);
  g.tick(idle());
  assert.equal(g.score[0], 0);
  g.player.pos = p(15, 0, 1);
  for (let i = 0; i < 365; i++) g.tick(idle());
  assert.equal(g.attune, 1);
  g.hurt(g.player, g.boss, "body", 300);
  g.boss.pos = p(15, 0, 1);
  g.drivers.set(3, { ...idle(), coreOnly: true, use: true });
  g.tick(idle());
  assert.ok(g.attune > 0.5 && g.attune < 0.51);
  assert.equal(g.carrier, g.boss);
  g.dispose();
}
{
  const g = new Match(217);
  for (let j = 0; j < 180; j++) g.tick(idle());
  assert.ok(
    g.drops.some((d) => d.owner === -1 && d.gear === "rail" && d.pos.z < 0),
  );
  g.dispose();
}
console.log(
  "Priming, relay requirements, interception and starter equipment passed",
);

{
  const jump = { ...idle(), jump: true };
  const d = new Drive();
  assert.equal(d.jump(idle(), true, step), false);
  for (let i = 0; i < 4; i++) d.jump(idle(), false, step);
  assert.equal(d.jump(jump, false, step), true, "jump 83 ms past an edge");
  assert.equal(d.jump(jump, false, step), false, "no fresh jump in midair");
  for (let i = 0; i < 9; i++) d.jump(idle(), false, step);
  assert.equal(d.jump(idle(), true, step), false, "expired buffered jump");
  const c = new Drive();
  c.jump(idle(), true, step);
  for (let i = 0; i < 6; i++) c.jump(idle(), false, step);
  assert.equal(c.jump(jump, false, step), false, "expired edge grace");
}
for (const type of ["light", "medium", "heavy"] as const) {
  const g = new Match(166, 1),
    m = g.player;
  if (type === "light") m.kit.left = "blade";
  if (type === "heavy") m.kit.legs = "tank";
  assert.equal(handling(m), tuning[type]);
  const move = { ...idle(), z: 1 };
  const first = m.drive.move(m, move, step, 9).vz;
  assert.ok(Math.abs(first - (step * 9) / tuning[type].start) < 1e-6);
  for (let n = 0; n < 12; n++) m.drive.move(m, move, step, 9);
  m.drive.move(m, { ...move, z: -1 }, step, 9);
  assert.ok(m.drive.z > 0 && m.drive.z < 9);
  g.updateMech(m, { ...move, dash: true });
  assert.ok(Math.abs(m.speed - tuning[type].dash) < 1e-5);
  assert.equal(m.energy, 100 - m.mass - tuning[type].cost);
  g.dispose();
}
for (const action of ["right", "left", "core"]) {
  const g = new Match(44, 0),
    m = g.player;
  g.unlock = 1;
  m.pos = p();
  g.drop("blade", p(-1.8, 0.2, 0), 4);
  g.drop("rail", p(2, 0.2, 0), 3);
  const aim = p(2, 0.2, 0);
  assert.equal(g.nearby(m, 3.2, aim)?.gear, "rail");
  g.tick({
    ...idle(),
    use: true,
    aim,
    alt: action === "left",
    coreOnly: action === "core",
  });
  if (action === "core") {
    assert.equal(g.carrier, m);
    assert.equal(m.salvage, 0);
  } else {
    assert.equal(g.carrier, null);
    assert.equal(m.kit[action === "left" ? "left" : "right"], "rail");
  }
  g.dispose();
}
console.log(
  "Edge grace, expired input, three mass bands, dash cost and reticle vs core selection passed",
);
