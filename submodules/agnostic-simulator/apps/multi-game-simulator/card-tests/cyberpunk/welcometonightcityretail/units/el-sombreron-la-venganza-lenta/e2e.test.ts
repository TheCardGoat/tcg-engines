import { test } from "@playwright/test";

import {
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailElSombreronLaVenganzaLenta,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "@cyberpunk/testing/cyberpunk-simulator-pom";
import {
  expectEqual,
  resolveAttackSteps,
} from "@cyberpunk/testing/fixture-behaviors/cyberpunk-fixture-behavior";

import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";
import { unitElSombreronLaVenganzaLentaRetail } from "@cyberpunk/testing/e2e-fixtures";

test("El Sombreron (Retail) - attack trigger doubles fight power", async ({ page }) => {
  const pom = await createPlaywrightCyberpunkSimulatorPom(
    page,
    unitElSombreronLaVenganzaLentaRetail,
  );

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

  const before = await pom.getFieldSize(CYBERPUNK_P1);
  await pom.attackUnit(elSombreron.instanceId, target.instanceId, CYBERPUNK_P1);
  await pom.resolveTriggerForCard(elSombreron.instanceId, CYBERPUNK_P1);
  const maximum = (await pom.getGigDice(CYBERPUNK_P1)).find(
    (gig) => gig.dieType === "d12" && gig.faceValue === 12,
  );
  if (!maximum) throw new Error("Expected a maximum-value d12.");
  await pom.resolveEffectTarget([maximum.id], CYBERPUNK_P1);
  await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, elSombreron.instanceId, 16);

  const attack = await pom.getAttackState();
  if (!attack) {
    throw new Error("Expected El Sombreron to start a fight.");
  }
  expectEqual("El Sombreron attack kind", attack.kind, "fight");
  expectEqual("El Sombreron attack defender", attack.defenderId, target.instanceId);

  await resolveAttackSteps(pom, CYBERPUNK_P2, CYBERPUNK_P1);

  expectEqual("El Sombreron resolved attack", await pom.getAttackState(), null);
  await pom.expectFieldSize(CYBERPUNK_P1, before);
  await pom.expectTrashSize(CYBERPUNK_P2, 1);
  await pom.getCardInZoneByDefinitionId(
    "trash",
    CYBERPUNK_P2,
    welcomeToNightCityRetailCorpoSecurity.id,
  );

  await pom.expectStructuralState();
});
