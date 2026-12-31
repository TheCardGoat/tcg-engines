import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { automatonDrone } from "../../ALC/tokens/automaton-drone.ts";
import { describe, it, expect } from "vitest";
import { aegisOfDawn } from "./aegis-of-dawn.ts";
import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";

/** @covers abipl6gt7l-a1 */
describe("aegisOfDawn — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(aegisOfDawn, false);
});

/** @covers abipl6gt7l-a2 */
for (const amount of [3, 4, 5])
  it(`summons an Automaton Drone only on individual hits of four or more to this champion, damage=${amount}`, () => {
    const hit = entryConditionResponse("hit", {
      kind: "deal-damage",
      recipient: { kind: "champion", player: "controller" },
      source: { kind: "source" },
      amount,
    });
    const other = entryConditionResponse("other", {
      kind: "deal-damage",
      recipient: { kind: "champion", player: "opponent" },
      source: { kind: "source" },
      amount: 4,
    });
    const { game, p, object } = cardScenario(aegisOfDawn, {
      definitions: [automatonDrone],
      zones: { field: [aegisOfDawn], hand: [hit, hit, other] },
    });
    const [first, second] = p.cards(hit);
    p.activate(other);
    passEffectsStack(game);
    expect(p.cards(automatonDrone)).toHaveLength(0);
    for (const [index, spell] of [first!, second!].entries()) {
      p.activate(spell);
      passEffectsStack(game);
      const tokens = p.cards(automatonDrone, { zone: "field" });
      expect(tokens).toHaveLength(amount >= 4 ? index + 1 : 0);
      for (const token of tokens)
        expect(object(token)).toMatchObject({ isToken: true, controllerId: p.id });
    }
  });
