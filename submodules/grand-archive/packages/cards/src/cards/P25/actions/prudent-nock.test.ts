import { finishOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { prudentNock } from "./prudent-nock.ts";
import { it, expect } from "vitest";

/** @covers 0w5bp5nuae-a1 */
for (const load of [true, false])
  it(`draws to memory before the optional load, load=${load}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(prudentNock, {
      reserve: 4,
      zones: {
        hand: [prudentNock],
        field: [trainingSword, trivariateDream],
        "main-deck": copies(3),
      },
      opponent: { field: [trivariateDream] },
    });
    const source = p.card(prudentNock),
      host = p.card(trivariateDream),
      top = p.zone("main-deck")[0]!;
    activateFor(prudentNock, 2);
    passEffectsStack(game);
    expect(object(top).zone).toBe("memory");
    finishOptionalAetherwingLoad(game, source.objectId, host.objectId, load, [
      p.card(trainingSword).objectId,
      q.card(trivariateDream).objectId,
    ]);

    expect(game.state.decision).toBeNull();
    if (load) {
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      p.declareAttack(hero, foe, { weaponIds: [host.objectId] });
      expect(object(source).zone).toBe("intent");
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(2);
      expect(object(source).zone).toBe("graveyard");
    }
  });
