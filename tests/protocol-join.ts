import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket, WebSocketServer } from "ws";
import { Rooms } from "../server/rooms";
import { protocolVersion } from "../src/protocol";

export async function verifyFirstJoin() {
  const rooms = new Rooms();
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  server.on("connection", (ws) => rooms.attach(ws, "/"));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const client = new WebSocket("ws://127.0.0.1:" + address.port);
  try {
    await once(client, "open");
    const join = async (version: number) => {
      const response = once(client, "message", {
        signal: AbortSignal.timeout(5000),
      });
      client.send(
        JSON.stringify({
          type: "join",
          create: true,
          version,
          map: 0,
          mode: 0,
          pilot: {
            name: "first",
            kit: { right: "rail", left: "gat", back: "jet", legs: "spring" },
            helmet: 1,
            shoulder: 2,
          },
        }),
      );
      return JSON.parse(String((await response)[0]));
    };
    assert.equal(protocolVersion, 9);
    for (const version of [8, 7, 6, 5]) {
      assert.deepEqual(await join(version), { type: "error", why: "version" });
      assert.equal(
        rooms.all.size,
        0,
        "A rejected join must not create any room or seat",
      );
    }
    const accepted = await join(protocolVersion);
    assert.equal(accepted.type, "welcome");
    assert.equal(accepted.seat, 0);
    assert.equal(rooms.all.size, 1);
    const room = rooms.all.get(accepted.id)!;
    assert.equal(room.seats.filter(Boolean).length, 1);
    assert.equal(room.game, undefined);
    console.log(
      "First join: versions 8–5 rejected with zero rooms, version 9 received seat 0 in the lobby",
    );
  } finally {
    client.terminate();
    for (const ws of server.clients) ws.terminate();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
