import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { priestessOfFlame } from "./priestess-of-flame.ts";
import { it, expect } from "vitest";

/** @covers opvc8sugly-a1 */
for (const [matching, accept] of [
  [false, false],
  [true, false],
  [true, true],
])
  it(`takes optional damage before gathering twice, matching=${matching}, accept=${accept}`, () => {
    const { p, game, pay, object } = cardScenario(priestessOfFlame, {
      matching,
      reserve: 2,
      definitions: herbs,
      zones: { hand: [priestessOfFlame] },
    });
    const hero = p.zone("field")[0]!;
    p.activate(priestessOfFlame, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(0);
    if (matching) {
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(hero).damage).toBe(accept ? 3 : 0);
    gatheredHerbs(game, accept ? 2 : 0);
  });
