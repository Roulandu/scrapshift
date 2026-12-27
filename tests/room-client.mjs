import WebSocket from "ws";

const base = process.env.ROOM_URL || "http://127.0.0.1:5180/";
const sockets = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, ms = 12000) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > ms) throw Error("timeout " + fn);
    await sleep(35);
  }
}
async function connect(
  name,
  room = "",
  map = 0,
  mode = 0,
  token = "",
  version = 8,
) {
  const w = new WebSocket(
    base.replace("http", "ws").replace(/\/$/, "") + "/match",
    { origin: new URL(base).origin },
  );
  const p = { w, events: [], send: (o) => w.send(JSON.stringify(o)) };
  sockets.push(w);
  w.on("message", (v) => {
    const m = JSON.parse(v);
    p[m.type] = m;
    if (m.type === "frame") p.events.push(...m.events);
    if (
      m.type === "room" &&
      ["loading", "playing"].includes(m.phase) &&
      p.load !== m.round
    ) {
      p.load = m.round;
      p.send({ type: "loaded", round: m.round });
    }
  });
  await new Promise((r, j) => {
    w.once("open", r);
    w.once("error", j);
  });
  p.send({
    type: "join",
    version,
    token,
    id: room,
    create: !room,
    map,
    mode,
    pilot: {
      name,
      kit: { right: "rail", left: "gat", back: "jet", legs: "spring" },
      helmet: 1,
      shoulder: 2,
    },
  });
  await until(() => p.room || p.error);
  return p;
}

export { connect, until, sleep, sockets };
