import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { benedictionAngel } from "./benediction-angel.ts";

/** @covers kl4bTg57Cj-a1 */
describe("Benediction Angel — Imbue keyword", () => {
  proveImbueKeyword({
    card: benedictionAngel,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "advanced",
  });
});

/** @covers kl4bTg57Cj-a2 */
for (const advanced of [1, 2])
  for (const reveal of [true, false])
    it(`draws into memory and recovers two only when imbued, advanced=${advanced}, reveal=${reveal}`, () => {
      const { game, p, object } = damageScenario(benedictionAngel, 3, {
        zones: {
          hand: [benedictionAngel, ...copies(advanced, stormSlime), ...copies(2 - advanced)],
          "main-deck": [giantTortoise, blitzMage],
        },
      });
      const angel = p.card(benedictionAngel),
        hero = p.zone("field")[0]!,
        top = p.zone("main-deck")[0]!;
      const active = advanced === 2 && reveal;
      p.activate(angel, {
        revealForImbue: reveal,
        reservePayment: p
          .zone("hand")
          .filter((c) => c.objectId !== angel.objectId)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(object(top).zone).toBe(active ? "memory" : "main-deck");
      expect(p.zone("memory")).toHaveLength(active ? 3 : 2);
      expect(object(hero).damage).toBe(active ? 1 : 3);
    });
