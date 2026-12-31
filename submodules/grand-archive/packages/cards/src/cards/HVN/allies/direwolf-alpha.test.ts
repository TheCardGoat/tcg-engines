import { describe, expect, it } from "vitest";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { proveOptionalFireBanishEntry } from "../../../testing/optional-fire-banish-entry.ts";
import { proveOtherSubtypePower } from "../../../testing/other-subtype-power.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { direwolfAlpha } from "./direwolf-alpha.ts";

/** @covers 5n874ubgai-a1 */
describe("Direwolf Alpha Pride", () => {
  provePrideAlly({ card: direwolfAlpha, power: 2, pride: 2 });
});

/** @covers 5n874ubgai-a2 */
describe("Direwolf Alpha — optional Fire banishment", () =>
  proveOptionalFireBanishEntry(direwolfAlpha, 3, false));

/** @covers 5n874ubgai-a3 */
for (const level of [1, 2, 3])
  for (const matching of [true, false])
    it(`gives power only to other friendly Wolves with both bonuses, class=${matching}, level=${level}`, () => {
      const { p, q, stat } = cardScenario(direwolfAlpha, {
        matching,
        level,
        zones: { field: [direwolfAlpha, grayWolf, overchargedDroid, giantTortoise] },
        opponent: { field: [grayWolf] },
      });
      const bonus = Number(matching && level >= 2);
      expect(
        [
          p.card(direwolfAlpha),
          p.card(grayWolf),
          p.card(overchargedDroid),
          p.card(giantTortoise),
          q.card(grayWolf),
        ].map((c) => stat(c, "power")),
      ).toEqual([2, 2 + bonus, 2 + bonus, 1, 2]);
    });

describe("Direwolf Alpha boosts other Wolves at level two", () =>
  proveOtherSubtypePower(direwolfAlpha, grayWolf, true));
