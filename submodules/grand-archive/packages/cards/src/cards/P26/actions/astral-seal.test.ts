import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { astralSeal } from "./astral-seal.ts";
import { it, expect } from "vitest";

/** @covers e3aebjvwbc-a1 */
/** @covers e3aebjvwbc-a2 */
for (const matching of [true, false])
  for (const match of ["own", "opposing", "neither"])
    it(`checks the activation name against both banishments and banishes the negated card, class=${matching}, match=${match}`, () => {
      const { game, q, object, activateFor } = cardScenario(astralSeal, {
        matching,
        reserve: 4,
        firstPlayer: "playerTwo",
        zones: {
          hand: [astralSeal],
          graveyard: [woodlandSquirrels],
          banishment: [match === "own" ? woodlandSquirrels : giantTortoise],
        },
        opponent: {
          hand: [woodlandSquirrels],
          banishment: [match === "opposing" ? woodlandSquirrels : giantTortoise],
        },
      });
      const source = q.card(woodlandSquirrels, { zone: "hand" });
      q.activate(source);
      q.pass();
      activateFor(astralSeal, matching && match !== "neither" ? 0 : 3, {
        targets: { "target-stack-item": [game.state.stack[0]!.id] },
      });
      passEffectsStack(game);
      expect(object(source).zone).toBe("banishment");
      expect(q.zone("field")).toHaveLength(1);
      expect(game.state.stack).toHaveLength(0);
    });
