import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Match, idle, step, durability } from "../src/match";
import { p, base, distance, selectField, clear } from "../src/arena";
import { Intent } from "../src/intent";
import { stickPair } from "../src/bindings";
import { Recorder } from "../src/recorder";
await R.init();
selectField(0);
const create = () => {
  const g = new Match(849, 0);
  g.unlock = 1;
  g.drivers = new Map(g.bots.map((m) => [m.id, idle()]));
  return g;
};
{
  const g = create(),
    a = g.player,
    b = g.boss;
  a.dead = 3;
  a.deaths = 2;
  a.kit.left = "empty";
  a.hp = 0;
  a.callsign = "PILOT";
  b.kit.right = "rail";
  b.takenFrom.right = 2;
  b.issued.right = 2;
  b.kit.back = "empty";
  b.armor.right = 1;
  b.energy = 0;
  b.cd.dash = 4;
  b.pos = base(1);
  g.usedIntercept = [1, 1];
  g.carrier = b;
  g.attune = 1;
  g.tick(idle());
  assert.deepEqual(g.score, [0, 1]);
  assert.deepEqual(g.usedIntercept, [0, 0]);
  assert.equal(a.callsign, "PILOT");
  assert.equal(a.kit.left, "shield");
  assert.equal(a.deaths, 2);
  assert.equal(b.captures, 1);
  assert.equal(b.kit.right, "rail");
  assert.equal(b.takenFrom.right, 2);
  assert.equal(b.issued.right, 2);
  assert.equal(b.kit.back, "jet");
  assert.equal(b.cd.dash, 0);
  for (const m of g.bots) {
    assert.equal(m.dead, 0);
    assert.equal(m.hp, m.maxHp);
    assert.equal(m.energy, 100);
    assert.deepEqual(m.armor, durability);
  }
  assert.equal(g.events.filter((e) => e.type === "spawn").length, 6);
  g.dispose();
}
for (const team of [0, 1]) {
  const g = create(),
    a = g.bots[team * 3],
    b = g.bots[(1 - team) * 3];
  g.carrier = b;
  b.pos = p(0, 0, team ? -16 : 16);
  a.dead = step;
  assert.equal(g.interceptPoint(a), undefined);
  g.score[b.team] = 1;
  assert.equal(g.interceptsLeft(team), 3);
  assert.ok(g.interceptPoint(a));
  g.score[b.team] = 0;
  g.attune = 1;
  g.updateMech(a, idle());
  assert.equal(g.usedIntercept[team], 0);
  a.dead = step;
  const q = g.interceptPoint(a)!;
  assert.ok(q);
  for (const x of g.bots.filter((x) => x.team !== team)) {
    const d = distance(x.pos, q);
    assert.ok(d >= 15 && (d >= 32 || !clear(x.eye, p(q.x, 2.5, q.z))));
  }
  g.updateMech(a, { ...idle(), boost: true });
  assert.deepEqual(a.pos, q);
  const aim = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
  assert.ok(Math.abs(a.yaw - aim) < 1e-6 && a.immune > 0 && a.forwardSpawn);
  const spawn = g.events
    .filter((e) => e.type === "spawn" && e.id === a.id)
    .at(-1)!;
  assert.ok(Math.abs(spawn.dir!.x - Math.sin(aim)) < 1e-6);
  g.updateMech(a, { ...idle(), yaw: aim, aim: b.eye, right: true });
  assert.equal(a.immune, 0);
  a.pos = q;
  assert.equal(g.interceptsLeft(team), 0);
  assert.equal(g.interceptPoint(a), undefined);
  assert.equal(g.events.filter((e) => e.type === "intercept").length, 1);
  g.usedIntercept[team] = 0;
  const side = team ? -1 : 1;
  g.bots
    .filter((m) => m.team !== team)
    .forEach((m, i) => {
      const [x, z] = [
        [-12, 8],
        [11, 8],
        [-2, -11],
      ][i];
      m.pos = p(x * side, 0, z * side);
    });
  assert.equal(g.interceptPoint(a), undefined);
  a.dead = step;
  g.updateMech(a, { ...idle(), boost: true });
  assert.equal(g.usedIntercept[team], 0);
  g.dispose();
}
{
  const g = create(),
    a = g.player,
    b = g.boss;
  g.carrier = b;
  g.linkedTeam = 1;
  g.attune = 1;
  b.pos = p(0, 0, 1);
  b.armor.back = 1;
  g.hurt(b, a, "back", 8);
  assert.equal(g.carrier, null);
  assert.ok(b.hp > 0);
  assert.ok(!g.canTake(b));
  assert.equal(g.loose, 14);
  const log = new Recorder();
  for (const e of g.events) log.log(e, g.clock);
  assert.equal(log.stats.forcedDrops, 1);
  a.pos = p(0, 0, 1);
  g.use(a);
  assert.equal(g.carrier, a);
  assert.equal(g.attune, 0.5);
  g.events.length = 0;
  b.immune = 1;
  g.hurt(b, a, "body", 44);
  assert.equal(g.events.length, 0);
  b.immune = 0;
  b.shield = true;
  b.yaw = 0;
  a.pos.z += 2;
  g.hurt(b, a, "body", 40);
  assert.equal(g.events.find((e) => e.type === "damage")?.surface, "shield");
  g.dispose();
}
{
  const g = create(),
    m = g.player,
    buffer = new Intent(),
    read = (i = {}, ...keys: string[]) =>
      buffer.read(g, { ...idle(), ...i }, new Set(keys));
  m.cd.dash = 0.06;
  assert.ok(!read({ dash: true, x: 1 }, "ShiftLeft").dash);
  m.cd.dash = 0.012;
  const next = read({ z: 1 });
  assert.ok(next.dash);
  assert.equal(next.x, 1);
  assert.equal(next.z, 0);
  assert.ok(!read().dash);
  m.cd.dash = 0.06;
  read({ dash: true }, "ShiftLeft");
  buffer.clear();
  m.cd.dash = 0;
  assert.ok(!read().dash);
  m.cd.dash = 0.15;
  read({ dash: true }, "ShiftLeft");
  m.cd.dash = 0;
  assert.ok(!read().dash);
  m.kit.right = "shot";
  m.cd.right = 0.07;
  read({ right: true }, "M0");
  m.cd.right = 0;
  assert.equal(read().right, true);
  m.cd.right = 0.07;
  read({ right: true }, "M0");
  m.kit.right = "rail";
  m.cd.right = 0;
  assert.ok(!read().right);
  m.cd.ram = 0.05;
  read({ ram: true }, "KeyF");
  g.clock += 0.11;
  m.cd.ram = 0;
  assert.ok(!read().ram);
  g.drop("rail", p(0, 0, -31.3));
  read({ use: true, alt: true });
  m.pos.z += 1;
  assert.equal(read().alt, true);
  assert.ok(!read().use);
  m.pos.z -= 1;
  read({ use: true });
  g.remove(g.drops.at(-1)!);
  g.drop("blade", p(0, 0, -33));
  assert.ok(!read().use);
  m.pos = p(0, 0, -3.5);
  read({ use: true, coreOnly: true });
  m.pos.z += 1;
  assert.equal(read().coreOnly, true);
  g.dispose();
}
// Reproduce exact cooldown remainders, including the tick which is a few ULPs above step.
for (const [action, key, full] of [
  ["ram", "KeyF", 1.6],
  ["skill", "KeyQ", 2],
  ["dash", "ShiftLeft", 0.82],
] as const) {
  for (const lead of [1, 2, 3, 4, 5, 6]) {
    const g = create(),
      m = g.player,
      buffer = new Intent();
    m.cd[action] = full;
    while (m.cd[action] > step * lead + 1e-6) m.cd[action] -= step;
    assert.ok(m.cd[action] <= 0.1 + 1e-6);
    let triggers = 0;
    for (let j = 0; j < 9; j++) {
      const i = buffer.read(
        g,
        { ...idle(), [action]: j === 0 },
        new Set(j ? [] : [key]),
      );
      g.updateMech(m, i);
      g.clock += step;
      if (m.cd[action] === full) triggers++;
    }
    assert.equal(triggers, 1, action + " " + lead + " ticks before cooldown");
    g.dispose();
  }
}
assert.deepEqual(stickPair(0.1, -0.1), [0, 0]);
assert.ok(Math.abs(Math.hypot(...stickPair(1, 1)) - 1) < 1e-6);
assert.ok(stickPair(0.5, 0, true)[0] < stickPair(0.5, 0)[0]);
console.log(
  "Synchronized refit, safe mirrored intercepts, drop lockout, armor, action queue, pickup identity and stick response passed",
);
