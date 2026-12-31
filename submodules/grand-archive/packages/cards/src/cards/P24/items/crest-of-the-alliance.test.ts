import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../actions/nascent-blast.ts";
import { imperialRecruit } from "../allies/imperial-recruit.ts";
import { crestOfTheAlliance } from "./crest-of-the-alliance.ts";
import { it, expect } from "vitest";

/** @covers ojwk0pw0y6-a1 */
for (const fostered of [false, true])
  for (const accept of [false, true])
    it(`trades the Crest for a card after a friendly fostered ally dies, fostered=${fostered}, accept=${accept}`, () => {
      const { p, game, object, pay } = cardScenario(crestOfTheAlliance, {
        reserve: 3,
        zones: {
          field: [crestOfTheAlliance, imperialRecruit],
          hand: [nascentBlast],
          "main-deck": copies(5),
        },
        opponent: { "main-deck": copies(5) },
      });
      const crest = p.card(crestOfTheAlliance),
        ally = p.card(imperialRecruit);
      if (fostered) advanceToMain(game, p.id, game.state.turn.number);
      const top = p.zone("main-deck")[0]!;
      p.activate(nascentBlast, {
        reservePayment: pay(3),
        targets: { "target-1": [ally.objectId] },
      });
      passEffectsStack(game);
      expect(object(ally).zone).toBe("graveyard");
      if (fostered) {
        expect(object(crest).zone).toBe("field");
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(crest).zone).toBe(accept && fostered ? "banishment" : "field");
      expect(object(top).zone).toBe(accept && fostered ? "hand" : "main-deck");
    });
