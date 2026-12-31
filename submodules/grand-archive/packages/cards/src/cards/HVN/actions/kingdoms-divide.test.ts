import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, scenarioHandles } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { kingdomsDivide } from "./kingdoms-divide.ts";
import { proveLevelFloatingMemory } from "../../../testing/level-floating-memory.ts";

/** @covers qy34r8gffr-a2 */
describe("kingdomsDivide — level Floating Memory", () => {
  proveLevelFloatingMemory(kingdomsDivide, 2);
});

/** @covers qy34r8gffr-a1 */
for (const named of [true, false])
  it(`changes the named card's price for both players until our next turn, matching=${named}`, () => {
    const { game, p, q, pay, activateFor } = cardScenario(kingdomsDivide, {
      reserve: 12,
      zones: { hand: [kingdomsDivide, blitzMage, blitzMage], "main-deck": copies(6) },
      opponent: { hand: [blitzMage, ...copies(6)], "main-deck": copies(5) },
    });
    const [first, second] = p.cards(blitzMage);
    p.activate(kingdomsDivide, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", "Not a card in the program"),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", named ? "Blitz Mage" : "Woodland Squirrels");
    passEffectsStack(game);
    const price = named ? 5 : 3;
    activateFor(first!, price);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    const opponent = scenarioHandles(game, q.id, p.id);
    opponent.activateFor(blitzMage, price);
    passEffectsStack(game);
    advanceToMain(game, p.id);
    activateFor(second!, 3);
    passEffectsStack(game);
  });
