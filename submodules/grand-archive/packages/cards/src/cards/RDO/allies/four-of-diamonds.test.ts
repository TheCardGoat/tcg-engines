import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { threeOfSpades } from "../../DTR/allies/three-of-spades.ts";
import { twoOfHearts } from "../../DTR/allies/two-of-hearts.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { describe, it, expect } from "vitest";
import { fourOfDiamonds } from "./four-of-diamonds.ts";
import { proveRetortCard } from "../../../testing/retort-card.ts";

/** @covers NsnBhlVzTV-a1 */
describe("fourOfDiamonds Retort", () => proveRetortCard(fourOfDiamonds, 3));

/** @covers NsnBhlVzTV-a2 */
for (const count of [0, 1, 2])
  it(`reveals ${count} Suited cards from memory and generates that many Bolts`, () => {
    const { game, p, q, activate, used } = cardistryScenario(fourOfDiamonds, "NsnBhlVzTV-a2", 4, {
      zones: { memory: [twoOfHearts, threeOfSpades, fiveOfSpades] },
      definitions: [boltOfDiamonds],
    });
    const eligible = p.zone("memory").map((c) => c.objectId);
    activate();
    const reveal = (ids: readonly string[]) => answerDecision(game, "resolve-effect-choice", ids);
    for (const invalid of [
      eligible,
      [p.zone("memory").at(-1)!.objectId],
      [q.card(twoOfHearts).objectId],
    ])
      expect(() => reveal(invalid)).toThrow();
    reveal(eligible.slice(0, count));
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(5 + count);
    expect(p.cards(boltOfDiamonds, { zone: "memory" })).toHaveLength(count);
    expect(q.cards(boltOfDiamonds)).toHaveLength(0);
    used();
  });
