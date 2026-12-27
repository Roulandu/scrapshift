import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Match, idle, slots } from "../src/match";
import { p } from "../src/arena";
import {
  choices,
  restore,
  fit,
  factory,
  scheme,
  profile,
  backup,
  parseBackup,
  migrate,
  recover,
  channel,
} from "../src/workshop";
import { armor } from "../src/armor";
await R.init();
const old = migrate({
  games: 12,
  wins: 7,
  quality: 2,
  collections: ["blade", "blade", "empty", "gat", "jet", "fake"],
});
assert.equal(old.shop.parts.length, 3);
assert.equal(old.wins, 7);
assert.equal(old.games, 12);
assert.equal(migrate(old).shop.parts.length, 3);
const shop = old.shop,
  d = shop.designs[0];
shop.match++;
const rail = recover(shop, "rail", 3, 0, 0),
  second = recover(shop, "rail", 4, 2, 1);
assert.ok(fit(d, "right", "rail", rail));
assert.ok(!fit(d, "back", "rail", rail));
assert.ok(fit(d, "left", "rail", rail));
assert.deepEqual(d.serial, { left: rail.id });
fit(d, "right", "rail", second);
assert.notEqual(
  channel(d, "left", shop.parts).main,
  channel(d, "right", shop.parts).main,
);
for (let i = 0; i < 8; i++) {
  d.paint = scheme(i);
  assert.deepEqual(restore(shop), shop);
}
assert.throws(() => restore({ ...shop, parts: [] }));
assert.throws(() => restore({ ...shop, active: 3 }));
const bad = structuredClone(shop);
bad.designs[0].paint.main = '"><img>';
assert.throws(() => restore(bad));
assert.throws(() => parseBackup("{}"));
assert.deepEqual(parseBackup(backup(old)).shop, shop);
let n = 0;
for (const right of choices.right)
  for (const left of choices.left)
    for (const back of choices.back)
      for (const legs of choices.legs) {
        const kit = { right, left, back, legs };
        const g = new Match(832, 0, kit),
          m = g.player;
        assert.deepEqual(m.kit, kit);
        if (right === "shield" && left === "shield") {
          g.updateMech(m, { ...idle(), right: true });
          assert.ok(
            g.events.some((e) => e.type === "fire" && e.gear === "pulse"),
          );
        }
        m.kit.left = "empty";
        m.dead = 0.001;
        g.updateMech(m, idle());
        assert.deepEqual(m.kit, kit);
        assert.notEqual(m.kit, kit);
        g.dispose();
        n++;
      }
console.log(n, "compatible loadouts deployed and respawned");
const g = new Match(411),
  a = g.player,
  b = g.bots[3];
b.kit.right = "rail";
b.pos = p(0, 0, -29);
g.hurt(b, a, "right", 70);
let drop = g.drops.find((d) => d.owner === 3 && d.gear === "rail")!;
assert.ok(drop);
a.pos = { ...drop.pos };
g.use(a);
assert.ok(
  g.events.some((e) => e.recovered && e.gear === "rail" && e.source === 3),
);
assert.ok(a.registered.right);
assert.ok(g.drops.find((d) => d.gear === "gat" && d.owner === 0)?.registered);
g.hurt(a, b, "right", 69);
drop = g.drops.find((d) => d.owner === 0 && d.gear === "rail")!;
assert.ok(drop.registered);
g.remove(g.drops.find((d) => d.owner === 0 && d.gear === "gat")!);
b.pos = { ...drop.pos };
g.use(b);
assert.equal(b.kit.right, "rail");
g.hurt(b, a, "right", 70);
drop = g.drops.find((d) => d.owner === 3 && d.gear === "rail")!;
assert.ok(drop.registered);
a.cd.use = 0;
a.pos = { ...drop.pos };
g.use(a);
assert.equal(a.kit.right, "rail");
assert.equal(g.events.filter((e) => e.recovered).length, 1);
g.dispose();
console.log(
  "Enemy module capture, player loss, AI salvage, repeat capture without duplicate credit passed",
);
for (const part of [
  "bulwark",
  "aero",
  "monocular",
  "ranger",
  "drive",
  "tank",
  "pod",
  "rail",
  "blade",
  "shot",
] as const) {
  for (const lod of [0, 1])
    for (const sign of [-1, 1]) {
      const k = armor(part, 0, sign, lod);
      assert.ok(k.xyz.length > 0);
      for (const buf of [k.n, k.uv, k.tan, k.rgb, k.xyz])
        assert.ok(buf.every(Number.isFinite));
      assert.ok(k.indices.every((x) => x >= 0 && 3 * x < k.xyz.length));
    }
}
console.log(
  "Shell geometry, paints, serial transfer, validation and legacy migration checks passed",
);

{
  const battle = new Match(411);
  battle.drivers = new Map([
    [0, idle()],
    [3, idle()],
  ]);
  const alpha = battle.player,
    bravo = battle.bots[3];
  bravo.kit.right = "rail";
  battle.markStarting(alpha);
  battle.markStarting(bravo);
  bravo.pos = p(0, 0, -29);
  battle.hurt(bravo, alpha, "right", 70);
  const rail = battle.drops.find((d) => d.owner === 3 && d.gear === "rail")!;
  assert.equal(rail.issued, 3);
  battle.clock = rail.ready;
  bravo.pos = { ...rail.pos };
  battle.use(bravo);
  assert.equal(bravo.kit.right, "rail");
  assert.equal(battle.events.filter((e) => e.recovered).length, 0);
  battle.hurt(bravo, alpha, "right", 70);
  const detached = battle.drops.find(
    (d) => d.owner === 3 && d.gear === "rail",
  )!;
  assert.equal(detached.issued, 3);
  alpha.pos = { ...detached.pos };
  battle.use(alpha);
  assert.equal(alpha.kit.right, "rail");
  assert.equal(alpha.issued.right, undefined);
  assert.equal(
    battle.events.filter((e) => e.recovered && e.source === 3).length,
    1,
  );
  battle.dispose();
  console.log(
    "Network loadout: own recovery earns nothing, enemy capture credited once",
  );
}
