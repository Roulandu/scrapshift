import R from "@dimforge/rapier3d-compat";
import { Match, idle } from "../src/match";
import { fields, rules } from "../src/operations";
import {
  p,
  field,
  selectField,
  floor,
  pads,
  sectors,
  distance,
} from "../src/arena";
import assert from "node:assert/strict";
await R.init();
for (let map = 0; map < fields.length; map++) {
  selectField(map);
  for (const q of [...pads, ...sectors])
    assert.equal(
      floor(q.x, q.z, 0.9),
      0,
      "point inside terrain " + map + " " + q.x + " " + q.z,
    );
  for (let mode = 0; mode < rules.length; mode++) {
    const g = new Match(830 + mode, mode);
    for (const b of g.bots) assert.equal(floor(b.pos.x, b.pos.z, 0.9), 0);
    for (const d of g.drops) assert.equal(floor(d.pos.x, d.pos.z, 0.42), 0);
    let taken = false,
      moved = false,
      spotted = false;
    for (let i = 0; i < (g.rule.duration + 90) * 60 && g.winner < 0; i++) {
      g.tick(g.ai(g.player));
      g.events.length = 0;
      if (g.tags.length) taken = true;
      if (g.sector) moved = true;
      if (g.bombs.length) spotted = true;
      if (mode) assert.equal(g.carrier, null);
    }
    console.log(
      field,
      g.rule.name,
      g.score.join("/"),
      Math.round(g.clock),
      "s",
      g.winner,
      "boss",
      g.boss.hp.toFixed(0),
      "kills",
      g.bots.map((b) => b.kills).join(","),
    );
    if (g.winner < 0) console.log(g.bots.map((m) => m.pos));
    assert.ok(g.winner >= 0);
    if (mode === 3) assert.ok(taken);
    if (mode === 2) assert.ok(moved);
    if (mode === 4) assert.ok(spotted);
    g.dispose();
  }
}
selectField(0);

for (const map of [1, 2, 3]) {
  selectField(map);
  const g = new Match(142, 1),
    m = g.player;
  m.immune = 0;
  m.pos = { ...pads[0] };
  m.energy = 12;
  m.cd.dash = 3;
  if (map === 2) {
    g.clock = 7.1;
    g.objectives();
    assert.equal(m.hp, m.maxHp);
    g.clock = 8.3;
    g.objectives();
    g.objectives();
    assert.equal(m.hp, m.maxHp - 41);
  } else {
    g.updateMech(m, idle());
    if (map === 1) assert.ok(m.vy > 18);
    else {
      assert.equal(m.energy, 100);
      assert.equal(m.cd.dash, 0);
    }
  }
  g.dispose();
}
selectField(0);
{
  const g = new Match(1, 3);
  g.tags = [{ id: 5, team: 0, pos: { ...g.player.pos }, until: 2 }];
  g.objectives();
  assert.equal(g.tags.length, 0);
  assert.deepEqual(g.score, [0, 0]);
  g.tags = [{ id: 6, team: 1, pos: { ...g.player.pos }, until: 2 }];
  g.objectives();
  assert.deepEqual(g.score, [1, 0]);
  g.tags = [{ id: 7, team: 1, pos: { ...g.player.pos }, until: 2 }];
  g.clock = 3;
  g.objectives();
  assert.deepEqual(g.score, [1, 0]);
  assert.equal(g.tags.length, 0);
  g.dispose();
}
{
  const g = new Match(1, 2);
  g.player.pos = p();
  g.bots[5].pos = p(2, 0, 0);
  for (let n = 0; n < 61; n++) g.objectives();
  assert.deepEqual(g.score, [0, 0]);
  assert.equal(g.occupation, 2);
  g.bots[5].pos = p(18, 0, 0);
  for (let n = 0; n < 61; n++) g.objectives();
  assert.deepEqual(g.score, [1, 0]);
  g.clock = 25;
  g.objectives();
  assert.equal(g.sector, 1);
  g.dispose();
}
for (const mode of [1, 2, 3, 4]) {
  const g = new Match(1, mode);
  g.time = 0.001;
  g.tick(idle());
  if (mode === 4) assert.equal(g.winner, 1);
  else {
    assert.ok(g.ot);
    g.award(0);
    assert.equal(g.winner, 0);
  }
  g.dispose();
}
console.log(
  "Launch, thermal vent, charge, denial, expiration, contest, rotation and timeout checks passed",
);
