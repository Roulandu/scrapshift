import { protocolVersion } from "../src/protocol";
import R from "@dimforge/rapier3d-compat";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs";
import { extname, join } from "node:path";
import { WebSocketServer } from "ws";
import { Rooms } from "./rooms";

async function main() {
  await R.init();
  const rooms = new Rooms();
  const port = Number(process.env.PORT || 5180);
  const host = process.env.HOST || "0.0.0.0";
  const local = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i?.family === "IPv4" && !i.internal)
    .map((i) => i!.address);
  const ip =
    local.find((ip) => ip.startsWith("192.168.")) ||
    local.find((ip) => ip.startsWith("10.")) ||
    "127.0.0.1";
  const base = process.env.PUBLIC_URL || "";
  const server = httpServer(rooms);
  attachSockets(server, base, host, ip, port, rooms);
  let t = performance.now();
  setInterval(() => {
    const next = performance.now();
    rooms.tick((next - t) / 1000);
    t = next;
  }, 8);
  server.listen(port, host, () =>
    console.log(
      "SCRAPSHIFT 6.0 Preview | http://127.0.0.1:" +
        port +
        " | " +
        (base || "http://" + ip + ":" + port),
    ),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

function httpServer(rooms: Rooms) {
  const types: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".txt": "text/plain",
    ".wasm": "application/wasm",
  };
  const server = createServer((req, res) => {
    const path = req.url!.split("?")[0];
    if (path === "/health") {
      res.setHeader("Content-Type", "application/json");
      return res.end(
        JSON.stringify({
          ok: true,
          protocol: protocolVersion,
          rooms: rooms.all.size,
        }),
      );
    }
    const file = path === "/" ? "index.html" : path.slice(1);
    if (
      !/^(assets\/)?[a-zA-Z0-9_.-]+$/.test(file) ||
      !types[extname(file)] ||
      !["GET", "HEAD"].includes(req.method!)
    )
      return res.writeHead(404).end();
    readFile(join("dist", file), (err, data) => {
      if (err) return res.writeHead(404).end("Run npm run build first");
      res.setHeader("Content-Type", types[extname(file)]);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader(
        "Cache-Control",
        file.startsWith("assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      );
      res.end(data);
    });
  });

  return server;
}

function attachSockets(
  server: ReturnType<typeof httpServer>,
  base: string,
  host: string,
  ip: string,
  port: number,
  rooms: Rooms,
) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 4096,
    perMessageDeflate: {
      threshold: 2048,
      serverNoContextTakeover: true,
      concurrencyLimit: 4,
    },
  });
  server.on("upgrade", (req, socket, head) => {
    let origin;
    try {
      origin = new URL(req.headers.origin || "");
    } catch {
      socket.destroy();
      return;
    }
    const localDev =
      /^(localhost|127\.0\.0\.1):(5173|4173)$/.test(origin.host) &&
      /^(localhost|127\.0\.0\.1):/.test(req.headers.host || "");
    if (
      req.url !== "/match" ||
      wss.clients.size >= 400 ||
      (!localDev && origin.host !== req.headers.host && origin.origin !== base)
    ) {
      socket.destroy();
      return;
    }
    const link =
      base ||
      (/^(localhost|127\.0\.0\.1)$/.test(origin.hostname) && host === "0.0.0.0"
        ? "http://" + ip + ":" + port
        : origin.origin);
    wss.handleUpgrade(req, socket, head, (ws) => rooms.attach(ws, link));
  });
}
