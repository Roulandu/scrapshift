// Test-only counterfactual. Keep each pilot, kit, spawn and team on its own side.
// Exchange who gets the early input sample, the AI random stream and/or the first update.
import R from "@dimforge/rapier3d-compat";
import { Match, idle, type Input } from "../src/match";
import { selectField } from "../src/arena";
import assert from "node:assert/strict";

await R.init();
selectField(0);
function play(seed: number, flags: number) {
  const g = new Match(seed, 0);
  const ai = g.ai.bind(g),
    apply = g.updateMech.bind(g);
  const think = flags & 1 ? 3 : 0,
    move = flags & 2 ? 3 : 0;
  let inputs: Input[] = [];
  let first = -1;
  // In the offline benchmark seat 0 is sampled just before tick advances the clock.
  // Tick subsequently requests seats 1..5, then resolves all bids together.
  // Fill the same pending object for seat 0 before resolveUse runs.
  g.ai = (m) => {
    if (m.id === 1) {
      for (let j = 1; j < 6; j++) {
        const id = (j + think) % 6;
        const next = ai(g.bots[id]);
        if (!id) Object.assign(inputs[0], next);
        else inputs[id] = next;
      }
    }
    return inputs[m.id];
  };
  let visits = 0;
  g.updateMech = (m) => {
    const id = (m.id + move) % 6;
    assert.equal(visits & (1 << id), 0);
    visits |= 1 << id;
    apply(g.bots[id], inputs[id]);
  };
  while (g.winner < 0 && g.clock < 600) {
    visits = 0;
    inputs = [idle()];
    inputs[think] = ai(g.bots[think]);
    g.tick(inputs[0]);
    if (g.winner < 0) assert.equal(visits, 63);
    if (first === -1 && g.score[0] + g.score[1]) first = g.score[1] ? 1 : 0;
    g.events.length = 0;
  }
  assert.ok(g.winner >= 0);
  const result = {
    winner: g.winner,
    first,
    score: g.score,
    seconds: +g.clock.toFixed(2),
  };
  g.dispose();
  return result;
}
const [from, to] = process.argv.slice(2).map(Number);
for (let seed = from; seed < to; seed++)
  for (const flags of seed < 38804 ? [0, 1, 2, 3] : [1, 2, 3])
    console.log(JSON.stringify({ seed, flags, ...play(seed, flags) }));
