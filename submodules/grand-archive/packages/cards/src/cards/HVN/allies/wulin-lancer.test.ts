import { advanceToMain as advanceCurrents } from "../../../testing/shifting-currents.ts";
import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { wulinLancer } from "./wulin-lancer.ts";
import { it, expect } from "vitest";

/** @covers 1i2luu7dft-a1 */
for (const fromNorth of [true, false])
  it(`gains power for North to West only and resets at cleanup, from North=${fromNorth}`, () => {
    const { p, q, game, stat } = currentsCardFixture("p1", { field: [wulinLancer] });
    const ally = p.card(wulinLancer);
    if (!fromNorth) {
      chooseCurrents(game, p.id, "south");
      passEffectsStack(game);
    }
    chooseCurrents(game, p.id, "west");
    passEffectsStack(game);
    expect(stat(ally, "power")).toBe(fromNorth ? 4 : 2);
    expect(stat(q.card(wulinLancer), "power")).toBe(2);
    advanceCurrents(game, q.id);
    expect(stat(ally, "power")).toBe(2);
  });
