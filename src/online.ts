import "./online.css";
import { english, tr } from "./language";
import { fields, rules } from "./operations";
import { type Match, type Input, idle } from "./match";
import { type Design } from "./workshop";
import {
  Replica,
  protocolVersion,
  encodeInput,
  type Lobby,
  type Frame,
  cpu,
} from "./protocol";
const say = (zh: string, en: string) => (english ? en : zh);
const button = (id: string, label: string, main = false) =>
  '<button data-net="' +
  id +
  '" class="' +
  (main ? "primary" : "secondary") +
  '">' +
  label +
  "</button>";
const messages: Record<string, [string, string]> = {
  missing: ["房间不存在或已关闭", "Room not found or closed"],
  full: [
    "房间已满，等待其他玩家离开后再试",
    "Room full. Try again after someone leaves.",
  ],
  expired: [
    "重连保留时间已过，请重新加入",
    "Seat expired. Join the room again.",
  ],
  duplicate: ["已有同名驾驶员，请更换昵称", "Callsign in use. Choose another."],
  name: ["请输入有效昵称", "Enter a valid callsign"],
  busy: ["服务器已满，请稍后再试", "Server full. Try again later."],
  coop: [
    "围猎限三人合作，请先移至第一队",
    "Move all pilots to Alpha for co-op.",
  ],
  occupied: ["该席位已有驾驶员", "Seat already occupied"],
  version: ["客户端需要更新，请刷新", "Update required. Reload the page."],
  offline: [
    "无法连接房间服务。请确认主机已启动，并检查网络。",
    "Room service unreachable. Check your network and the host.",
  ],
  host: ["只有房主能操作", "Only the host can do that"],
};
const get = (s: string) => document.querySelector(s) as HTMLElement;
const input = (s: string) => document.querySelector(s) as HTMLInputElement;
const read = (key: string) => {
  try {
    return sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
};
const store = (key: string, s: string) => {
  try {
    sessionStorage.setItem(key, s);
  } catch {}
};
const clean = (n: string) =>
  n
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .slice(0, 12);
const code = (n: string) =>
  n
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
const invited = () =>
  code(new URL(location.href).searchParams.get("room") || "");
const panel = () => get("#overlay");
export class Online {
  ws?: WebSocket;
  room?: Lobby;
  seat = -1;
  replica?: Replica;
  game?: Match;
  url = "";
  name =
    clean(read("callsign")) ||
    "Pilot" + Math.floor(1000 + Math.random() * 9000);
  id = invited();
  token = "";
  pending = false;
  lastInput = 0;
  ping = 0;
  lastPing = 0;
  retry = 0;
  retryAt = 0;
  live = false;
  running = false;
  seq = 0;
  loadedRound = -1;
  constructor(
    public hooks: {
      design: () => Design;
      settings: () => { field: number; mode: number };
      home: () => void;
      screen: () => void;
      start: (map: number, mode: number) => Promise<Match | undefined>;
      ready: () => void;
      result: () => void;
    },
  ) {
    document.addEventListener("click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-net]");
      if (b) this.action(b.dataset.net!);
    });
    document.addEventListener("change", (e) => {
      if ((e.target as HTMLElement).matches("#netMode,#netMap"))
        this.send({
          type: "configure",
          map: +input("#netMap").value,
          mode: +input("#netMode").value,
        });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && get("#netCode")) {
        e.preventDefault();
        this.action(input("#netCode").value ? "join" : "create");
      }
    });
    setInterval(() => {
      if (this.ws?.readyState === 1 && this.room) {
        if (performance.now() - this.lastPing > 12500) {
          this.ws.close();
          return;
        }
        this.send({ type: "ping", t: performance.now() });
      }
    }, 2000);
    window.addEventListener("pageshow", (e) => {
      if (e.persisted && this.room) this.connect(false, true);
    });
  }
  invite() {
    if (!this.id) return;
    this.open();
    const saved = read("rejoin-" + this.id);
    if (saved) {
      this.token = saved;
      this.connect(false, true);
    }
  }
  show(title: string, body: string, detail: string) {
    this.hooks.screen();
    const o = panel();
    o.hidden = false;
    o.className = "online";
    o.innerHTML =
      '<section class="panel"><button class="close" aria-label="Close" data-net="exit">×</button><small>SCRAPSHIFT　 /　' +
      detail +
      "</small><h2>" +
      title +
      "</h2>" +
      body +
      '<div id="netError" role="status"></div></section>';
  }
  open() {
    this.live = true;
    if (location.protocol === "file:") {
      this.show(
        say("多人联机", "Multiplayer"),
        "<p>" +
          say(
            "离线文件可独立单人游玩。联机请打开好友发来的房间链接，或在主机上启动联机服务。",
            "For multiplayer, open a host’s invitation or run the room server on your computer.",
          ) +
          '</p><a class="primary send" href="http://127.0.0.1:5180/">' +
          say("打开本机联机版", "Open local server") +
          "</a>",
        "ONLINE",
      );
      return;
    }
    this.show(
      say("多人联机", "Multiplayer"),
      "<label>" +
        say("驾驶员昵称", "Callsign") +
        '<input id="netName" autocomplete="nickname" maxlength="12" value="' +
        this.name +
        '"></label>' +
        '<div class="netjoin"><input aria-label="Room code" id="netCode" placeholder="' +
        say("输入 6 位房间码", "Room code") +
        '" maxlength="6" value="' +
        this.id +
        '">' +
        button("join", say("加入房间", "Join"), !!this.id) +
        "</div>" +
        "<p>" +
        say(
          "开房后可复制链接邀请好友。真人最多 6 名，空位由 AI 自动补齐。",
          "Invite up to six pilots with a link. AI fills empty seats.",
        ) +
        "</p>" +
        button("create", say("创建好友房间", "Create private room"), !this.id),
      "PRIVATE MATCH",
    );
    if (this.id) input("#netName").select();
  }
  error(why: string) {
    const v = messages[why] || messages.offline;
    const e = get("#netError");
    if (e) e.textContent = say(...v);
  }
  action(key: string) {
    if (key === "exit") {
      this.exit();
      return;
    }
    if (key === "create" || key === "join") {
      if (this.pending) return;
      this.name = clean(input("#netName").value);
      this.id = code(input("#netCode").value);
      if (!this.name) return this.error("name");
      if (key === "join" && this.id.length !== 6) return this.error("missing");
      store("callsign", this.name);
      this.connect(key === "create", false);
    }
    if (key === "copy") void this.copy();
    if (key === "start" || key === "again") this.send({ type: key });
    if (key.startsWith("seat-")) this.send({ type: "seat", to: +key.slice(5) });
    if (key === "lobby") this.draw();
  }
  async copy() {
    const a = input("#share");
    a.select();
    let ok = false;
    try {
      await navigator.clipboard.writeText(a.value);
      ok = true;
    } catch {
      try {
        ok = document.execCommand("copy");
      } catch {}
    }
    if (get("#netError"))
      get("#netError").textContent = ok
        ? say("邀请链接已复制", "Link copied")
        : say("已选中链接，按 Ctrl+C 复制", "Press Ctrl+C to copy");
  }
  draw() {
    const r = this.room;
    if (!r) return;
    const host = this.seat === r.host,
      coop = r.mode === 4;
    const list = (id: string, values: { name: string }[], v: number) =>
      '<select id="' +
      id +
      '" aria-label="' +
      id +
      '" ' +
      (host ? "" : "disabled") +
      ">" +
      values
        .map(
          (f, i) =>
            '<option value="' +
            i +
            '" ' +
            (i === v ? "selected" : "") +
            ">" +
            tr(f.name) +
            "</option>",
        )
        .join("") +
      "</select>";
    const team = (offset: number) =>
      "<section><b>" +
      (offset ? (coop ? say("巨像守军", "BOSS SQUAD") : "BRAVO") : "ALPHA") +
      "</b>" +
      [offset, offset + 1, offset + 2]
        .map((j) => {
          const p = r.seats[j],
            mine = j === this.seat,
            enabled = !p && (!coop || j < 3) && r.phase === "lobby";
          const status = p
            ? p.live
              ? mine
                ? say("你", "YOU")
                : say("真人", "LIVE")
              : say("重连中", "AWAY")
            : "AI";
          const label = p
            ? p.name
            : coop && j === 3
              ? tr("焚城者")
              : tr(cpu[j]);
          return (
            '<button class="pilot ' +
            (mine ? "mine" : "") +
            '" ' +
            (enabled ? 'data-net="seat-' + j + '"' : "disabled") +
            "><i>0" +
            (j + 1) +
            "</i><strong>" +
            label +
            (j === r.host ? " ★" : "") +
            "</strong><em>" +
            status +
            "</em>" +
            (enabled ? "<span>" + say("入座", "Take seat") + "</span>" : "") +
            "</button>"
          );
        })
        .join("") +
      "</section>";
    const isEnd = r.phase === "result";
    const count = r.seats.filter((p) => p?.live).length;
    get("#network").hidden = true;
    this.show(
      say("好友房间", "Private room") + '<span id="roomId">' + r.id + "</span>",
      '<div class="netjoin"><input id="share" aria-label="Invite link" readonly>' +
        button("copy", say("复制邀请链接", "Copy invite")) +
        "</div>" +
        '<div class="netselect">' +
        list("netMap", fields, r.map) +
        list("netMode", rules, r.mode) +
        '</div><div class="teams">' +
        team(0) +
        team(3) +
        "</div>" +
        "<p>" +
        count +
        " / " +
        (coop ? 3 : 6) +
        say(
          " 真人　·　空位由 AI 补齐，点击空位换队",
          " pilots · Select an AI seat to switch teams.",
        ) +
        "</p>" +
        (host
          ? button(
              isEnd ? "again" : "start",
              isEnd
                ? say("重组房间", "Return to lobby")
                : say("开始对战", "Start match"),
              true,
            )
          : '<p class="waiting">' +
            say("等待房主开始下一局", "Waiting for host") +
            "</p>"),
      "SQUAD LOBBY",
    );
    input("#share").value = this.url;
    if (isEnd)
      for (const el of document.querySelectorAll<HTMLSelectElement>(
        ".netselect select",
      ))
        el.disabled = true;
  }
  exit() {
    this.disconnect();
    this.hooks.home();
  }
  disconnect() {
    if (this.room) this.send({ type: "leave" });
    this.seq++;
    this.pending = false;
    this.live = false;
    this.running = false;
    this.loadedRound = -1;
    if (this.token) store("rejoin-" + this.id, "");
    this.token = "";
    this.room = undefined;
    this.replica = undefined;
    this.game = undefined;
    this.id = "";
    this.ws?.close();
    this.ws = undefined;
    this.retry = 0;
    this.retryAt = 0;
    if (location.protocol !== "file:" && invited())
      history.replaceState(null, "", location.pathname);
    get("#network").hidden = true;
  }
  send(o: unknown) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o));
  }

  connect(create: boolean, resume: boolean) {
    this.pending = true;
    const ticket = ++this.seq;
    this.ws?.close();
    const url = new URL("/match", location.href);
    if (
      import.meta.env.DEV &&
      ["127.0.0.1", "localhost"].includes(url.hostname)
    )
      url.port = "5180";
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = (this.ws = new WebSocket(url));
    if (get("#netError"))
      get("#netError").textContent = say("正在连接…", "Connecting…");
    const limit = setTimeout(() => {
      if (ticket === this.seq && this.pending) ws.close();
    }, 6000);
    ws.onopen = () => {
      if (ticket !== this.seq) return;
      const d = this.hooks.design(),
        s = this.hooks.settings();
      this.send({
        type: "join",
        version: protocolVersion,
        create,
        id: this.id,
        token: resume ? this.token : "",
        map: s.field,
        mode: s.mode,
        pilot: {
          name: this.name,
          kit: d.kit,
          helmet: d.helmet,
          shoulder: d.shoulder,
        },
      });
      this.lastPing = performance.now();
    };
    ws.onmessage = (e) => {
      if (ticket !== this.seq) return;
      const m = JSON.parse(e.data);
      if (m.type === "error") {
        if (this.pending) {
          this.disconnect();
          this.open();
        }
        this.error(m.why);
        return;
      }
      if (m.type === "welcome") {
        clearTimeout(limit);
        this.pending = false;
        this.retry = 0;
        this.retryAt = 0;
        this.seat = m.seat;
        this.id = m.id;
        this.token = m.token;
        store("rejoin-" + this.id, this.token);
        const invite = new URL(m.url);
        invite.searchParams.set("room", this.id);
        this.url = invite.href;
        history.replaceState(null, "", "?room=" + this.id);
        this.send({ type: "ping", t: performance.now() });
      }
      if (m.type === "pong") {
        this.lastPing = performance.now();
        this.ping = Math.round(this.lastPing - m.t);
      }
      if (m.type === "seat") this.seat = m.seat;
      if (m.type === "room") void this.sync(m, ticket);
      if (m.type === "countdown" && this.game) {
        get("#network").textContent = say(
          "全员就绪 · 即将开战",
          "Deploying in 2s",
        );
      }
      if (
        m.type === "frame" &&
        this.game &&
        this.replica &&
        this.room &&
        m.round === this.loadedRound
      ) {
        this.replica.receive(this.game, m as Frame, this.room);
        if (!this.running) {
          this.running = true;
          this.hooks.ready();
        }
        if (this.game.winner >= 0) {
          this.running = false;
          this.hooks.result();
        } else this.strip();
      }
    };
    ws.onclose = () => {
      clearTimeout(limit);
      if (ticket !== this.seq) return;
      this.pending = false;
      if (this.token) {
        if (!this.retryAt) this.retryAt = Date.now();
        if (Date.now() - this.retryAt < 16000) {
          this.running = false;
          this.loadedRound = -1;
          this.game = undefined;
          this.replica = undefined;
          this.show(
            say("连接中断", "Connection lost"),
            "<p>" +
              say(
                "正在重连，AI 暂时代驾…",
                "Reconnecting. AI is driving for you…",
              ) +
              "</p>",
            "RECONNECT",
          );
          setTimeout(
            () => {
              if (this.seq === ticket) this.connect(false, true);
            },
            Math.min(2600, 500 * ++this.retry),
          );
          return;
        }
      }
      this.disconnect();
      this.open();
      this.error("offline");
    };
  }
  strip() {
    const r = this.room!;
    const el = get("#network");
    const value =
      r.id +
      "　/　" +
      r.seats.filter((p) => p?.live).length +
      say(" 真人", " LIVE") +
      "　·　" +
      this.ping +
      " ms";
    if (el.textContent !== value) el.textContent = value;
  }
  async sync(r: Lobby, ticket: number) {
    this.room = r;
    if (r.phase === "result") {
      if (!this.game || get("#roomId")) this.draw();
      return;
    }
    if (r.phase === "lobby") {
      this.loadedRound = -1;
      this.game = undefined;
      this.running = false;
      this.draw();
      return;
    }
    if (this.loadedRound === r.round) {
      if (this.game) this.replica?.label(this.game, r);
      return;
    }
    this.loadedRound = r.round;
    this.running = false;
    const game = await this.hooks.start(r.map, r.mode);
    if (ticket !== this.seq) return;
    if (!game) {
      this.disconnect();
      return;
    }
    this.game = game;
    this.replica = new Replica(this.seat);
    this.replica.label(game, r);
    get("#network").hidden = false;
    get("#network").textContent = say(
      "等待其他驾驶员载入…",
      "Waiting for pilots…",
    );
    this.send({ type: "loaded", round: r.round });
  }
  tick(dt: number, yaw: number, read: () => Input, pressed: boolean) {
    const g = this.game;
    if (!g || !this.replica) return;
    this.replica.smooth(g, dt, yaw);
    const now = performance.now();
    if (!this.running || (!pressed && now - this.lastInput < 22)) return;
    const i = read();
    g.player.focused = !!i.focus;
    this.send({
      type: "input",
      round: this.loadedRound,
      data: encodeInput(i, this.replica.flip),
    });
    this.lastInput = now;
  }
  stopInput() {
    if (!this.running) return;
    this.send({
      type: "input",
      round: this.loadedRound,
      data: encodeInput(
        {
          ...idle(),
          yaw: this.game?.player.yaw || 0,
          aim: { x: 0, y: 0, z: 0 },
        },
        !!this.replica?.flip,
      ),
    });
  }
}
