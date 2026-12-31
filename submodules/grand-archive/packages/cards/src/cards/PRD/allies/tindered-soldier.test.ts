import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { torchingReach } from "../../AMB/actions/torching-reach.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { tinderedSoldier } from "./tindered-soldier.ts";
import { it, expect } from "vitest";

/** @covers KEhmWGivJp-a1 */
it("counts a Fire discard once, ignoring reserve payment, a non-Fire discard, and later Fire discards", () => {
  const { p, q, game, stat, object, pay } = cardScenario(tinderedSoldier, {
    reserve: 6,
    zones: {
      hand: [...copies(3, torchingReach), ...copies(3, fireball), giantTortoise],
      field: [tinderedSoldier],
      "main-deck": copies(5),
    },
    opponent: { field: [tinderedSoldier] },
  });
  const source = p.card(tinderedSoldier),
    foe = q.card(tinderedSoldier),
    fire = p.cards(fireball);
  for (const [index, discard] of [p.card(giantTortoise), fire[1]!, fire[2]!].entries()) {
    const payment =
      index === 0 ? [{ kind: "card" as const, cardId: fire[0]!.objectId }, ...pay(1)] : pay(2);
    p.activate(p.cards(torchingReach, { zone: "hand" })[0]!, { reservePayment: payment });
    passEffectsStack(game);
    expect(object(source).counters.buff ?? 0).toBe(index === 2 ? 1 : 0);
    answerDecision(game, "resolve-effect-choice", [discard.objectId]);
    passEffectsStack(game);
    expect(object(discard).zone).toBe("graveyard");
    expect(object(source).counters.buff ?? 0).toBe(index === 0 ? 0 : 1);
    expect(stat(source, "power")).toBe(index === 0 ? 1 : 2);
    expect(object(foe).counters.buff ?? 0).toBe(0);
  }
});
