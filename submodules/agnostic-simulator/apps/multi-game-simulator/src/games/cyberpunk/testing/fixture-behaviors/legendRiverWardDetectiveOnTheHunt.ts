import {
  welcomeToNightCityRetailKiroshiOptics,
  welcomeToNightCityRetailSecondhandBombus,
  welcomeToNightCityRetailRiverWardDetectiveOnTheHunt,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const legendRiverWardDetectiveOnTheHuntBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendRiverWardDetectiveOnTheHunt",
  label: "River Ward - spend equips free gear",
  references: ["packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts"],
  async run(pom) {
    const river = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailRiverWardDetectiveOnTheHunt.id,
    );
    const host = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailSecondhandBombus.id,
    );
    const kiroshi = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailKiroshiOptics.id,
    );

    await pom.activateAbility(river.instanceId, 1, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([kiroshi.instanceId], CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([host.instanceId], CYBERPUNK_P1);

    await pom.expectLegendCardSpent(CYBERPUNK_P1, river.instanceId, true);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectEddies(CYBERPUNK_P1, 4);
    await pom.expectHandSize(CYBERPUNK_P1, 1);
    await pom.expectFieldCardAttachedGearCount(CYBERPUNK_P1, host.instanceId, 1);
    const attached = await pom.getCardInZoneByInstanceId("field", CYBERPUNK_P1, kiroshi.instanceId);
    expectEqual("Kiroshi attached to River target", attached.attachedToId, host.instanceId);
  },
};
