import { configureGraphics, software, chromium, trigger } from "./headless.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("comparisons", { recursive: true });
const url = process.env.ROOM_URL || "http://127.0.0.1:5180/";
const browsers = [],
  errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(test, ms = 16000) {
  const start = Date.now();
  while (!test()) {
    if (Date.now() - start > ms) throw Error("timeout " + test);
    await wait(75);
  }
}
async function open(url) {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: [
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  browsers.push(b);
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(software ? 60000 : 18000);
  const frames = [],
    events = [],
    rooms = [],
    sent = [];
  p.on("websocket", (w) =>
    w.on("framesent", ({ payload }) => {
      const m = JSON.parse(payload.toString());
      if (m.type === "input") sent.push(m.data);
    }),
  );
  p.on("pageerror", (e) => {
    console.log("Page error", e.message.slice(0, 160));
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log("error", m.text().slice(0, 150));
  });
  p.on("websocket", (w) =>
    w.on("framereceived", ({ payload }) => {
      const v = JSON.parse(payload.toString());
      if (v.type === "frame") {
        frames.push(v);
        events.push(...v.events);
      }
      if (v.type === "room") rooms.push(v);
      if (v.type === "error") console.log("server", v);
    }),
  );
  if (software) {
    await p.goto(new URL("/", url).href);
    await configureGraphics(p);
  }
  await p.goto(url);
  await p.waitForSelector("#home:not([inert])");
  return {
    p,
    frames,
    events,
    rooms,
    sent,
    click: (k) => p.locator('[data-net="' + k + '"]').click(),
    snap: (k) =>
      p.screenshot({
        path: (process.env.DRIVE_RESULTS || "comparisons/") + k + ".jpg",
        quality: 94,
      }),
  };
}
try {
  const a = await open(url);
  await a.snap("v6-home");
  await a.p.locator("[data-do=online]").click();
  await a.p.fill("#netName", "Orion");
  await a.click("create");
  await a.p.waitForSelector("#roomId");
  const id = await a.p.innerText("#roomId"),
    invite = await a.p.inputValue("#share");
  assert.equal(new URL(invite).searchParams.get("room"), id);
  console.log("created", id, new URL(invite).host);
  const b = await open(invite);
  await b.p.fill("#netName", "Nova");
  await b.click("join");
  await b.p.waitForSelector("#roomId");
  await until(() => a.rooms.at(-1).seats[3]?.name === "Nova");
  await b.click("seat-1");
  await until(() => a.rooms.at(-1).seats[1]?.name === "Nova");
  await b.click("seat-3");
  await until(() => a.rooms.at(-1).seats[3]?.name === "Nova");
  await a.p.selectOption("#netMap", "1");
  await until(() => b.rooms.at(-1).map === 1);
  await a.p.selectOption("#netMap", "0");
  await until(() => b.rooms.at(-1).map === 0);
  await a.snap("v6-room");
  await a.click("start");
  await until(() => a.frames.length > 10 && b.frames.length > 10, 35000);
  const af = a.frames[5],
    bf = b.frames.find((x) => x.clock === af.clock);
  assert.deepEqual(af, bf);
  await Promise.all([a.p.keyboard.down("w"), b.p.keyboard.down("w")]);
  console.log(
    "pointer",
    await Promise.all(
      [a, b].map((q) =>
        q.p.evaluate(() => document.elementFromPoint(720, 450)?.id),
      ),
    ),
  );
  await Promise.all([trigger(a.p, true), trigger(b.p, true)]);
  await wait(1300);
  await a.snap("v6-online");
  await Promise.all([
    trigger(a.p, false),
    trigger(b.p, false),
    a.p.keyboard.up("w"),
    b.p.keyboard.up("w"),
  ]);
  const last = a.frames.at(-1);
  console.log("both firing", last.bots[0].heat.right, last.bots[3].heat.right);
  console.log(
    "active",
    last.clock,
    last.bots.map((b) => b.p),
    a.events
      .filter((e) => e.type === "fire")
      .map((e) => e.id)
      .slice(-25),
  );
  assert.ok(last.bots[0].p[2] > -32 && last.bots[3].p[2] < 32);
  for (const id of [0, 3])
    assert.ok(b.events.some((e) => e.id === id && e.type === "fire"));
  assert.ok(last.bots.filter((b) => b.speed > 0).length >= 2);
  await b.p.keyboard.down("Tab");
  await wait(220);
  await b.snap("v6-board");
  await b.p.keyboard.up("Tab");
  await b.p.reload();
  await until(() => a.rooms.some((r) => r.seats[3] && !r.seats[3].live));
  await until(
    () => a.rooms.at(-1).seats[3]?.loaded && a.rooms.at(-1).seats[3]?.live,
    30000,
  );
  await b.p.waitForSelector("#network:visible");
  console.log("seat retained after reload");
  await a.p.keyboard.press("Escape");
  assert.equal(await a.p.inputValue("#share"), invite);
  await a.p.locator("[data-do=home]").click();
  await until(() => b.rooms.at(-1).host === 3 && !b.rooms.at(-1).seats[0]);
  await wait(1200);
  console.log(
    "new host",
    b.rooms.at(-1).host,
    "AI reclaimed seat 0",
    b.frames.at(-1).bots[0].p,
  );
  assert.ok(
    b.frames.at(-1).bots[0].speed > 0 ||
      b.events.some((e) => e.id === 0 && e.type === "step"),
  );
  if (process.argv.includes("full")) {
    await b.p.waitForSelector("[data-do=return-room]", { timeout: 550000 });
    await b.snap("v6-result");
    await b.p.locator("[data-do=return-room]").click();
    await b.click("again");
    await b.click("start");
    await until(() => b.frames.at(-1)?.round === 2, 30000);
    console.log("result, rematch and second deployment passed");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Independent browsers: link, seats, map sync, input, AI, reconnect, succession OK",
  );
} finally {
  await Promise.all(browsers.map((b) => b.close()));
}
