import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { aquamirageWhisper } from "./aquamirage-whisper.ts";
import { it, expect } from "vitest";

/** @covers 3n5x9fbkn0-a2 */
for (const matching of [true, false])
  for (const charges of [1, 3])
    it(`glimpses one plus hit damage and mills the chosen top card, class=${matching}, charges=${charges}`, () => {
      const { game, p, q, object, pay } = cardScenario(aquamirageWhisper, {
        matching,
        reserve: charges,
        zones: {
          field: [aquamirageWhisper],
          hand: copies(charges, resonantAether),
          "main-deck": copies(7),
        },
      });
      const weapon = p.card(aquamirageWhisper),
        foe = q.zone("field")[0]!,
        original = p.zone("main-deck");
      expect(() =>
        p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [weapon.objectId] }),
      ).toThrow();
      for (const charge of p.cards(resonantAether)) {
        p.activate(charge, { reservePayment: pay(1) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
        passEffectsStack(game);
      }
      p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [weapon.objectId] });
      advanceCombatToTrigger(game, "3n5x9fbkn0-a2");
      passEffectsStack(game);
      expect(object(foe).damage).toBe(1 + charges);
      if (matching) {
        const deck = reorderGlimpse(game, p.id, 2 + charges);
        expect(object(deck[0]!).zone).toBe("graveyard");
        expect(p.zone("main-deck")).toEqual(deck.slice(1));
      } else expect(p.zone("main-deck")).toEqual(original);
      if (game.state.combat) game.resolveCombatWithoutRetaliation();
    });
