import {
  welcomeToNightCityRetailSwordwiseHuscle,
  welcomeToNightCityRetailZetatechFaceplate,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1 } from "../cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
  type CyberpunkFixtureBehavior,
} from "./cyberpunk-fixture-behavior";

export const gearZetatechFaceplateBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "gearZetatechFaceplate",
  label: "Zetatech Faceplate - spend trigger adjusts a gig and draws",
  references: ["packages/engine/src/cards/gear/zetatech-faceplate.test.ts"],
  async run(pom) {
    const host = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailSwordwiseHuscle.id,
    );
    const d8 = expectDefined(
      "Zetatech friendly d8",
      (await pom.getGigDice(CYBERPUNK_P1)).find((die) => die.dieType === "d8"),
    );

    await pom.expectHandSize(CYBERPUNK_P1, 1);
    await pom.expectGigValue(d8.id, 3);
    await pom.expectFieldCardAttachedGearCount(CYBERPUNK_P1, host.instanceId, 1);

    const faceplate = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailZetatechFaceplate.id,
    );
    await pom.attackRival(host.instanceId, CYBERPUNK_P1);
    await pom.resolveTriggerForCard(faceplate.instanceId, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");

    const eligible = await pom.getEligibleTargetIds(CYBERPUNK_P1);
    expectEqual("Zetatech eligible gig target count", eligible.length, 4);
    if (!eligible.includes(d8.id)) {
      throw new Error("Expected friendly d8 to be an eligible Zetatech Faceplate target.");
    }

    await pom.resolveAdjustGig(d8.id, 4, CYBERPUNK_P1);

    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectGigValue(d8.id, 4);
    await pom.expectHandSize(CYBERPUNK_P1, 3);
  },
};
