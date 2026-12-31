import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { describe, it, expect } from "vitest";
import { wrathfulSlime } from "./wrathful-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers wjaq7t8vbf-a1 */
describe("Wrathful Slime Pride", () => {
  provePrideAlly({ card: wrathfulSlime, power: 1, pride: 4 });
});

/** @covers wjaq7t8vbf-a2 */
for (const matching of [true, false])
  for (const damage of [0, 4, 5, 9, 10, 29, 30, 31])
    it(`uses whole groups of five damage counters on entry, class=${matching}, damage=${damage}`, () => {
      const { game, p, object, stat, activateFor } = damageScenario(wrathfulSlime, damage, {
        matching,
        reserve: 5,
        zones: { hand: [wrathfulSlime] },
      });
      const ally = p.card(wrathfulSlime);
      activateFor(ally, 4);
      passEffectsStack(game);
      const buffs = matching ? Math.floor(damage / 5) : 0;
      expect(object(ally).counters.buff ?? 0).toBe(buffs);
      expect(stat(ally, "life")).toBe(1 + buffs);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
          (k) => k.name === "immortality",
        ),
      ).toBe(buffs >= 6);
    });

/** @covers wjaq7t8vbf-a3 */
for (const count of [5, 6, 7])
  it(`prevents a destruction only from six buffs onward, buffs=${count}`, () => {
    const destroy = removeAllies();
    const { game, p, object, pay } = damageScenario(wrathfulSlime, count * 5, {
      reserve: 4,
      zones: { hand: [wrathfulSlime, destroy] },
    });
    const slime = p.card(wrathfulSlime);
    p.activate(slime, { reservePayment: pay(4) });
    passEffectsStack(game);
    expect(object(slime).counters.buff).toBe(count);
    p.activate(destroy);
    passEffectsStack(game);
    expect(object(slime).zone).toBe(count >= 6 ? "field" : "graveyard");
  });
