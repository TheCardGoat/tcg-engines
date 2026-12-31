import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { elucidatePlans } from "./elucidate-plans.ts";
import { proveRepeatedChampionCounterAction } from "../../../testing/champion-counter-action.ts";

/** @covers GoC1YaaCUV-a1 */

describe("elucidatePlans counters and payment", () => {
  proveRepeatedChampionCounterAction(elucidatePlans, "preparation", 2, 2, false);
});

/** @covers GoC1YaaCUV-a2 */
for (const matching of [true, false])
  for (const element of [true, false])
    it(`applies both bonuses to each reveal from memory, matching=${matching}, element=${element}`, () => {
      const base = createClassBonusTestChampion(elucidatePlans, matching, "activation-discount");
      const champion = element
        ? base
        : {
            ...base,
            layout: {
              kind: "single-faced" as const,
              face: { ...requireSingleFace(base), elements: ["NORM"] as const },
            },
          };
      const reveal = entryConditionResponse("reveal", {
        kind: "reveal",
        player: "controller",
        selection: {
          id: "memory",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "all" },
          candidates: {
            kind: "card",
            zones: ["memory"],
            relationship: "zone-of",
            player: "controller",
          },
        },
      });
      const { game, p, object } = cardScenario(elucidatePlans, {
        champion,
        zones: { hand: copies(2, reveal), memory: [elucidatePlans] },
        opponent: { memory: [elucidatePlans] },
      });
      const source = p.card(elucidatePlans),
        hero = p.zone("field")[0]!;
      for (const [index, action] of p.cards(reveal).entries()) {
        p.activate(action);
        passEffectsStack(game);
        expect(object(hero).counters.preparation ?? 0).toBe(matching && element ? index + 1 : 0);
        expect(object(source).zone).toBe("memory");
      }
    });
