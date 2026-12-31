import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { protoKeyCrest } from "../../P25/items/proto-key-crest.ts";
import { foundPower } from "./found-power.ts";
import { it, expect } from "vitest";

/** @covers 8pIXnuI1Df-a1 */
for (const crest of [true, false])
  for (const n of [0, 1, 2])
    it(`empowers and, with the Crest, draws one per discard, crest=${crest}, discards=${n}`, () => {
      const { game, p, object, pay } = cardScenario(foundPower, {
        reserve: 1,
        zones: {
          field: crest ? [protoKeyCrest] : [],
          hand: [foundPower, ...copies(3, giantTortoise)],
          "main-deck": copies(5),
        },
        opponent: { field: [protoKeyCrest] },
      });
      const hand = p.cards(giantTortoise),
        deck = p.zone("main-deck");
      p.activate(foundPower, { reservePayment: pay(1) });
      passEffectsStack(game);
      expect(game.state.players[p.id]!.states.empower).toBe(3);
      if (crest) {
        const ids = hand.map((c) => c.objectId);
        expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
        expect(() => answerDecision(game, "resolve-effect-choice", [deck[0]!.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", ids.slice(0, n));
        passEffectsStack(game);
      }
      const drawn = crest ? n : 0;
      expect(game.state.decision).toBeNull();
      expect(p.zone("hand")).toEqual([...hand.slice(drawn), ...deck.slice(0, drawn)]);
      expect(p.zone("main-deck")).toEqual(deck.slice(drawn));
      for (const discarded of hand.slice(0, drawn))
        expect(object(discarded).zone).toBe("graveyard");
    });
