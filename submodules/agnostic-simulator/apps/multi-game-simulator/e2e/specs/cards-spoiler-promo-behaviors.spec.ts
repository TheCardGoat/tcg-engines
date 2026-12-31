import { test, expect, type Page } from "@playwright/test";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "@cyberpunk/testing/cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
} from "@cyberpunk/testing/fixture-behaviors/cyberpunk-fixture-behavior";
import { progAfterpartyAtLizziesBehavior } from "@cyberpunk/testing/fixture-behaviors/progAfterpartyAtLizzies";
import { progCarnageAtTheColosseumBehavior } from "@cyberpunk/testing/fixture-behaviors/progCarnageAtTheColosseum";
import { progChromeReverieBehavior } from "@cyberpunk/testing/fixture-behaviors/progChromeReverie";
import { progCyberpsychosisBehavior } from "@cyberpunk/testing/fixture-behaviors/progCyberpsychosis";
import { gearGorillaArmsBehavior } from "@cyberpunk/testing/fixture-behaviors/gearGorillaArms";
import { gearZetatechFaceplateBehavior } from "@cyberpunk/testing/fixture-behaviors/gearZetatechFaceplate";
import { unitAdamSmasherMetalOverMeatBehavior } from "@cyberpunk/testing/fixture-behaviors/unitAdamSmasherMetalOverMeat";
import { unitCaliberTotentanzSTopDogBehavior } from "@cyberpunk/testing/fixture-behaviors/unitCaliberTotentanzSTopDog";
import { unitElSombreronLaVenganzaLentaBehavior } from "@cyberpunk/testing/fixture-behaviors/unitElSombreronLaVenganzaLenta";
import { unitGildedMatonBehavior } from "@cyberpunk/testing/fixture-behaviors/unitGildedMaton";
import { unitHanakoArasakaInAGildedCageBehavior } from "@cyberpunk/testing/fixture-behaviors/unitHanakoArasakaInAGildedCage";
import { unitKerryEurodyneTheLastRockerboyBehavior } from "@cyberpunk/testing/fixture-behaviors/unitKerryEurodyneTheLastRockerboy";
import { unitMamanBrigitteBehavior } from "@cyberpunk/testing/fixture-behaviors/unitMamanBrigitte";
import { unitMeredithStoutStoneColdCorpoBehavior } from "@cyberpunk/testing/fixture-behaviors/unitMeredithStoutStoneColdCorpo";
import { unitPlacideVoodooSentinelBehavior } from "@cyberpunk/testing/fixture-behaviors/unitPlacideVoodooSentinel";
import { unitRidingNomadBehavior } from "@cyberpunk/testing/fixture-behaviors/unitRidingNomad";
import { unitRoyceDonTCallMeSimonHighCredBehavior } from "@cyberpunk/testing/fixture-behaviors/unitRoyceDonTCallMeSimonHighCred";
import { unitRoyceDonTCallMeSimonLowCredBehavior } from "@cyberpunk/testing/fixture-behaviors/unitRoyceDonTCallMeSimonLowCred";
import { unitSandayuOdaHanakoSGuardianBehavior } from "@cyberpunk/testing/fixture-behaviors/unitSandayuOdaHanakoSGuardian";
import { legendAltCunninghamSoulkillerArchitectBehavior } from "@cyberpunk/testing/fixture-behaviors/legendAltCunninghamSoulkillerArchitect";
import { legendDumDumMaelstromTriggermanBehavior } from "@cyberpunk/testing/fixture-behaviors/legendDumDumMaelstromTriggerman";
import { legendEvelynParkerBeautifulEnigmaBehavior } from "@cyberpunk/testing/fixture-behaviors/legendEvelynParkerBeautifulEnigma";
import { legendGoroTakemuraVengefulBodyguardBehavior } from "@cyberpunk/testing/fixture-behaviors/legendGoroTakemuraVengefulBodyguard";
import { legendPanamPalmerNomadCavalryBehavior } from "@cyberpunk/testing/fixture-behaviors/legendPanamPalmerNomadCavalry";
import { legendRiverWardDetectiveOnTheHuntBehavior } from "@cyberpunk/testing/fixture-behaviors/legendRiverWardDetectiveOnTheHunt";
import { legendRoycePsychoOnTheEdgeBehavior } from "@cyberpunk/testing/fixture-behaviors/legendRoycePsychoOnTheEdge";
import { legendVStreetkidBehavior } from "@cyberpunk/testing/fixture-behaviors/legendVStreetkid";
import {
  welcomeToNightCityRetailMoxInciters,
  promoLucynaKushinada,
  welcomeToNightCityRetailPeaceOffering,
} from "@tcg/cyberpunk-cards";
import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";

async function cssVisibility(page: Page, selector: string): Promise<string> {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).visibility);
}

