import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { hydrocaskDroid } from "./hydrocask-droid.ts";
import { it, expect } from "vitest";

/** @covers GdCFiPyKyM-a1 */
for (const count of [0, 1, 2])
  it(`gets exactly +2 power while attacking on entry with ${count} floating memory cards in our graveyard`, () => {
    const { p, q, game, activateFor, stat, object } = cardScenario(hydrocaskDroid, {
      reserve: 3,
      zones: {
        hand: [hydrocaskDroid, veteranSoldier],
        graveyard: [giantTortoise, ...copies(count, veteranSoldier)],
        "main-deck": copies(4),
      },
      opponent: { graveyard: [veteranSoldier], "main-deck": copies(4) },
    });
    const ally = p.card(hydrocaskDroid),
      foe = q.zone("field")[0]!;
    activateFor(hydrocaskDroid, 2);
    passEffectsStack(game);
    expect(stat(ally, "power")).toBe(count ? 3 : 1);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(count ? 3 : 1);
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(1);
  });
