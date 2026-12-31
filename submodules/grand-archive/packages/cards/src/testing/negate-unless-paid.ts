import { expect, it } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { flickeringCinder } from "../cards/DTR/actions/flickering-cinder.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { cardScenario, copies, resumeScenario } from "./card-scenario.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

/** Track the original activation across a suspended payment and a save/load. */
export function proveNegateUnlessPaid(
  card: GrandArchiveTestCardDefinition,
  cost: number,
  amount: number,
  banish: boolean,
  field: readonly GrandArchiveTestCardDefinition[] = [],
) {
  for (const accept of [true, false])
    it(`requires ${amount} reserve from the target's controller, paid=${accept}`, () => {
      const { game, p, q, activateFor } = cardScenario(card, {
        reserve: cost + 1,
        firstPlayer: "playerTwo",
        zones: { field, hand: [card] },
        opponent: { hand: [flickeringCinder, ...copies(amount + 2)] },
      });
      const spell = q.card(flickeringCinder),
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      const payment = (n: number) =>
        q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      q.activate(spell, { reservePayment: payment(1), targets: { "target-1": [hero.objectId] } });
      const target = game.state.stack.at(-1)!;
      q.pass();
      activateFor(card, cost, { targets: { "target-stack-item": [target.id] } });
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-payment", playerId: q.id });
      const restored = resumeScenario(game);
      const before = restored.game.state;
      for (const n of [amount - 1, amount + 1]) {
        if (n < 0) continue;
        expect(() =>
          answerDecision(restored.game, "resolve-effect-payment", { reservePayment: payment(n) }),
        ).toThrow();
        expect(restored.game.state).toEqual(before);
      }
      answerDecision(
        restored.game,
        "resolve-effect-payment",
        accept ? { reservePayment: payment(amount) } : false,
      );
      passEffectsStack(restored.game);
      expect(restored.game.state.stack).toHaveLength(0);
      expect(restored.q.zone("memory")).toHaveLength(1 + (accept ? amount : 0));
      expect(restored.object(spell).zone).toBe(!accept && banish ? "banishment" : "graveyard");
      expect(restored.object(hero).damage).toBe(Number(accept));
      expect(restored.object(foe).states.has("distant")).toBe(accept);
      expect(
        restored.game.state.eventHistory.some(
          (event) => event.type === "stack-item-negated" && event.item.id === target.id,
        ),
      ).toBe(!accept);
    });
}
