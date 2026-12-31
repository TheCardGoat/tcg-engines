import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { strikingTides } from "../attacks/striking-tides.ts";
import { describe, it, expect } from "vitest";
import { flawlessSpiritOfMordred } from "./flawless-spirit-of-mordred.ts";
import { proveStartingGlimpse } from "../../../testing/starting-glimpse.ts";

/** @covers cXEI5vo6iG-a3 */
describe("Flawless Spirit of Mordred — draw before glimpse", () => {
  proveStartingGlimpse({ card: flawlessSpiritOfMordred, count: 4, draw: 7, drawFirst: true });
});

/** @covers cXEI5vo6iG-a2 */
it("rejects a differently named level one and accepts Mordred from the starting Spirit", () => {
  const right = lineageTestChampion("Mordred", 1),
    wrong = lineageTestChampion("Rai", 1);
  const { p, game, object } = cardScenario(flawlessSpiritOfMordred, {
    phase: "materialize",
    champion: flawlessSpiritOfMordred,
    zones: { "material-deck": [right, wrong], memory: copies(1) },
  });
  const hero = p.card(flawlessSpiritOfMordred),
    before = game.state;
  expect(() => p.materialize(wrong)).toThrow("does not satisfy an active requirement");
  expect(game.state).toEqual(before);
  p.materialize(right);
  passEffectsStack(game);
  expect(object(hero).activeDefinitionId).toBe(right.canonicalId);
});
it("does not enable Mordred Bonus on the Spirit itself", () => {
  const { game, p, object, pay } = cardScenario(flawlessSpiritOfMordred, {
    champion: flawlessSpiritOfMordred,
    zones: { hand: [strikingTides], graveyard: [reclaim] },
    reserve: 3,
  });
  const hero = p.card(flawlessSpiritOfMordred),
    foe = game.player("player-two").zone("field")[0]!;
  p.activate(strikingTides, { attackAttackerId: hero.objectId, reservePayment: pay(3) });
  passEffectsStack(game);
  declareResolvedAttack(game, hero.objectId, foe.objectId, "attack with the Spirit");
  game.resolveCombatWithoutRetaliation();
  expect(object(hero).states.has("rested")).toBe(true);
  expect(object(p.card(reclaim)).zone).toBe("graveyard");
});
