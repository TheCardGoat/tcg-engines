import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { aquatechShell } from "../items/aquatech-shell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { outfittedRavager } from "./outfitted-ravager.ts";
import { it, expect } from "vitest";

/** @covers YZIyPCvgzH-a1 */
for (const matching of [true, false])
  for (const attach of [true, false])
    it(`draws then chooses a discard for a new Link to this ally, matching=${matching}, attached=${attach}`, () => {
      const { game, p, object, pay } = cardScenario(outfittedRavager, {
        reserve: 3,
        matching,
        zones: {
          field: [outfittedRavager, giantTortoise],
          hand: [aquatechShell, blitzMage],
          "main-deck": [giantTortoise],
        },
      });
      const host = p.card(attach ? outfittedRavager : giantTortoise),
        top = p.zone("main-deck")[0]!,
        hand = p.card(blitzMage);
      p.activate(aquatechShell, {
        targets: { "intrinsic-link-target": [host.objectId] },
        reservePayment: pay(3),
      });
      expect(object(top).zone).toBe("main-deck");
      passEffectsStack(game);
      if (matching && attach) {
        expect(object(top).zone).toBe("hand");
        expect(() => answerDecision(game, "resolve-effect-choice", [host.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [top.objectId]);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(top).zone).toBe(matching && attach ? "graveyard" : "main-deck");
      expect(object(hand).zone).toBe("hand");
    });
