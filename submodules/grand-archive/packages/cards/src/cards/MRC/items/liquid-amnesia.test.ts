import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe, it, expect } from "vitest";
import { liquidAmnesia } from "./liquid-amnesia.ts";
import { proveAgingPotion } from "../../../testing/aging-potion.ts";

/** @covers k0hliqs2hi-a1 */
describe("Liquid Amnesia Brew", () => {
  proveBrewPotion({
    card: liquidAmnesia,
    reserveCost: 2,
    ingredients: [blightroot],
    wrongIngredients: [manaroot],
  });
});

/** @covers k0hliqs2hi-a2 */
describe("liquid-amnesia — Class Bonus aging", () =>
  proveAgingPotion({ card: liquidAmnesia, classBonus: true }));

/** @covers k0hliqs2hi-a3 */
for (const amount of [2, 3, 5, 6, 9])
  for (const opposing of [true, false])
    it(`uses the last known age in groups of three and the selected player's memory, age=${amount}, opponent=${opposing}`, () => {
      const age = entryConditionResponse("age", {
        kind: "add-counter",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "type", oneOf: ["ITEM"] },
          },
        },
        amount,
        counter: { named: "age" },
      });
      const { p, q, game, object } = cardScenario(liquidAmnesia, {
        zones: { field: [liquidAmnesia], memory: copies(2, giantTortoise), hand: [age] },
        opponent: { memory: copies(2, blitzMage) },
      });
      const source = p.card(liquidAmnesia),
        target = opposing ? q : p,
        other = opposing ? p : q;
      p.activate(age);
      passEffectsStack(game);
      expect(object(source).counters["named:age"]).toBe(amount);
      p.activateAbility(source, "k0hliqs2hi-a3", { targets: { "target-player": [target.id] } });
      expect(object(source).zone).toBe("graveyard");
      expect(target.zone("memory")).toHaveLength(2);
      const resumed = resumeScenario(game);
      passEffectsStack(game);
      passEffectsStack(resumed.game);
      const count = Math.min(2, Math.floor(amount / 3));
      expect(game.state.decision).toBeNull();
      expect(target.zone("memory")).toHaveLength(2 - count);
      expect(target.zone("banishment")).toHaveLength(count);
      expect(target.zone("banishment")).toEqual(resumed.game.player(target.id).zone("banishment"));
      expect(other.zone("memory")).toHaveLength(2);
    });
