import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { razorvine } from "../../ALC/tokens/razorvine.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { astromechAttendant } from "./astromech-attendant.ts";
import { it, expect } from "vitest";

/** @covers mloejozihs-a1 */
/** @covers mloejozihs-a2 */
for (const matching of [false, true])
  for (const brew of [false, true])
    it(`gathers on entry with class and draws into memory only when brewing, matching=${matching}, brew=${brew}`, () => {
      const { p, game, object, pay } = cardScenario(astromechAttendant, {
        matching,
        reserve: 5,
        definitions: herbs,
        zones: {
          hand: [astromechAttendant, speedPotion],
          field: [springleaf, razorvine],
          "main-deck": copies(5),
        },
      });
      p.activate(astromechAttendant, { reservePayment: pay(2) });
      passEffectsStack(game);
      const ingredients = gatheredHerbs(game, matching ? 5 : 2);
      const [first, second] = p.zone("main-deck");
      if (brew)
        p.activate(speedPotion, {
          activationMethod: "brew",
          brewIngredientIds: ingredients.slice(0, 2).map((c) => c.objectId),
        });
      else p.activate(speedPotion, { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(object(first!).zone).toBe(brew ? "memory" : "main-deck");
      expect(object(second!).zone).toBe(brew ? "hand" : "main-deck");
      expect(p.zone("memory")).toHaveLength(brew ? 3 : 5);
    });
