import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { lostBeing } from "../tokens/lost-being.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { equivalentExchange } from "./equivalent-exchange.ts";
import { it, expect } from "vitest";

/** @covers qvB66hupGQ-a1 */
for (const own of [false, true])
  for (const accept of [false, true])
    it(`summons rested and buffs and wakes only after two allies from one graveyard are banished, own=${own}, accept=${accept}`, () => {
      const graveyard = [woodlandSquirrels, giantTortoise, fireball];
      const { p, q, game, pay, object, stat } = cardScenario(equivalentExchange, {
        reserve: 4,
        definitions: [lostBeing],
        zones: { hand: [equivalentExchange], graveyard },
        opponent: { graveyard },
      });
      const owner = own ? p : q,
        other = own ? q : p;
      const targets = [
        owner.card(woodlandSquirrels, { zone: "graveyard" }),
        owner.card(giantTortoise),
      ];
      p.activate(equivalentExchange, { reservePayment: pay(4) });
      passEffectsStack(game);
      const token = p.card(lostBeing, { zone: "field" });
      expect(object(token).isToken).toBe(true);
      expect(object(token).states.has("rested")).toBe(true);
      expect(stat(token, "power")).toBe(2);
      answerDecision(game, "resolve-optional-effect", accept);
      if (accept) {
        const choose = (cards: typeof targets) =>
          answerDecision(
            game,
            "resolve-effect-choice",
            cards.map((c) => c.objectId),
          );
        const before = game.state;
        for (const cards of [
          [targets[0]!],
          [targets[0]!, targets[0]!],
          [targets[0]!, owner.card(fireball)],
          [targets[0]!, other.card(giantTortoise)],
        ]) {
          expect(() => choose(cards)).toThrow();
          expect(game.state).toEqual(before);
        }
        choose(targets);
      }
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(object(token).states.has("rested")).toBe(!accept);
      expect(object(token).counters.buff ?? 0).toBe(accept ? 1 : 0);
      expect(stat(token, "power")).toBe(accept ? 3 : 2);
      for (const target of targets)
        expect(object(target).zone).toBe(accept ? "banishment" : "graveyard");
      expect(object(other.card(giantTortoise)).zone).toBe("graveyard");
    });

it("cannot combine two graveyards to wake the token", () => {
  const { p, game, object, pay } = cardScenario(equivalentExchange, {
    reserve: 4,
    definitions: [lostBeing],
    zones: { hand: [equivalentExchange], graveyard: [giantTortoise] },
    opponent: { graveyard: [giantTortoise] },
  });
  p.activate(equivalentExchange, { reservePayment: pay(4) });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  const token = p.card(lostBeing);
  expect(object(token).states.has("rested")).toBe(true);
  expect(object(token).counters.buff ?? 0).toBe(0);
});
