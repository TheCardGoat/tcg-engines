import { test } from "@playwright/test";
import {
  embracingPowerRetailStarterDeckMinotaur,
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailPlacideVoodooSentinel,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "@cyberpunk/testing/cyberpunk-simulator-pom";
import { expectEqual } from "@cyberpunk/testing/fixture-behaviors/cyberpunk-fixture-behavior";
import {
  expectIncludes,
  getChoiceDefinitionIds,
  getZoneDefinitionIds,
} from "@cyberpunk/testing/fixture-behaviors/cyberpunk-unit-fixture-helpers";
import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";
import { unitPlacideVoodooSentinelRetail } from "@cyberpunk/testing/e2e-fixtures";

test("Placide - Voodoo Sentinel (Retail) - discards program to bottom-deck a rival unit", async ({
  page,
}) => {
  const pom = await createPlaywrightCyberpunkSimulatorPom(page, unitPlacideVoodooSentinelRetail);

  const placide = await pom.getCardInZoneByDefinitionId(
    "hand",
    CYBERPUNK_P1,
    welcomeToNightCityRetailPlacideVoodooSentinel.id,
  );
  const target = await pom.getCardInZoneByDefinitionId(
    "field",
    CYBERPUNK_P2,
    welcomeToNightCityRetailCorpoSecurity.id,
  );

  const deckBefore = await pom.getDeckSize(CYBERPUNK_P2);
  await pom.playCardFromHand(placide.instanceId, CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
  const cardChoices = await pom.getEligibleTargetIds(CYBERPUNK_P1);
  const choiceDefinitions = await getChoiceDefinitionIds(pom, cardChoices);
  expectEqual("Placide program choice count", cardChoices.length, 1);
  expectIncludes(
    "Placide program choices",
    choiceDefinitions,
    welcomeToNightCityRetailCorporateSurveillance.id,
  );

  await pom.resolveDiscardFromHand([cardChoices[0]!], CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
  const targetChoices = await pom.getEligibleTargetIds(CYBERPUNK_P1);
  const targetDefinitions = await getChoiceDefinitionIds(pom, targetChoices);
  expectEqual("Placide target count", targetChoices.length, 2);
  expectIncludes(
    "Placide target choices",
    targetDefinitions,
    embracingPowerRetailStarterDeckMinotaur.id,
  );
  expectIncludes(
    "Placide target choices",
    targetDefinitions,
    welcomeToNightCityRetailCorpoSecurity.id,
  );

  await pom.resolveEffectTarget([target.instanceId], CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
  await pom.expectTrashSize(CYBERPUNK_P1, 1);
  await pom.expectFieldSize(CYBERPUNK_P2, 1);
  expectEqual("Placide rival deck size", await pom.getDeckSize(CYBERPUNK_P2), deckBefore + 1);

  const remaining = await getZoneDefinitionIds(pom, "field", CYBERPUNK_P2);
  expectEqual(
    "Target left the rival field",
    remaining.includes(welcomeToNightCityRetailCorpoSecurity.id),
    false,
  );
  await pom.expectTrashSize(CYBERPUNK_P2, 0);
  await pom.expectStructuralState();
});
