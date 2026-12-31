import { resolveAttackSteps } from "./cyberpunk-fixture-behavior";
import {
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailElSombreronLaVenganzaLenta,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const unitElSombreronLaVenganzaLentaBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "unitElSombreronLaVenganzaLentaRetail",
  label: "El Sombreron - attack trigger doubles fight power",
  references: [
    "packages/engine/src/cards/units/el-sombreron-la-venganza-lenta.test.ts",
    "apps/multi-game-simulator/src/games/cyberpunk/engine/fixtures/scenarios/units.ts",
  ],
  async run(pom) {
    const elSombreron = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailElSombreronLaVenganzaLenta.id,
    );
    const target = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailCorpoSecurity.id,
    );

    const fieldSize = await pom.getFieldSize(CYBERPUNK_P1);
    await pom.attackUnit(elSombreron.instanceId, target.instanceId, CYBERPUNK_P1);
    const d4 = (await pom.getGigDice(CYBERPUNK_P1)).find(
      (die) => die.dieType === "d4" && die.faceValue === 4,
    );
    if (!d4) throw new Error("Expected a maximum-value d4.");
    const before = await pom.getEddies(CYBERPUNK_P1);
    await pom.resolveTriggerForCard(elSombreron.instanceId, CYBERPUNK_P1);
    await pom.resolveEffectTarget([d4.id], CYBERPUNK_P1);
    await pom.expectEddies(CYBERPUNK_P1, before - 2);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, elSombreron.instanceId, 8);

    const attack = await pom.getAttackState();
    if (!attack) {
      throw new Error("Expected El Sombreron to start a fight.");
    }
    expectEqual("El Sombreron attack kind", attack.kind, "fight");
    expectEqual("El Sombreron attack defender", attack.defenderId, target.instanceId);

    await resolveAttackSteps(pom, CYBERPUNK_P2, CYBERPUNK_P1);

    expectEqual("El Sombreron resolved attack", await pom.getAttackState(), null);
    await pom.expectFieldSize(CYBERPUNK_P1, fieldSize);
    await pom.expectTrashSize(CYBERPUNK_P2, 1);
    await pom.getCardInZoneByDefinitionId(
      "trash",
      CYBERPUNK_P2,
      welcomeToNightCityRetailCorpoSecurity.id,
    );
  },
};
