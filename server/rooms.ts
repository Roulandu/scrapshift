import { randomBytes, randomInt } from "node:crypto";
import { WebSocket } from "ws";
import { Match, idle, slots, step, type Input } from "../src/match";
import { choices } from "../src/workshop";
import { selectField, field } from "../src/arena";
import {
  cpu,
  protocolVersion,
  decodeInput,
  once,
  snapshot,
  type Lobby,
  type Pilot,
} from "../src/protocol";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function code() {
  return Array.from(
    { length: 6 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
}
type Member = Pilot & {
  token: string;
  socket?: WebSocket;
  loaded: boolean;
  last: number;
  input: Input;
  expires: number;
  held: Input;
};
const send = (ws: WebSocket, data: unknown) => {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
};
function pilot(v: any): Pilot | undefined {
  if (
    !v ||
    typeof v.name !== "string" ||
    !v.kit ||
    ![0, 1, 2].includes(v.helmet) ||
    ![0, 1, 2].includes(v.shoulder)
  )
    return;
  const name = v.name
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .slice(0, 12);
  if (!name || !slots.every((s) => choices[s].includes(v.kit[s]))) return;
  const { left, right, back, legs } = v.kit;
  return {
    name,
    kit: { right, left, back, legs },
    helmet: v.helmet,
    shoulder: v.shoulder,
  };
}
export class Rooms {
  all = new Map<string, Room>();
  attach(ws: WebSocket, url: string) {
    let room: Room | undefined,
      peer: Member | undefined,
      alive = true,
      count = 0,
      at = Date.now();
    const fail = (why: string) => send(ws, { type: "error", why });
    const timer = setInterval(() => {
      if (!alive || !peer) return ws.terminate();
      alive = false;
      ws.ping();
    }, 10000);
    ws.on("pong", () => (alive = true));
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      clearInterval(timer);
      if (room && peer?.socket === ws) room.leave(peer, false);
    });
    ws.on("message", (raw, binary) => {
      if (binary) return ws.close(1003);
      const now = Date.now();
      if (now - at >= 1000) {
        count = 0;
        at = now;
      }
      if (++count > 145) return ws.close(1008);
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        return ws.close(1007);
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "ping") return send(ws, { type: "pong", t: m.t });
      if (!room) {
        if (m.type !== "join" || m.version !== protocolVersion)
          return fail("version");
        const p = pilot(m.pilot);
        if (!p) return fail("name");
        let r: Room | undefined;
        if (m.create === true) {
          if (this.all.size >= 64) return fail("busy");
          if (!validMap(m.map, m.mode)) return fail("invalid");
          let id = code();
          while (this.all.has(id)) id = code();
          r = new Room(id, m.map, m.mode);
          this.all.set(id, r);
        } else if (typeof m.id === "string") r = this.all.get(m.id);
        if (!r) return fail("missing");
        const existing = r.seats.find((a) => a && a.token === m.token);
        if (m.token && !existing) return fail("expired");
        let index = existing ? r.seats.indexOf(existing) : r.available();
        if (index < 0) return fail("full");
        if (existing?.socket) return fail("occupied");
        if (!existing && r.seats.some((a) => a?.name === p.name))
          return fail("duplicate");
        peer = existing || {
          ...p,
          token: randomBytes(24).toString("hex"),
          loaded: false,
          last: 0,
          input: idle(),
          held: idle(),
          expires: 0,
        };
        room = r;
        peer.socket = ws;
        peer.expires = 0;
        peer.loaded = false;
        r.seats[index] = peer;
        if (!r.seats[r.host]?.socket) r.host = index;
        send(ws, {
          type: "welcome",
          seat: index,
          token: peer.token,
          id: r.id,
          url,
        });
        r.broadcast();
        return;
      }
      if (!peer || peer.socket !== ws) return;
      if (m.type === "leave") {
        room.leave(peer, true);
        return ws.close();
      }
      const id = room.seats.indexOf(peer);
      if (m.type === "input") {
        if (
          !room.game ||
          !peer.loaded ||
          room.phase !== "playing" ||
          m.round !== room.round
        )
          return;
        const next = decodeInput(m.data);
        if (!next) return;
        next.classic = false; // All network seats share the same movement rules.
        for (const k of once) if (peer.input[k]) next[k] = true;
        if (peer.held.left) next.left = true;
        if (peer.held.right) next.right = true;
        peer.held = { ...idle(), left: next.left, right: next.right };
        peer.input = next;
        peer.last = now;
        return;
      }
      if (m.type === "loaded" && room.game && m.round === room.round) {
        peer.loaded = true;
        peer.input = { ...idle(), yaw: room.game.bots[id].yaw };
        peer.last = now;
        peer.held = idle();
        room.broadcast();
        if (room.phase === "playing") send(ws, snapshot(room.game, room.round));
        return;
      }
      if (m.type === "seat" && room.phase === "lobby") {
        if (
          !Number.isInteger(m.to) ||
          m.to < 0 ||
          m.to >= room.limit ||
          room.seats[m.to]
        )
          return fail("occupied");
        room.seats[id] = null;
        room.seats[m.to] = peer;
        if (id === room.host) room.host = m.to;
        send(ws, { type: "seat", seat: m.to });
        room.broadcast();
        return;
      }
      if (id !== room.host) return fail("host");
      if (
        m.type === "configure" &&
        room.phase === "lobby" &&
        validMap(m.map, m.mode)
      ) {
        if (m.mode === 4 && room.seats.slice(3).some(Boolean))
          return fail("coop");
        room.map = m.map;
        room.mode = m.mode;
        room.broadcast();
      } else if (m.type === "start" && room.phase === "lobby") room.start();
      else if (m.type === "again" && room.phase === "result") {
        room.phase = "lobby";
        room.game?.dispose();
        room.game = undefined;
        room.broadcast();
      }
    });
  }
  tick(dt: number) {
    const time = Date.now();
    for (const [id, r] of this.all) {
      for (const p of r.seats)
        if (p && !p.socket && time >= p.expires) r.leave(p, true);
      if (!r.seats.some(Boolean)) {
        r.game?.dispose();
        this.all.delete(id);
        continue;
      }
      if (r.game && r.seats.some((p) => p?.socket)) r.advance(time, dt);
    }
  }
}
function validMap(map: number, mode: number) {
  return (
    Number.isInteger(map) &&
    map >= 0 &&
    map < 4 &&
    Number.isInteger(mode) &&
    mode >= 0 &&
    mode <= 4
  );
}
class Room {
  host = 0;
  seats: Array<Member | null> = Array(6).fill(null);
  game?: Match;
  phase: Lobby["phase"] = "lobby";
  round = 0;
  timeout = 0;
  startAt = 0;
  acc = 0;
  frame = 0;
  constructor(
    public id: string,
    public map: number,
    public mode: number,
  ) {}
  get limit() {
    return this.mode === 4 ? 3 : 6;
  }
  available() {
    const a = this.seats.slice(0, 3).filter(Boolean).length,
      b = this.seats.slice(3).filter(Boolean).length;
    const order =
      this.mode === 4
        ? [0, 1, 2]
        : a > b
          ? [3, 4, 5, 0, 1, 2]
          : [0, 1, 2, 3, 4, 5];
    return order.find((i) => !this.seats[i]) ?? -1;
  }
  leave(p: Member, permanent: boolean) {
    const index = this.seats.indexOf(p);
    if (index < 0) return;
    p.socket = undefined;
    p.loaded = false;
    p.expires = Date.now() + 18000;
    if (permanent) this.seats[index] = null;
    if (index === this.host) {
      const next = this.seats.findIndex((v) => v?.socket);
      if (next >= 0) this.host = next;
    }
    this.broadcast();
  }
  broadcast() {
    const msg: Lobby = {
      type: "room",
      id: this.id,
      phase: this.phase,
      map: this.map,
      mode: this.mode,
      host: this.host,
      round: this.round,
      seats: this.seats.map(
        (p) =>
          p && {
            name: p.name,
            live: !!p.socket,
            loaded: p.loaded,
            helmet: p.helmet,
            shoulder: p.shoulder,
          },
      ),
    };
    this.publish(msg);
  }
  publish(msg: unknown) {
    const packet = JSON.stringify(msg);
    for (const p of this.seats)
      if (p?.socket?.readyState === 1) {
        if (p.socket.bufferedAmount > 512 * 1024) {
          p.socket.terminate();
          continue;
        }
        p.socket.send(packet);
      }
  }
  start() {
    selectField(this.map);
    this.game = new Match(undefined, this.mode);
    this.game.drivers = new Map();
    this.phase = "loading";
    this.round++;
    this.frame = 0;
    this.acc = this.startAt = 0;
    this.timeout = Date.now() + 20000;
    this.seats.forEach((p, i) => {
      if (!p) return;
      p.loaded = false;
      p.input = idle();
      p.held = idle();
      const b = this.game!.bots[i];
      b.kit = { ...p.kit };
      b.issued = { right: i, left: i, legs: i, back: i };
    });
    this.broadcast();
  }
  advance(now: number, dt: number) {
    const g = this.game!;
    if (this.phase === "loading") {
      if (
        !this.startAt &&
        (now >= this.timeout || this.seats.every((p) => !p?.socket || p.loaded))
      ) {
        this.startAt = now + 1800;
        this.publish({ type: "countdown", ms: 1800 });
      }
      if (!this.startAt || now < this.startAt) return;
      this.phase = "playing";
      this.broadcast();
    }
    if (this.phase !== "playing") return;
    if (field !== this.map) selectField(this.map);
    this.acc += Math.min(0.2, dt);
    while (this.acc >= step) {
      this.acc -= step;
      g.drivers!.clear();
      for (const b of g.bots) {
        const i = b.id,
          p = this.seats[i];
        if (!p?.socket || !p.loaded) {
          b.callsign = b.size > 1 ? "焚城者" : "AI·" + cpu[i];
          g.kits.delete(i);
          continue;
        }
        b.callsign = p.name;
        g.kits.set(i, p.kit);
        const age = now - p.last;
        if (age > 2500) {
          b.callsign = "AI·" + cpu[i];
          continue;
        }
        g.drivers!.set(i, age > 350 ? { ...idle(), yaw: b.yaw } : p.input);
      }
      g.tick(idle());
      for (const p of this.seats)
        if (p) {
          for (const k of once) p.input[k] = false;
          p.held = idle();
        }
      if (++this.frame % 3 === 0 || g.winner >= 0) {
        this.publish(snapshot(g, this.round));
        g.events.length = 0;
      }
      if (g.winner >= 0) {
        this.phase = "result";
        this.broadcast();
        return;
      }
    }
  }
}
