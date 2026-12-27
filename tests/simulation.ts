import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Match, idle, step } from "../src/match";
import { p, base, unit, delta } from "../src/arena";
await R.init();
const m = new Match(837),
  a = m.player,
  b = m.bots[3];
b.kit.right = "rail";
a.pos = p(0, 0, -7);
b.pos = p(0, 0, 0);
const arm = p(-1.14, 2.25, 0);
assert.equal(m.trace(a.eye, unit(delta(a.eye, arm)), 0).part, "right");
for (let i = 0; i < 7; i++) {
  a.cd.right = 0;
  m.shoot(a, "right", arm);
}
assert.equal(b.kit.right, "empty");
a.pos = p();
m.core = p(0, 0, 20);
m.use(a);
assert.equal(a.kit.right, "rail");
m.hurt(a, b, "left", 70);
m.hurt(a, b, "right", 70);
a.cd.right = 0;
m.shoot(a, "right", p(0, 2, 6));
assert.equal(m.events.at(-1)?.gear, "pulse");
m.carrier = a;
m.hurt(a, b, "body", 300);
assert.equal(m.carrier, null);
for (let i = 0; i < 302; i++) m.updateMech(a, idle());
assert.equal(a.hp, 220);
assert.equal(a.kit.right, "gat");
m.core = p(90, 0, 0);
m.tick(idle());
assert.equal(m.core.x, 0);
m.time = step;
m.tick(idle());
assert.ok(m.ot);
m.attune = 1;
m.carrier = a;
a.pos = base(0);
m.tick(idle());
assert.equal(m.winner, 0);
m.dispose();
const check = new Match(414),
  pilot = check.player;
pilot.pos = p(0, 0, -10);
for (let i = 0; i < 60; i++) {
  const gear = i % 2 ? "shot" : "rail";
  check.drop(gear, p(0, 0.3, -10));
  pilot.cd.use = 0;
  check.use(pilot, i % 2 === 1);
  assert.equal(pilot.kit[i % 2 ? "left" : "right"], gear);
  assert.ok(check.drops.length <= 36);
}
check.updateMech(pilot, { ...idle(), right: true });
assert.ok(pilot.charge.right > 0);
for (let j = 0; j < 21; j++) check.updateMech(pilot, idle());
assert.ok(check.events.some((e) => e.type === "fire" && e.gear === "rail"));
pilot.pos = p(19, 7, -1);
for (let i = 0; i < 75; i++) check.updateMech(pilot, idle());
assert.equal(pilot.pos.y, 5.6);
pilot.pos = p(19, 0, -1);
check.updateMech(pilot, { ...idle(), jump: true });
for (let i = 0; i < 75; i++) {
  check.updateMech(pilot, idle());
  assert.ok(pilot.pos.y < 1.7);
}
pilot.pos = p();
check.unlock = 1;
pilot.cd.use = 0;
check.use(pilot);
check.updateMech(pilot, { ...idle(), dash: true, skill: true });
assert.equal(pilot.dash, 0);
assert.equal(pilot.vy, 0);
check.score = [2, 1];
check.time = step;
check.tick(idle());
assert.equal(check.winner, 0);
check.dispose();
const ballistic = new Match(80);
const pilot2 = ballistic.player,
  foe = ballistic.bots[3];
pilot2.pos = p(0, 0, -12);
foe.pos = p();
pilot2.kit.back = "pod";
ballistic.shoot(pilot2, "skill", foe.eye);
assert.equal(foe.hp, 220);
for (let i = 0; i < 8; i++) ballistic.advanceMissiles();
assert.equal(foe.hp, 220);
assert.equal(ballistic.missiles.length, 1);
for (let i = 0; i < 18; i++) ballistic.advanceMissiles();
assert.equal(ballistic.missiles.length, 0);
assert.ok(foe.hp < 220);
const hp = foe.hp;
pilot2.pos = p(-10, 0, -30);
foe.pos = p(-10, 0, -20);
pilot2.cd.skill = 0;
ballistic.shoot(pilot2, "skill", foe.eye);
for (let i = 0; i < 22; i++) ballistic.advanceMissiles();
assert.equal(foe.hp, hp);
assert.equal(ballistic.events.at(-1)?.surface, "metal");
pilot2.pos = p(-3.99, 0, -25);
foe.pos = p(-5.5, 0, -19);
pilot2.kit.left = "rail";
ballistic.shoot(pilot2, "left", foe.eye);
assert.equal(foe.hp, hp);
assert.equal(ballistic.events.at(-1)?.surface, "metal");
ballistic.dispose();
// Credit the weapon that delivered the killing blow, including the launch-time owner of a missile.
for (const gear of ["shield", "rail", "pod"] as const) {
  for (const owner of [3, 4]) {
    const g = new Match(80),
      a = g.player,
      b = g.boss;
    a.pos = p(0, 0, -12);
    b.pos = p();
    b.hp = 1;
    a.kit.right = a.kit.left = "empty";
    g.drop(gear, a.pos, owner);
    g.use(a, false, g.drops.at(-1));
    g.shoot(a, gear === "pod" ? "skill" : "right", b.eye);
    if (gear === "pod") {
      a.kit.back = "jet";
      a.takenFrom.back = owner === 3 ? 4 : 3;
      for (let i = 0; i < 28; i++) g.advanceMissiles();
    }
    assert.ok(b.dead);
    const events = g.events.filter((e) => e.type === "counter");
    assert.equal(events.length, +(owner === 3 && gear !== "shield"));
    if (events.length) {
      assert.equal(events[0].gear, gear);
      assert.equal(events[0].victim, 3);
    }
    assert.equal(
      g.events.find((e) => e.type === "damage")?.stolen,
      gear !== "shield",
    );
    g.dispose();
  }
}
{
  const g = new Match(80),
    a = g.player,
    b = g.boss,
    c = g.bots[4];
  a.pos = p(0, 0, -12);
  b.pos = p();
  c.pos = p(2.2, 0, 0);
  c.hp = 1;
  a.kit.back = "pod";
  a.takenFrom.back = c.id;
  g.shoot(a, "skill", b.eye);
  for (let n = 0; n < 28; n++) g.advanceMissiles();
  assert.ok(c.dead);
  assert.equal(
    g.events.filter((e) => e.type === "counter" && e.victim === c.id).length,
    1,
  );
  g.dispose();
}
console.log(
  "Emergency pulse exclusion, original owner, direct and splash rocket credit after swap passed",
);
function replay(visualDraws: number) {
  const game = new Match(334);
  for (let i = 0; i < 520; i++) {
    for (let j = 0; j < visualDraws; j++) Math.random();
    game.tick(game.ai(game.player));
    game.events.length = 0;
  }
  const snap = game.bots.map((b) => [b.pos, b.hp, b.kit, b.energy, b.kills]);
  game.dispose();
  return snap;
}
assert.deepEqual(replay(0), replay(21));
console.log(
  "Salvage, overtime, missiles, cover and independent random streams OK",
);
for (let n = 0; n < 6; n++) {
  const g = new Match(315 + n);
  for (let i = 0; i < 60 * 530 && g.winner < 0; i++) {
    g.tick(n % 2 ? g.ai(g.player) : idle());
    g.events.length = 0;
  }
  console.log(
    n % 2 ? "auto" : "idle",
    g.score,
    Math.round(g.clock),
    g.bots.map((m) => [m.kills, m.captures, m.salvage]),
  );
  if (g.winner < 0)
    console.log(
      g.bots.map((b) => b.pos),
      g.core,
    );
  assert.ok(g.winner >= 0);
  g.dispose();
}
