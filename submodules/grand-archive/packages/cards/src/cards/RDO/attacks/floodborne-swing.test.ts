import { describe, expect, it } from "vitest";
import { floodborneSwing } from "./floodborne-swing.ts";
import { spiritBladeRetribution } from "./spirit-blade-retribution.ts";
import { ardusFloodborneDeacon } from "../allies/ardus-floodborne-deacon.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { proveWaterGraveyardPower } from "../../../testing/water-graveyard-power.ts";
/** @covers 5wLtoxd4Wc-a1 */
describe("Floodborne Swing — Deluge power", () =>
  proveWaterGraveyardPower(floodborneSwing, 3, 4, false));

for (const ardus of [false, true]) {
  it(`ignores the banished opponent's power expression while counting Deluge instances, Ardus=${ardus}`, () => {
    const { game, attack, foe, stat, source } = attackScenario(floodborneSwing, 2, {
      zones: {
        field: ardus ? [ardusFloodborneDeacon] : [],
        graveyard: copies(3, waterBarrier),
      },
      opponent: { banishment: copies(2, spiritBladeRetribution) },
    });
    attack();
    const power = ardus ? 9 : 5;
    expect(stat(source, "power")).toBe(power);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(foe.objectId)).toBe(power);
  });
}
