import { advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { imperialRecruit } from "./imperial-recruit.ts";
import { it, expect } from "vitest";

/** @covers lzsmw3rrii-a2 */
it("gets one additional power on Foster and retains it in combat", () => {
  const { p, q, game, stat, object } = cardScenario(imperialRecruit, {
    firstPlayer: "playerTwo",
    zones: { field: [imperialRecruit], "main-deck": copies(5) },
    opponent: { "main-deck": copies(5) },
  });
  const ally = p.card(imperialRecruit),
    foe = q.zone("field")[0]!;
  expect(stat(ally, "power")).toBe(1);
  advanceToMain(game, p.id);
  expect(stat(ally, "power")).toBe(2);
  p.declareAttack(ally, foe);
  game.resolveCombatWithoutRetaliation();
  expect(object(foe).damage).toBe(2);
});
