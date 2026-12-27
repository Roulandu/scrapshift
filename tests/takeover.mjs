import assert from "node:assert/strict";
import { connect, until, sockets } from "./room-client.mjs";

try {
  const a = await connect("Rook");
  const b = await connect("Atlas", a.room.id);
  const token = b.welcome.token;
  a.send({ type: "start" });
  await until(() => a.frame?.clock > 0.15);
  const stay = a.frame.bots[0].p;
  await until(() => a.frame.clock > 0.45);
  assert.deepEqual(a.frame.bots[0].p, stay);
  await until(() => a.frame.bots[0].speed > 0);
  console.log("No input: AI began moving the idle pilot at", a.frame.clock);
  const resume = setInterval(
    () =>
      a.send({
        type: "input",
        round: a.room.round,
        data: [0, 0, 0, 1, 1, 1, 0],
      }),
    40,
  );
  try {
    await until(() => a.frame.bots[0].speed < 0.01, 4000);
    console.log("Resuming control stopped the autopilot", a.frame.clock);
  } finally {
    clearInterval(resume);
  }
  b.w.close();
  await until(() => a.room.seats[3]?.live === false);
  const back = await connect("Atlas", a.room.id, 0, 0, token);
  assert.equal(back.welcome.seat, 3);
  await until(() => back.frame);
  back.w.close();
  await until(() => a.room.seats[3]?.live === false);
  const start = Date.now();
  await until(() => a.room.seats[3] === null, 21000);
  const expired = await connect("Atlas", a.room.id, 0, 0, token);
  assert.equal(expired.error.why, "expired");
  console.log(
    "Reconnect recovered seat 3, expired token rejected after",
    Date.now() - start,
    "ms",
  );
} finally {
  for (const w of sockets) w.close();
}
