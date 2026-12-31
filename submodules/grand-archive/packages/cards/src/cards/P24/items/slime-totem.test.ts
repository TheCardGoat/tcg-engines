import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { engineeredSlime } from "../../MRC/allies/engineered-slime.ts";
import { slimeTotem } from "./slime-totem.ts";
import { it, expect } from "vitest";

/** @covers jwanjcy453-a1 */
it("wakes a friendly Slime at the start of the end phase without extending Vigor to other allies or opposing Slimes", () => {
  const { p, q, game, object } = cardScenario(slimeTotem, {
    level: 4,
    zones: { field: [slimeTotem, engineeredSlime, giantTortoise] },
    opponent: { field: [engineeredSlime] },
  });
  const slime = p.card(engineeredSlime),
    turtle = p.card(giantTortoise),
    foe = q.zone("field")[0]!;
  const vigor = (ref: typeof slime) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
      (k) => k.name === "vigor",
    );
  expect([slime, turtle, q.card(engineeredSlime)].map(vigor)).toEqual([true, false, false]);
  for (const ally of [slime, turtle]) {
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(ally).states.has("rested")).toBe(true);
  }
  advanceToPhase(game, p.id, "end");
  passEffectsStack(game);
  expect(object(slime).states.has("rested")).toBe(false);
  expect(object(turtle).states.has("rested")).toBe(true);
});
