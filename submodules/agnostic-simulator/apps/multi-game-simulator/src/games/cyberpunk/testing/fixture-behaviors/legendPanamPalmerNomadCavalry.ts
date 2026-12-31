import {
  welcomeToNightCityRetailMantisBlades,
  welcomeToNightCityRetailSwordwiseHuscle,
  welcomeToNightCityRetailPanamPalmerNomadCavalry,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const legendPanamPalmerNomadCavalryBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendPanamPalmerNomadCavalry",
  label: "Panam Palmer - moves legend gear to a friendly unit",
  references: ["packages/engine/src/cards/legends/panam-palmer-nomad-cavalry.test.ts"],
  async run(pom) {
    const panam = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailPanamPalmerNomadCavalry.id,
    );
    const host = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailSwordwiseHuscle.id,
    );
    const mantis = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailMantisBlades.id,
    );

    await pom.expectLegendCardAttachedGearCount(CYBERPUNK_P1, panam.instanceId, 1);
    await pom.activateAbility(panam.instanceId, 0, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([host.instanceId], CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([mantis.instanceId], CYBERPUNK_P1);

    await pom.expectLegendCardSpent(CYBERPUNK_P1, panam.instanceId, true);
    await pom.expectEddies(CYBERPUNK_P1, 1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectLegendCardAttachedGearCount(CYBERPUNK_P1, panam.instanceId, 0);
    await pom.expectFieldCardAttachedGearCount(CYBERPUNK_P1, host.instanceId, 1);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, host.instanceId, false);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, host.instanceId, 5);
    const moved = await pom.getCardInZoneByInstanceId("field", CYBERPUNK_P1, mantis.instanceId);
    expectEqual("Mantis moved to host", moved.attachedToId, host.instanceId);
  },
};
