import { test } from "@playwright/test";

import {
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailAltCunninghamSoulkillerArchitect,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1 } from "@cyberpunk/testing/cyberpunk-simulator-pom";
import { expectEqual } from "@cyberpunk/testing/fixture-behaviors/cyberpunk-fixture-behavior";

import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";
import { legendAltCunninghamSoulkillerArchitectRetail } from "@cyberpunk/testing/e2e-fixtures";

test("Alt Cunningham (Retail) - spends to play a Program from trash", async ({ page }) => {
  const pom = await createPlaywrightCyberpunkSimulatorPom(
    page,
    legendAltCunninghamSoulkillerArchitectRetail,
  );

  const alt = await pom.getCardInZoneByDefinitionId(
    "legendArea",
    CYBERPUNK_P1,
    welcomeToNightCityRetailAltCunninghamSoulkillerArchitect.id,
  );

  await pom.activateAbility(alt.instanceId, 1, CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
  const program = await pom.getCardInZoneByDefinitionId(
    "trash",
    CYBERPUNK_P1,
    welcomeToNightCityRetailCorporateSurveillance.id,
  );
  const playChoices = await pom.getEligibleTargetIds(CYBERPUNK_P1);
  expectEqual("Alt has two Programs to choose from", playChoices.length, 2);
  expectEqual(
    "Corporate Surveillance is affordable",
    playChoices.includes(program.instanceId),
    true,
  );
  const deckBefore = await pom.getDeckSize(CYBERPUNK_P1);
  await pom.resolveEffectTarget([program.instanceId], CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
  const spendEligible = await pom.getEligibleTargetIds(CYBERPUNK_P1);
  expectEqual("Corporate Surveillance eligible spend targets", spendEligible.length, 1);
  await pom.resolveEffectTarget([spendEligible[0]!], CYBERPUNK_P1);

  await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
  await pom.expectEddies(CYBERPUNK_P1, 5); // 8 - 1 (Alt) - 2 (Corporate Surveillance)
  expectEqual(
    "Alt bottom-decks the Program after play",
    await pom.getDeckSize(CYBERPUNK_P1),
    deckBefore + 1,
  );
  await pom.expectTrashSize(CYBERPUNK_P1, 1);
  await pom.expectStructuralState();
});
