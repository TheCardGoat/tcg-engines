import { answerDecision, currentDecision, advanceToPhase } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { mirrorboundCovenant } from "./mirrorbound-covenant.ts";

/** @covers PKnOTdQJJ1-a1 */
describe("Mirrorbound Covenant — entry draw", () => {
  proveOnEnterDraw({
    card: mirrorboundCovenant,
    abilityId: "PKnOTdQJJ1-a1",
    cost: { kind: "reserve", amount: 2 },
    destination: "memory",
  });
});

/** @covers PKnOTdQJJ1-a2 */
for (const opposing of [true, false])
  for (const n of [7, 8, 9])
    it(`discards exactly excess influence from hand or memory during that player's cleanup, opposing=${opposing}, influence=${n}`, () => {
      const zones = { memory: copies(3), hand: copies(n - 3), "main-deck": copies(5) };
      const { game, p, q, object } = cardScenario(mirrorboundCovenant, {
        firstPlayer: opposing ? "playerTwo" : "playerOne",
        zones: { ...zones, field: [mirrorboundCovenant] },
        opponent: zones,
      });
      const actor = opposing ? q : p;
      advanceToPhase(game, actor.id, "end");
      actor.pass();
      (opposing ? p : q).pass();
      if (n > 7) {
        expect(currentDecision(game)).toMatchObject({
          kind: "discard-to-influence-limit",
          playerId: actor.id,
          amount: n - 7,
          maximum: 7,
        });
        const chosen = [actor.zone("memory")[0]!, actor.zone("hand")[0]!].slice(0, n - 7);
        for (const invalid of [
          [],
          [chosen[0]!.objectId, chosen[0]!.objectId],
          [(opposing ? p : q).zone("hand")[0]!.objectId],
        ]) {
          const before = game.state;
          expect(() => answerDecision(game, "discard-to-influence-limit", invalid)).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(
          game,
          "discard-to-influence-limit",
          chosen.map((c) => c.objectId),
        );
        for (const card of chosen) expect(object(card).zone).toBe("graveyard");
      }
      expect(game.state.decision).toBeNull();
      expect(actor.zone("hand").length + actor.zone("memory").length).toBe(7);
      expect(actor.zone("graveyard")).toHaveLength(n - 7);
    });
