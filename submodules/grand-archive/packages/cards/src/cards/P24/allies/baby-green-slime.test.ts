import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { babyGreenSlime } from "./baby-green-slime.ts";

/** @covers cqadnk9iz0-a1 */
describe("Baby Green Slime Fast Activation", () => {
  proveClassBonusFastActivation(babyGreenSlime, "none");
});

/** @covers cqadnk9iz0-a2 */
for (const weapon of [true, false])
  it(`suppresses only the chosen item or weapon until end phase, weapon=${weapon}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(babyGreenSlime, {
      reserve: 3,
      zones: { hand: [babyGreenSlime], field: [revokerBell] },
      opponent: { field: [trainingSword, giantTortoise] },
    });
    const item = p.card(revokerBell),
      sword = q.card(trainingSword),
      target = weapon ? sword : item,
      other = weapon ? item : sword;
    activateFor(babyGreenSlime, 2);
    passEffectsStack(game);
    announceTrigger(
      game,
      [target],
      [[q.card(giantTortoise)], [p.card(babyGreenSlime)], [item, sword]],
    );
    expect(object(target).zone).toBe("field");
    passEffectsStack(game);
    expect(object(target).zone).toBe("banishment");
    expect(object(other).zone).toBe("field");
    advanceToPhase(game, p.id, "end");
    expect(object(target).zone).toBe("banishment");
    passEffectsStack(game);
    expect(object(target).zone).toBe("field");
    expect(object(target).controllerId).toBe(weapon ? q.id : p.id);
  });
