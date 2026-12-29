import { LastRun } from "./last-run";
import { Induction } from "./induction";
import { english } from "./language";
import { fields } from "./operations";
import { summary, recover } from "./workshop";
import { app, save, btn, modal } from "./app-session";
export function showResult() {
  if (app.match instanceof LastRun) return lastDelivery(app.match);
  if (app.match instanceof Induction) return introResult(app.match);
  battleResult();
}
function runTip(match: LastRun, won: boolean) {
  return won
    ? english
      ? "You recovered the core. Try the other flank with the same build."
      : "核心已回收。换一侧出击，试试不同的拦截路线。"
    : match.expired
      ? english
        ? "Time expired. Return the linked core to the blue base within 90 seconds."
        : "行动超时。夺核后在蓝圈完成充能，90 秒内送回基地。"
      : match.firstSteal == null
        ? english
          ? "Shoot the pack before R-13 turns. Close the gap and steal the core."
          : "趁 R-13 没转身，瞄准背挂。核心落地后冲刺接近，优先夺核。"
        : !match.secured
          ? english
            ? "Secure either relay after stealing. A contested relay charges slowly."
            : "换队后充能会减半。抢核后进入任一充能站，尽量避开争夺。"
          : english
            ? "Use cover on the way home. The carrier cannot dash."
            : "携核时无法冲刺。回程走掩体侧面，避开电磁炮的射线。";
}
function lastDelivery(match: LastRun) {
  const won = match.winner === 0;
  const lane = match.lane === 1;
  const stat = (name: string, v: string) =>
    '<div class="row">' + name + "<b>" + v + "</b></div>";
  const tip = runTip(match, won);
  modal(
    "run-result",
    runTitle(match, won),
    "<p>" +
      tip +
      "</p>" +
      stat(
        english ? "Time / First steal" : "用时 / 首次夺核",
        match.clock.toFixed(1) +
          " s　/　" +
          (match.firstSteal == null ? "—" : match.firstSteal.toFixed(1) + " s"),
      ) +
      stat(
        english ? "Packs shot off / Reversals" : "卸核 / 夺械反杀",
        app.recorder.stats.forcedDrops + " / " + app.recorder.stats.counters,
      ) +
      stat(
        english ? "Kills / Deaths" : "击毁 / 阵亡",
        match.player.kills + " / " + match.player.deaths,
      ) +
      btn(
        lane ? "run-east" : "run-west",
        english ? "Retry same lane" : "同路线再战",
        true,
      ) +
      btn(
        lane ? "run-west" : "run-east",
        english ? "Switch flank" : "换侧挑战",
      ) +
      btn("telemetry", english ? "Export run data" : "导出本局数据") +
      btn("home", "返回主菜单"),
    "02　 /　 LAST DELIVERY　 ·　 " + (lane ? "EAST" : "WEST"),
    false,
  );
}
function introResult(match: Induction) {
  recordSortie(match);
  save();
  const won = match.winner === 0;
  modal(
    "debrief",
    won
      ? english
        ? "Extraction complete"
        : "撤离成功"
      : english
        ? "Sortie failed"
        : "行动失败",
    "<p>" +
      (won
        ? english
          ? "R-13 destroyed. Your workshop is ready."
          : "R-13 已击毁。回到机库，在仓库中查看回收的电磁炮。"
        : english
          ? "Try again and keep the cannon in your sights."
          : "瞄准敌机画面左侧的电磁炮，小心靠近后再换装。") +
      "</p>" +
      '<div class="row">' +
      (english ? "Time" : "行动用时") +
      "<b>" +
      Math.round(match.clock) +
      ' s</b></div><div class="row">' +
      (english ? "Disarms / Reversals" : "拆卸 / 夺械反杀") +
      "<b>" +
      app.recorder.stats.breaks +
      " / " +
      app.recorder.stats.counters +
      "</b></div>" +
      (won
        ? btn("garage", english ? "Return to workshop" : "带战利品回工坊", true)
        : btn("deploy-intro", english ? "Retry" : "重新出击", true)) +
      btn(
        "run-brief",
        english ? "02 · Last Delivery" : "02　末班运送 · 决胜局",
      ) +
      btn("telemetry", english ? "Export local run data" : "导出本局数据") +
      btn("home", "返回主菜单"),
    "01   /   EMERGENCY START",
    false,
  );
}
function battleResult() {
  app.options.games++;
  app.options.wins += +(app.match.winner === 0);
  save();
  const m = app.match.player;
  const loot = app.options.shop.parts.filter(
    (t) => t.match === app.options.shop.match,
  );
  modal(
    "result",
    app.match.winner ? "战斗失利" : "战斗胜利",
    "<p>" +
      fields[app.options.field].name +
      "　/　" +
      app.match.rule.name +
      "</p><h2>" +
      app.match.score.join("　:　") +
      "</h2>" +
      [
        ["击毁", m.kills],
        ["被击毁", m.deaths],
        ["安装模块", m.salvage],
        [
          english ? "Disarms / Stolen / Reversals" : "拆除 / 夺装 / 反杀",
          [
            app.recorder.stats.breaks,
            app.recorder.stats.stolen,
            app.recorder.stats.counters,
          ].join(" · "),
        ],
        [app.match.rule.action, m.captures],
      ]
        .map(([k, v]) => '<div class="row">' + k + "<b>" + v + "</b></div>")
        .join("") +
      "<p>本局入库 " +
      loot.length +
      " 件　" +
      loot.slice(-4).map(summary).join("　") +
      "</p>" +
      btn("telemetry", english ? "Export local run data" : "导出本局数据") +
      (app.net.live
        ? btn("return-room", "返回房间", true) + btn("home", "返回主菜单")
        : btn("garage", "前往机甲工坊") +
          '<div class="actions">' +
          btn("home", "主菜单") +
          btn("operations", "更换战场") +
          btn("play", "再来一局", true) +
          "</div>"),
    "MATCH REPORT",
    false,
  );
}
function recordSortie(match: Induction) {
  if (match.winner === 0) {
    if (!app.options.induction) {
      const t = recover(app.options.shop, "rail", 3, 0, 1);
      t.pilot = "R-13";
      t.sortie = true;
      if (!app.options.collections.includes("rail"))
        app.options.collections.push("rail");
    }
    app.options.induction = true;
  }
}
function runTitle(match: LastRun, won: boolean) {
  return won
    ? english
      ? "Core secured"
      : "逆转成功"
    : match.expired
      ? english
        ? "Time expired"
        : "行动超时"
      : english
        ? "Core lost"
        : "拦截失败";
}
