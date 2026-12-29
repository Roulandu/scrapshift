import {
  field,
  pads,
  sectors,
  delta,
  distance,
  offset,
  floor,
  length,
  clear,
} from "./arena";
import { step, Mech, type Input } from "./mech";
import type { Match } from "./match";

export function advanceClock(game: Match) {
  game.clock += step;
  if (!game.ot && (game.time -= step) <= 0) {
    game.time = 0;
    if (game.mode === 4) {
      game.award(1);
      return true;
    }
    if (game.score[0] !== game.score[1]) {
      game.winner = +(game.score[1] > game.score[0]);
      return true;
    }
    game.ot = true;
    game.emit("info", game.player, "加时 · 下一分定胜负");
  }
  return false;
}

export function thermalVents(game: Match) {
  if (field === 2 && game.heat >= 8.25) {
    for (const b of game.bots)
      if (
        !b.dead &&
        b.pos.y < 1.64 &&
        pads.some((q) => distance(q, b.pos) < 3.4) &&
        game.clock >= b.padReady
      ) {
        game.hurt(b, b, "body", 41);
        b.padReady = game.clock + 0.58;
      }
  }
}

export function holdSector(game: Match) {
  if (game.mode === 2) {
    const sector = Math.floor(game.clock / 25) % sectors.length;
    if (game.sector !== sector) {
      game.sector = sector;
      game.emit("info", game.player, "阵地转移 · " + "ABC"[sector]);
    }
    const active = game.bots.filter(
      (b) => !b.dead && distance(b.pos, game.zone) <= 5.3 && b.pos.y < 3,
    );
    game.occupation = !active.length
      ? -1
      : active.some((b) => b.team !== active[0].team)
        ? 2
        : active[0].team;
    const team = game.occupation;
    if (team >= 0 && team < 2 && (game.progress[team] += step) >= 1) {
      game.progress[team] -= 1;
      game.award(team);
      for (const b of active) b.captures++;
    }
  }
}

export function collectTags(game: Match) {
  if (game.mode === 3) {
    game.tags = game.tags.filter((t) => {
      if (t.until < game.clock) return false;
      const collector = game.bots
        .filter(
          (b) =>
            !b.dead &&
            length(delta(t.pos, b.pos)) < 2.45 &&
            clear(b.eye, offset(t.pos, 0, 0, 0.46, 0)),
        )
        .sort((a, b) => distance(a.pos, t.pos) - distance(b.pos, t.pos))[0];
      if (!collector) return true;
      if (t.team !== collector.team) {
        game.award(collector.team);
        collector.captures++;
        game.emit("score", collector, collector.name + " 回收赏金 +1");
      } else game.emit("info", collector, collector.name + " 销毁了己方芯片");
      return false;
    });
  }
}

export function bombardment(game: Match) {
  if (game.mode === 4) {
    if (game.clock >= game.nextBomb) {
      const rage = game.boss.hp < game.boss.maxHp * 0.45;
      game.nextBomb = game.clock + (rage ? 5 : 8);
      for (const m of game.bots)
        if (!m.team && !m.dead)
          game.bombs.push({
            pos: { ...m.pos, y: floor(m.pos.x, m.pos.z, 0, m.pos.y) },
            at: game.clock + (rage ? 1.42 : 2.15),
          });
      game.emit(
        "info",
        game.boss,
        rage ? "巨像过载 · 躲避密集轰炸" : "轨道轰炸 · 撤离红圈",
      );
    }
    game.bombs = game.bombs.filter((mark) => {
      if (mark.at > game.clock) return true;
      game.events.push({
        type: "detonate",
        gear: "pod",
        id: 3,
        pos: mark.pos,
      });
      for (const m of game.bots)
        if (!m.team && length(delta(mark.pos, m.pos)) < 4.7)
          game.hurt(m, game.boss, "body", 112);
      return false;
    });
  }
}

export function primeCore(game: Match) {
  if (game.priming && !game.reset) {
    const active = game.bots.filter(
      (b) => !b.dead && distance(b.pos, game.core) < 7 && b.pos.y < 5,
    );
    if (active.length) {
      const contested = active.some((b) => b.team !== active[0].team);
      game.unlock = Math.min(1, game.unlock + step / (contested ? 18 : 12));
      if (game.unlock === 1) game.emit("info", game.player, "核心已激活");
    }
  }
}

export function chargeCore(game: Match, m: Mech) {
  if (
    game.needsRelay &&
    distance(m.pos, game.closestRelay(m.pos)) < 4 &&
    m.pos.y < 3
  ) {
    const contested = game.bots.some(
      (b) =>
        b.team !== m.team &&
        !b.dead &&
        distance(b.pos, game.closestRelay(m.pos)) < 4 &&
        b.pos.y < 3,
    );
    game.attune = Math.min(1, game.attune + step / (contested ? 14 : 6));
    if (game.attune === 1) game.emit("info", m, "充能完成 · 护送回基地");
  }
}

export function pilotInputs(game: Match, input: Input) {
  const inputs = game.bots.map((m) =>
    game.drivers
      ? (game.drivers.get(m.id) ?? game.ai(m))
      : m.id
        ? game.ai(m)
        : input,
  );

  return inputs;
}
