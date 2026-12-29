import { verifyFirstJoin } from "./protocol-join";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Match, idle } from "../src/match";
import { p, selectField, distance } from "../src/arena";
import {
  snapshot,
  Replica,
  encodeInput,
  decodeInput,
  type Lobby,
} from "../src/protocol";

await R.init();
await verifyFirstJoin();
for (const bad of [
  [],
  [1, 1, 0, 1, 1, 1],
  [1, 1, 0, Infinity, 2, 3, 1],
  [1, 1, 0, 1, 2, 300, 1],
  [1, 1, 0, 1, 2, 3, "1"],
])
  assert.equal(decodeInput(bad), undefined);
for (const map of [0, 1, 2, 3]) {
  selectField(map);
  const g = new Match(122, 2);
  const room: Lobby = {
    type: "room",
    id: "ABCD23",
    host: 0,
    round: 1,
    map,
    mode: 2,
    phase: "playing",
    seats: g.bots.map((b) => ({
      name: "Pilot" + b.id,
      live: true,
      loaded: true,
      helmet: 1,
      shoulder: 2,
    })),
  };
  g.score = [13, 37];
  g.usedIntercept = [0, 2];
  g.winner = 1;
  g.bots[4].forwardSpawn = true;
  g.bots[4].evadeUntil = 1.15;
  g.bots[5].evadeEnd = 0.29;
  g.linkedTeam = 1;
  g.emit("evade", g.bots[5], undefined, { dir: p(1, 0, 0) });
  g.events.push({
    type: "spawn",
    id: 4,
    pos: g.bots[4].pos,
    dir: p(0.8, 0, -0.6),
  });
  g.carrier = g.bots[4];
  g.sector = 1;
  g.occupation = 0;
  g.tags = [{ id: 3, pos: p(5, 2, -7), team: 1, until: 50 }];
  g.events.push({
    id: 4,
    type: "swap",
    pos: p(2, 1, -8),
    gear: "rail",
    source: 2,
    recovered: true,
  });
  for (let seat = 0; seat < 6; seat++) {
    const game = new Match(3, 2),
      r = new Replica(seat),
      flip = seat >= 3,
      s = flip ? -1 : 1;
    const f = JSON.parse(JSON.stringify(snapshot(g, 1)));
    r.receive(game, f, room);
    const b = g.bots[seat];
    assert.equal(game.player.callsign, "Pilot" + seat);
    assert.ok(
      distance(game.player.pos, p(s * b.pos.x, 0, s * b.pos.z)) < 0.001,
    );
    assert.equal(game.score[0], flip ? 37 : 13);
    assert.deepEqual(game.usedIntercept, flip ? [2, 0] : [0, 2]);
    assert.equal(game.winner, flip ? 0 : 1);
    assert.equal(game.bots[r.remap(4)].forwardSpawn, true);
    assert.equal(game.bots[r.remap(4)].evadeUntil, 1.15);
    assert.equal(game.bots[r.remap(5)].evadeEnd, 0.29);
    assert.equal(game.linkedTeam, flip ? 0 : 1);
    assert.equal(game.events.find((e) => e.type === "evade")?.dir?.x, s);
    assert.deepEqual(
      game.events.find((e) => e.type === "spawn")?.dir,
      p(s * 0.8, 0, -0.6 * s),
    );
    assert.equal(game.occupation, flip ? 1 : 0);
    assert.equal(game.carrier!.id, r.remap(4));
    assert.equal(game.tags[0].pos.x, s * 5);
    assert.equal(game.tags[0].team, flip ? 0 : 1);
    assert.ok(distance(game.zone, p(s * g.zone.x, 0, s * g.zone.z)) < 0.001);
    assert.equal(
      game.events.filter((e) => e.recovered).length,
      seat === 4 ? 1 : 0,
    );
    assert.equal(game.events.at(-1)!.source, r.remap(2));
    const cmd = decodeInput(
      encodeInput(
        {
          ...idle(),
          x: 0.7,
          z: -0.3,
          yaw: 0.3,
          aim: p(-5, 1, 10),
          right: true,
          dash: true,
          use: true,
          coreOnly: true,
        },
        flip,
      ),
    )!;
    assert.equal(cmd.coreOnly, true);
    assert.equal(cmd.use, true);
    assert.equal(cmd.right, true);
    assert.equal(cmd.dash, true);
    assert.equal(cmd.x, s * 0.7);
    assert.equal(cmd.z, -s * 0.3);
    assert.deepEqual(cmd.aim, p(-5 * s, 1, 10 * s));
    assert.ok(Math.abs(Math.sin(cmd.yaw) - s * Math.sin(0.3)) < 0.00001);
    const a = game.player.pos.x;
    const next = structuredClone(f);
    next.clock += 0.05;
    next.bots[seat].p[0] += 1;
    r.receive(game, next, room);
    r.smooth(game, 0.025, 0);
    assert.ok(Math.abs(game.player.pos.x - a - s * 0.5) < 0.001);
    r.receive(game, f, room);
    assert.equal(r.frame!.clock, next.clock);
    game.dispose();
  }
  g.dispose();
}
console.log(
  "4 maps x 6 seats: perspective, score, sectors, pilot, salvage, input, interpolation and stale frames passed",
);

selectField(0);
{
  const server = new Match(692, 0);
  const room: Lobby = {
    type: "room",
    id: "DOCK23",
    host: 0,
    round: 2,
    map: 0,
    mode: 0,
    phase: "playing",
    seats: Array(6).fill(null),
  };
  server.unlock = 0.63;
  const replicas = [0, 3].map((seat) => ({
    game: new Match(21, 0),
    r: new Replica(seat),
  }));
  for (const { game, r } of replicas) {
    r.receive(game, structuredClone(snapshot(server, 2)), room);
    assert.equal(game.priming, true);
    assert.equal(game.unlock, 0.63);
  }
  server.clock += 0.05;
  server.unlock = 1;
  server.attune = 0.4;
  server.carrier = server.bots[3];
  for (const { game, r } of replicas) {
    r.receive(game, structuredClone(snapshot(server, 2)), room);
    assert.equal(game.priming, false);
    assert.equal(game.needsRelay, true);
    assert.equal(game.attune, 0.4);
    assert.equal(game.carrier?.id, r.remap(3));
    game.dispose();
  }
  server.dispose();
}
console.log(
  "Dock priming, charge, carrier and dedicated core key replicated on both teams",
);
