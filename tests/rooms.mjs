import { tsImport } from "tsx/esm/api";
import assert from "node:assert/strict";
import { connect, until, sleep, sockets } from "./room-client.mjs";
const { verifyFirstJoin } = await tsImport(
  "./protocol-join.ts",
  import.meta.url,
);
await verifyFirstJoin();

let timer;
try {
  assert.equal(
    (await connect("preview3", "", 0, 0, "", 8)).error?.why,
    "version",
  );
  assert.equal(
    (await connect("preview2", "", 0, 0, "", 7)).error?.why,
    "version",
  );
  assert.equal(
    (await connect("previous", "", 0, 0, "", 6)).error?.why,
    "version",
  );
  assert.equal(
    (await connect("legacy", "", 0, 0, "", 5)).error?.why,
    "version",
  );
  console.log("Protocols 5, 6, 7 and 8 explicitly rejected");
  const a = await connect("host", "", 1, 0);
  const id = a.room.id;
  const all = [a];
  for (let i = 1; i < 6; i++) all.push(await connect("driver" + i, id));
  const b = all[1];
  assert.equal(b.welcome.seat, 3);
  assert.equal((await connect("full", id)).error.why, "full");
  b.send({ type: "start" });
  await until(() => b.error);
  assert.equal(b.error.why, "host");
  assert.equal(a.room.phase, "lobby");
  assert.ok(!JSON.stringify(a.room).includes("token"));
  const c = await connect("coop", "", 2, 4);
  await connect("partner", c.room.id);
  await connect("support", c.room.id);
  assert.equal((await connect("four", c.room.id)).error.why, "full");
  c.send({ type: "start" });
  a.send({ type: "start" });
  await until(() => c.frame && all.every((p) => p.frame));
  assert.equal(c.frame.bots[3].size, 1.94);
  assert.equal(a.frame.bots[3].size, 1);
  assert.equal(c.frame.time < 211, true);
  let firing = false;
  timer = setInterval(() => {
    a.send({
      type: "input",
      round: a.room.round,
      data: [0, 0, 0, -1.225, 2.5, 35, firing ? 1026 : 0],
    });
    b.send({
      type: "input",
      round: a.room.round,
      data: [0, 0, Math.PI, 0, 2.42, -35, firing ? 1024 : 1026],
    });
  }, 36);
  await until(
    () =>
      a.events.some((e) => e.type === "hit" && e.id === 0 && e.source === 3),
    5000,
  );
  firing = true;
  await until(
    () =>
      a.events.some((e) => e.type === "break" && e.id === 3 && e.source === 0),
    9000,
  );
  firing = false;
  await until(() =>
    b.events.some((e) => e.type === "break" && e.id === 3 && e.source === 0),
  );
  clearInterval(timer);
  assert.equal(b.frame.bots[3].kit.right, "empty");
  assert.ok(a.frame.drops.some((d) => d.owner === 3 && d.gear === "rail"));
  assert.ok(
    a.events.some((e) => e.type === "hit" && e.id === 0 && e.source === 3),
  );
  console.log(
    "Six automated WS seats, reciprocal damage and synchronized disarm",
    a.frame.clock,
    a.frame.bots[0].hp,
    b.frame.bots[3].hp,
  );
  const oldHP = a.frame.bots[3].hp;
  all[2].send({ type: "leave" });
  await until(() => a.room.seats[1] === null);
  await sleep(350);
  assert.ok(a.frame.bots[1].speed > 0);
  const late = await connect("late", id);
  await until(() => late.frame);
  assert.equal(late.welcome.seat, 1);
  assert.equal(late.frame.bots[3].hp, oldHP);
  console.log(
    "Drop-in, AI takeover, room isolation, co-op capacity and host permissions OK",
  );
} finally {
  clearInterval(timer);
  for (const w of sockets) w.close();
}
