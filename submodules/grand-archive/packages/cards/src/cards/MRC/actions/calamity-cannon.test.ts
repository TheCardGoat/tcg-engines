import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelSlug } from "../items/steel-slug.ts";
import { emeraldPistol } from "../weapons/emerald-pistol.ts";
import { describe, it, expect } from "vitest";
import { calamityCannon } from "./calamity-cannon.ts";
import { proveChampionActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers lwabipl6gt-a1 */
describe("calamityCannon — named champion discount", () => {
  proveChampionActivationDiscount({ card: calamityCannon, discount: 3, lineageName: "Polkhawk" });
});

/** @covers lwabipl6gt-a2 */
for (const branch of ["gun first", "sword first", "this turn", "expired", "ally first"])
  it(`adds ten only to the first Gun attack of our next turn without a separate trigger, ${branch}`, () => {
    const wake = entryConditionResponse("cannon-wake", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { game, p, q, object, activateFor } = cardScenario(calamityCannon, {
      name: "Polkhawk",
      reserve: 5,
      life: 40,
      zones: {
        hand: [calamityCannon, wake, wake],
        field: [steelSlug, steelSlug, emeraldPistol, trainingSword, blitzMage],
        "main-deck": copies(8),
      },
      opponent: { "main-deck": copies(8) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      gun = p.card(emeraldPistol);
    activateFor(calamityCannon, 4);
    passEffectsStack(game);
    const fire = (amount: number) => {
      const before = object(foe).damage;
      p.activateAbility(p.cards(steelSlug, { zone: "field" })[0]!, "ao8bki6fxx-a2", {
        targets: { "target-weapon": [gun.objectId] },
      });
      passEffectsStack(game);
      p.declareAttack(hero, foe, { weaponIds: [gun.objectId] });
      expect(game.state.stack).toHaveLength(0);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(before + amount);
    };
    const ready = () => {
      p.activate(p.cards(wake, { zone: "hand" })[0]!);
      passEffectsStack(game);
    };
    if (branch === "this turn") fire(4);
    advanceToMain(game, p.id, game.state.turn.number);
    if (branch === "expired") advanceToMain(game, p.id, game.state.turn.number);
    if (branch === "ally first") {
      p.declareAttack(blitzMage, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(3);
    }
    if (branch === "sword first") {
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(1);
      ready();
    }
    fire(branch === "expired" ? 4 : 14);
    if (branch !== "this turn") {
      ready();
      fire(4);
    }
  });
