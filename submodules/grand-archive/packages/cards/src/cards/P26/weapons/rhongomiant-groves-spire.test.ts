import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { rhongomiantGrovesSpire } from "./rhongomiant-groves-spire.ts";
import { it, expect } from "vitest";

/** @covers clS3E0HrZL-a2 */
/** @covers clS3E0HrZL-a3 */
for (const bonus of [true, false])
  for (const influence of [7, 8, 9])
    for (const accept of [true, false]) {
      if (!bonus && accept) continue;
      it(`applies Mordred's weapon bonus at eight influence and may return memory when durability is spent, bonus=${bonus}, influence=${influence}, accept=${accept}`, () => {
        const { p, q, game, stat, object } = cardScenario(rhongomiantGrovesSpire, {
          name: bonus ? "Mordred" : "Other",
          zones: { field: [rhongomiantGrovesSpire], memory: copies(2) },
          opponent: { hand: copies(influence - 3), memory: copies(3) },
        });
        const weapon = p.card(rhongomiantGrovesSpire),
          foe = q.zone("field")[0]!,
          card = p.zone("memory")[0]!,
          power = bonus && influence >= 8 ? 6 : 2;
        expect(stat(weapon, "power")).toBe(power);
        p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [weapon.objectId] });
        advanceCombatToTrigger(game, "clS3E0HrZL-a3");
        passEffectsStack(game);
        if (bonus) {
          answerDecision(game, "resolve-optional-effect", accept);
          if (accept) {
            expect(() =>
              answerDecision(game, "resolve-effect-choice", [q.zone("memory")[0]!.objectId]),
            ).toThrow();
            answerDecision(game, "resolve-effect-choice", [card.objectId]);
          }
          passEffectsStack(game);
        }
        game.resolveCombatWithoutRetaliation();
        expect(object(weapon).counters.durability).toBe(2);
        expect(object(foe).damage).toBe(power);
        expect(object(card).zone).toBe(accept ? "hand" : "memory");
      });
    }
