import {
  answerDecision,
  currentDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { xuchangFrozenCitadel } from "./xuchang-frozen-citadel.ts";
import { it, expect } from "vitest";

/** @covers xpb20rar4k-a2 */
for (const choice of ["pay", "decline", "no floating memory"] as const)
  it(`offers the opponent their own Floating Memory before taxing the next activation once, ${choice}`, () => {
    const { p, q, game, object } = cardScenario(xuchangFrozenCitadel, {
      zones: { field: [xuchangFrozenCitadel], graveyard: [reclaim], "main-deck": copies(3) },
      opponent: {
        hand: [blitzMage, blitzMage, ...copies(10)],
        graveyard: [giantTortoise, ...(choice === "no floating memory" ? [] : [reclaim])],
        "main-deck": copies(4),
      },
    });
    advanceToPhase(game, q.id, "recollection");
    passEffectsStack(game);
    if (currentDecision(game)?.kind === "resolve-optional-effect") {
      expect(currentDecision(game)?.playerId).toBe(q.id);
      answerDecision(game, "resolve-optional-effect", choice === "pay");
      if (choice === "pay" && currentDecision(game)?.kind === "resolve-effect-choice") {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [q.card(giantTortoise).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [q.card(reclaim).objectId]);
      }
      passEffectsStack(game);
    }
    expect(q.cards(reclaim, { zone: "banishment" })).toHaveLength(Number(choice === "pay"));
    expect(object(p.card(reclaim)).zone).toBe("graveyard");
    advanceToMain(game, q.id);
    for (const [index, spell] of q.cards(blitzMage).entries()) {
      const taxed = index === 0 && choice !== "pay";
      const use = (n: number) =>
        q.activate(spell, {
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
      expect(() => use(taxed ? 3 : 5)).toThrow();
      use(taxed ? 5 : 3);
      passEffectsStack(game);
      expect(object(spell).zone).toBe("field");
    }
  });
