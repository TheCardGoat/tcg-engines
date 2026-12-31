import { currentsCardFixture } from "../../../testing/currents-card-fixture.ts";
import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { it, expect } from "vitest";

/** @covers qh5mpkyl60-a1 */
for (const kongming of [true, false])
  for (const direction of [undefined, "east", "south", "west"])
    it(`permits only Kongming to choose a different current at end, bonus=${kongming}, direction=${direction}`, () => {
      const { game, p, q } = currentsCardFixture("p1", {}, kongming);
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      if (kongming) {
        answerDecision(game, "resolve-optional-effect", Boolean(direction));
        if (direction) {
          const before = game.state;
          expect(() => answerDecision(game, "resolve-direction-choice", "north")).toThrow();
          expect(game.state).toEqual(before);
          answerDecision(game, "resolve-direction-choice", direction);
        }
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(game.state.players[p.id]!.states["shifting-currents"]).toBe(
        kongming && direction ? direction : "north",
      );
      expect(game.state.players[q.id]!.states["shifting-currents"]).toBe("north");
    });
