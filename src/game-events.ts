import { Induction } from "./induction";
import { summary, recover } from "./workshop";
import { Match } from "./match";
import { intent, sound, app, active, save } from "./app-session";

export function processEvents() {
  for (const e of app.match.events) {
    if (!e.id && ["boom", "spawn", "swap", "break"].includes(e.type))
      intent.clear();
    if (!e.id && ((e.type === "swap" && e.gear) || e.type === "spawn"))
      app.view.livery(
        active(),
        app.options.shop.parts,
        app.match.player.kit,
        e.type === "spawn" ? undefined : app.match.player.registered,
      );
    app.recorder.log(e, app.match.clock);
    app.view.event(e);
    sound.effect(e, app.match.player);
    app.hud.event(e, app.match.clock);
    collectPart(e);
  }
  sound.ambience(app.match.player, true);
  app.match.events.length = 0;
}

function collectPart(e: Match["events"][number]) {
  if (
    !e.id &&
    e.type === "swap" &&
    !(app.match instanceof Induction) &&
    e.recovered &&
    e.gear &&
    e.source != null
  ) {
    const t = recover(
      app.options.shop,
      e.gear,
      e.source,
      app.options.field,
      app.options.mode,
    );
    if (app.net.live && e.source >= 0) {
      const owner = app.match.bots[e.source];
      if (owner.human) t.pilot = owner.name;
    }
    if (!app.options.collections.includes(t.gear))
      app.options.collections.push(t.gear);
    app.hud.event(
      { type: "info", id: 0, pos: e.pos, text: "已入库　" + summary(t) },
      app.match.clock,
    );
    save();
  }
}
