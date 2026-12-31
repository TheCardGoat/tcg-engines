import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { imperialRecruit } from "../../P24/allies/imperial-recruit.ts";
import { seasonedShieldmaster } from "./seasoned-shieldmaster.ts";
import { it, expect } from "vitest";

/** @covers qsm4o98vn1-a1 */
/** @covers qsm4o98vn1-a2 */
for (const matching of [true, false])
  it(`draws for a friendly Foster and applies both bonuses with class, matching=${matching}`, () => {
    const { p, q, game, stat } = cardScenario(seasonedShieldmaster, {
      matching,
      zones: { field: [seasonedShieldmaster, imperialRecruit], "main-deck": copies(6) },
      opponent: { field: [imperialRecruit], "main-deck": copies(6) },
    });
    const ally = p.card(imperialRecruit),
      foe = q.card(imperialRecruit),
      self = p.card(seasonedShieldmaster);
    advanceToPhase(game, q.id, "recollection");
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(0);
    expect([stat(foe, "power"), stat(foe, "life")]).toEqual([2, 3]);
    expect([stat(ally, "power"), stat(ally, "life")]).toEqual([1, 3]);
    advanceToPhase(game, p.id, "recollection");
    const top = p.zone("main-deck")[0]!;
    passEffectsStack(game);
    expect(p.zone("memory")).toEqual([top]);
    expect([stat(self, "power"), stat(self, "life")]).toEqual([1, 3]);
    expect([stat(ally, "power"), stat(ally, "life")]).toEqual(matching ? [3, 4] : [2, 3]);
  });
