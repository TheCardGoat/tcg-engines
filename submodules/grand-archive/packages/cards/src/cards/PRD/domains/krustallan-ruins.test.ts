import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { krustallanRuins } from "./krustallan-ruins.ts";
import { it, expect } from "vitest";

/** @covers fei7chsbal-a1 */
for (const owner of ["caster", "opponent"])
  for (const answer of ["pay", "decline", "empty"])
    it(`lets only the entering ally's controller pay to keep it awake, Ruins=${owner}, ${answer}`, () => {
      const { game, p, q, pay, object } = cardScenario(krustallanRuins, {
        reserve: answer === "empty" ? 3 : 4,
        zones: { field: owner === "caster" ? [krustallanRuins] : [], hand: [blitzMage] },
        opponent: { field: owner === "opponent" ? [krustallanRuins] : [], hand: copies(3) },
      });
      const ally = p.card(blitzMage);
      p.activate(ally, { reservePayment: pay(3) });
      passEffectsStack(game);
      if (answer !== "empty" || game.state.decision) {
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-payment",
          playerId: p.id,
        });
        const before = game.state;
        expect(() =>
          answerDecision(game, "resolve-effect-payment", {
            reservePayment: [{ kind: "card", cardId: q.zone("hand")[0]!.objectId }],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(
          game,
          "resolve-effect-payment",
          answer === "pay" ? { reservePayment: pay(1) } : false,
        );
        passEffectsStack(game);
      }
      expect(p.zone("memory")).toHaveLength(answer === "pay" ? 4 : 3);
      expect(object(ally).states.has("rested")).toBe(answer !== "pay");
      expect(q.zone("memory")).toHaveLength(0);
    });
