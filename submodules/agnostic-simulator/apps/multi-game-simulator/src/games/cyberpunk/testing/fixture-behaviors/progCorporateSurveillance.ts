import { welcomeToNightCityRetailCorporateSurveillance } from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
  type CyberpunkFixtureBehavior,
} from "./cyberpunk-fixture-behavior";

export const progCorporateSurveillanceBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "progCorporateSurveillance",
  label: "Corporate Surveillance - rival field has targets",
  references: ["packages/engine/src/cards/programs/corporate-surveillance.test.ts"],
  async run(pom) {
    await pom.expectHandSize(CYBERPUNK_P1, 5);
    await pom.expectEddies(CYBERPUNK_P1, 3);

    const program = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailCorporateSurveillance.id,
    );
    await pom.playCardFromHand(program.instanceId, CYBERPUNK_P1);

    await pom.expectHandSize(CYBERPUNK_P1, 4);
    await pom.expectEddies(CYBERPUNK_P1, 1);
    await pom.expectTrashSize(CYBERPUNK_P1, 0);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");

    const eligible = await pom.getEligibleTargetIds(CYBERPUNK_P1);
    expectEqual("Corporate Surveillance eligible target count", eligible.length, 2);
    const targetId = expectDefined("Corporate Surveillance target", eligible[0]);

    await pom.resolveEffectTarget([targetId], CYBERPUNK_P1);

    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectTrashSize(CYBERPUNK_P1, 1);
    await pom.getCardInZoneByInstanceId("trash", CYBERPUNK_P1, program.instanceId);
    await pom.expectFieldCardSpent(CYBERPUNK_P2, targetId, true);
    await pom.expectFieldSize(CYBERPUNK_P2, 3);
  },
};
