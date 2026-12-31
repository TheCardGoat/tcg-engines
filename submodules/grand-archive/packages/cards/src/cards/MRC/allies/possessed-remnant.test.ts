import { damageScenario } from "../../../testing/damage-scenario.ts";
import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { ominousShadow } from "../../EVP/tokens/ominous-shadow.ts";
import { possessedRemnant } from "./possessed-remnant.ts";
import { it, expect } from "vitest";

/** @covers lhtiymuyv3-a1 */
for (const tristan of [true, false])
  for (const damage of [1, 4])
    it(`summons an Ominous Shadow and recovers at most three for Tristan, bonus=${tristan}, damage=${damage}`, () => {
      const kill = removeAllies();
      const { game, p, object } = damageScenario(possessedRemnant, damage, {
        name: tristan ? "Tristan" : "Other",
        definitions: [ominousShadow],
        zones: { field: [possessedRemnant], hand: [kill] },
      });
      const hero = p.zone("field")[0]!;
      p.activate(kill);
      passEffectsStack(game);
      expect(object(p.card(possessedRemnant)).zone).toBe("graveyard");
      expect(object(hero).damage).toBe(tristan ? Math.max(0, damage - 3) : damage);
      const tokens = p.cards(ominousShadow, { zone: "field" });
      expect(tokens).toHaveLength(Number(tristan));
      if (tristan) expect(object(tokens[0]!)).toMatchObject({ controllerId: p.id, isToken: true });
    });