test.describe("Spoiler and promo card Playwright happy paths", () => {
  // Run the same player actions and outcome checks through the browser driver.
  for (const behavior of [
    progAfterpartyAtLizziesBehavior,
    progCarnageAtTheColosseumBehavior,
    progChromeReverieBehavior,
    progCyberpsychosisBehavior,
    gearGorillaArmsBehavior,
    gearZetatechFaceplateBehavior,
    unitAdamSmasherMetalOverMeatBehavior,
    unitCaliberTotentanzSTopDogBehavior,
    unitElSombreronLaVenganzaLentaBehavior,
    unitGildedMatonBehavior,
    unitHanakoArasakaInAGildedCageBehavior,
    unitKerryEurodyneTheLastRockerboyBehavior,
    unitMamanBrigitteBehavior,
    unitMeredithStoutStoneColdCorpoBehavior,
    unitPlacideVoodooSentinelBehavior,
    unitRidingNomadBehavior,
    unitRoyceDonTCallMeSimonHighCredBehavior,
    unitRoyceDonTCallMeSimonLowCredBehavior,
    unitSandayuOdaHanakoSGuardianBehavior,
    legendAltCunninghamSoulkillerArchitectBehavior,
    legendDumDumMaelstromTriggermanBehavior,
    legendEvelynParkerBeautifulEnigmaBehavior,
    legendGoroTakemuraVengefulBodyguardBehavior,
    legendPanamPalmerNomadCavalryBehavior,
    legendRiverWardDetectiveOnTheHuntBehavior,
    legendRoycePsychoOnTheEdgeBehavior,
    legendVStreetkidBehavior,
  ]) {
    test(behavior.label, async ({ page }) => {
      const pom = await createPlaywrightCyberpunkSimulatorPom(page, behavior);
      await behavior.run(pom);
      await pom.expectStructuralState();
    });
  }

  test("Carnage At The Colosseum - program removal animation sequence", async ({ page }) => {
    const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
      fixture: { scenarioId: "progCarnageAtTheColosseum" },
      animationDebug: true,
    });

    const program = expectDefined(
      "Carnage At The Colosseum in hand",
      (await pom.getCardsInZone("hand", CYBERPUNK_P1))[0],
    );
    const lowlife = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailMoxInciters.id,
    );

    await pom.playCardFromHand(program.instanceId, CYBERPUNK_P1);
    await pom.expectLastDispatch({ type: "playCard", as: CYBERPUNK_P1 });

    await expect(
      page.locator(
        `[data-testid="motion-card-overlay"][data-sim-entity-id="${program.instanceId}"][data-to-ref="anchor:resolving-program:${program.instanceId}"]`,
      ),
    ).toHaveCount(0);

    await pom.resolveEffectTarget([lowlife.instanceId], CYBERPUNK_P1);
    await pom.expectLastDispatch({ type: "resolveEffectTarget", as: CYBERPUNK_P1 });

    await expect(
      page.locator(
        `[data-testid="motion-beam-overlay"][data-source-ref="anchor:resolving-program:${program.instanceId}"]`,
      ),
    ).toHaveCount(0);
    await expect(
      page.locator(
        `[data-testid="motion-card-overlay"][data-sim-entity-id="${program.instanceId}"][data-from-ref="anchor:resolving-program:${program.instanceId}"]`,
      ),
    ).toHaveCount(0);

    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 6_000 });
    expect(
      await cssVisibility(page, `[data-testid="trash-card"][data-card-id="${lowlife.instanceId}"]`),
    ).toBe("visible");
    expect(
      await cssVisibility(page, `[data-testid="trash-card"][data-card-id="${program.instanceId}"]`),
    ).toBe("visible");
  });

  test("Call Legend - reveal flips in place on the legend slot", async ({ page }) => {
    const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
      fixture: { scenarioId: "legendVStreetkidRetail" },
      animationDebug: true,
    });

    const legend = await pom.getCardInZoneByIndex("legendArea", CYBERPUNK_P1, 0);
    expectEqual("V Streetkid retail starts face-down", legend.faceDown, true);

    await pom.callLegend(legend.instanceId, CYBERPUNK_P1);
    await pom.expectLastDispatch({ type: "callLegend", as: CYBERPUNK_P1 });

    await expect(
      page.locator(
        `[data-testid="legend-slot"][data-instance-id="${legend.instanceId}"] [data-testid="card"][data-sim-entity-id="${legend.instanceId}"]`,
      ),
    ).toHaveCount(1);
    await expect(
      page.locator(
        `[data-testid="motion-card-overlay"][data-to-ref="anchor:resolving-program:${legend.instanceId}"]`,
      ),
    ).toHaveCount(0);
    await expect(
      page.locator(`[data-testid="resolving-program"][data-card-id="${legend.instanceId}"]`),
    ).toHaveCount(0);

    const calledLegend = await pom.getCardInZoneByInstanceId(
      "legendArea",
      CYBERPUNK_P1,
      legend.instanceId,
    );
    expectEqual("V Streetkid retail ends face-up", calledLegend.faceDown, false);
  });

  test("Peace Offering renders and opens the two-Gig choice", async ({ page }) => {
    const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
      fixture: { scenarioId: "progPeaceOffering" },
      skipStructuralState: true,
    });

    const program = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailPeaceOffering.id,
    );
    await pom.playCardFromHand(program.instanceId, CYBERPUNK_P1);

    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
  });

  test("Lucyna Kushinada renders as a promo legend", async ({ page }) => {
    const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
      fixture: { scenarioId: "legendLucynaKushinada" },
      skipStructuralState: true,
    });

    const hidden = await pom.getCardInZoneByIndex("legendArea", CYBERPUNK_P1, 0);
    expect(hidden.faceDown).toBe(true);
    await pom.callLegend(hidden.instanceId, CYBERPUNK_P1);
    await pom.expectLastDispatch({
      type: "callLegend",
      cardId: hidden.instanceId,
      as: CYBERPUNK_P1,
    });
    const lucyna = await pom.getCardInZoneByInstanceId(
      "legendArea",
      CYBERPUNK_P1,
      hidden.instanceId,
    );
    expect(lucyna.faceDown).toBe(false);
    expect(lucyna.definitionId).toBe(promoLucynaKushinada.id);
  });
});
