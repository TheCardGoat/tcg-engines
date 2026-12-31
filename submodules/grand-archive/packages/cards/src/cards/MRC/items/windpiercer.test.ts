import {
  answerDecision,
  currentDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { prototypePistol } from "../../P24/weapons/prototype-pistol.ts";
import { describe, it, expect } from "vitest";
import { windpiercer } from "./windpiercer.ts";
import { proveLoadBullet } from "../../../testing/load-bullet.ts";

/** @covers hreqhj1trn-a2 */
describe("windpiercer — load into an unloaded Gun", () => {
  proveLoadBullet({ card: windpiercer, abilityId: "hreqhj1trn-a2", reserveCost: 0 });
});

/** @covers hreqhj1trn-a3 */
for (const bottom of [true, false])
  for (const windFirst of [true, false])
    it(`checks the post-glimpse top for Wind while attacking with a Gun, bottom=${bottom}, first=${windFirst}`, () => {
      const { game, p, q, object, stat } = cardScenario(windpiercer, {
        zones: {
          field: [windpiercer, prototypePistol],
          "main-deck": windFirst ? [galesMare, blitzMage] : [blitzMage, galesMare],
        },
      });
      const bullet = p.card(windpiercer),
        gun = p.card(prototypePistol),
        foe = q.zone("field")[0]!,
        top = p.zone("main-deck")[0]!;
      p.activateAbility(bullet, "hreqhj1trn-a2", { targets: { "target-weapon": [gun.objectId] } });
      passEffectsStack(game);
      expect(object(bullet).zone).toBe("loaded");
      p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [gun.objectId] });
      advanceCombatToTrigger(game, "hreqhj1trn-a3");
      passEffectsStack(game);
      expect(currentDecision(game)).toMatchObject({
        kind: "resolve-glimpse",
        cardIds: [top.objectId],
      });
      answerDecision(game, "resolve-glimpse", {
        kind: "reorder",
        top: bottom ? [] : [top.objectId],
        bottom: bottom ? [top.objectId] : [],
      });
      passEffectsStack(game);
      const bonus = bottom !== windFirst ? 2 : 0;
      expect(stat(bullet, "power")).toBe(1 + bonus);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(2 + bonus);
    });
