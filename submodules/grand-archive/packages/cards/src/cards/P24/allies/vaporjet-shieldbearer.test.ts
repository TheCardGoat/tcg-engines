import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { vaporjetShieldbearer } from "./vaporjet-shieldbearer.ts";
import { it, expect } from "vitest";

/** @covers 8lrj52215u-a2 */
for (const mode of ["accept", "keep", "off-class", "prevent"])
  it(`looks at exactly the top card on hit, then may mill it, ${mode}`, () => {
    const { p, q, game, object, pay } = cardScenario(vaporjetShieldbearer, {
      matching: mode !== "off-class",
      reserve: 1,
      zones: {
        hand: [aeneanWard],
        field: [vaporjetShieldbearer],
        "main-deck": [blitzMage, ...copies(3)],
      },
    });
    const foe = q.zone("field")[0]!,
      deck = p.zone("main-deck"),
      top = deck[0]!;
    if (mode === "prevent") {
      p.activate(aeneanWard, { targets: { "target-1": [foe.objectId] }, reservePayment: pay(1) });
      passEffectsStack(game);
    }
    p.declareAttack(p.card(vaporjetShieldbearer), foe);
    const triggered = mode === "accept" || mode === "keep";
    if (triggered) {
      advanceCombatToTrigger(game, "8lrj52215u-a2");
      passEffectsStack(game);
      expect(object(top).zone).toBe("main-deck");
      answerDecision(game, "resolve-optional-effect", mode === "accept");
      passEffectsStack(game);
    }
    if (game.state.combat) game.resolveCombatWithoutRetaliation();
    expect(
      game.state.eventHistory.flatMap((e) =>
        e.type === "cards-looked-at" && e.playerId === p.id ? e.objectIds : [],
      ),
    ).toEqual(triggered ? [top.objectId] : []);
    expect(p.zone("main-deck")).toEqual(mode === "accept" ? deck.slice(1) : deck);
    expect(object(top).zone).toBe(mode === "accept" ? "graveyard" : "main-deck");
    expect(object(foe).damage).toBe(mode === "prevent" ? 0 : 1);
  });
