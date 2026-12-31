import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { gloamspireHeadhunter } from "./gloamspire-headhunter.ts";
import { it, expect } from "vitest";

/** @covers r278evrcdz-a2 */
for (const branch of ["pay", "decline", "no class", "champion"])
  it(`offers the hit ally's controller three reserve to avoid destruction, ${branch}`, () => {
    const { p, q, game, object } = cardScenario(gloamspireHeadhunter, {
      matching: branch !== "no class",
      zones: { field: [gloamspireHeadhunter] },
      opponent: { field: [giantTortoise], hand: copies(3) },
    });
    const foe = q.zone("field")[0]!,
      ally = q.card(giantTortoise);
    p.declareAttack(gloamspireHeadhunter, branch === "champion" ? foe : ally);
    advanceCombatToTrigger(game, "r278evrcdz-a2");
    passEffectsStack(game);
    if (branch === "pay" || branch === "decline") {
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-payment", playerId: q.id });
      expect(game.markedDamage(ally.objectId)).toBe(1);
      answerDecision(
        game,
        "resolve-effect-payment",
        branch === "pay"
          ? {
              reservePayment: q
                .zone("hand")
                .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
            }
          : false,
      );
      passEffectsStack(game);
    }
    if (game.state.combat) game.resolveCombatWithoutRetaliation();
    expect(object(ally).zone).toBe(branch === "decline" ? "graveyard" : "field");
    expect(q.zone("memory")).toHaveLength(branch === "pay" ? 3 : 0);
    expect(object(foe).damage).toBe(Number(branch === "champion"));
  });
