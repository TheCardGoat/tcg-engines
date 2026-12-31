import {
  embracingPowerRetailStarterDeckMinotaur,
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailPlacideVoodooSentinel,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";
import {
  expectExcludes,
  expectIncludes,
  getChoiceDefinitionIds,
  getZoneDefinitionIds,
} from "./cyberpunk-unit-fixture-helpers";

export const unitPlacideVoodooSentinelBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "unitPlacideVoodooSentinel",
  label: "Placide - discards program to bottom-deck a rival unit",
  references: [
    "packages/engine/src/cards/units/placide-voodoo-sentinel.test.ts",
    "apps/multi-game-simulator/src/games/cyberpunk/engine/fixtures/scenarios/units.ts",
  ],
  async run(pom) {
    const placide = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailPlacideVoodooSentinel.id,
    );
    const program = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailCorporateSurveillance.id,
    );
    const target = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      embracingPowerRetailStarterDeckMinotaur.id,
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

    await pom.resolveDiscardFromHand([program.instanceId], CYBERPUNK_P1);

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

    // The browser exposes the deck count only. The companion jsdom case
    // verifies the exact bottom card through the engine.
    const survivors = await getZoneDefinitionIds(pom, "field", CYBERPUNK_P2);
    expectExcludes(
      "Rival field after bottom-deck",
      survivors,
      embracingPowerRetailStarterDeckMinotaur.id,
    );
    await pom.expectTrashSize(CYBERPUNK_P2, 0);
  },
};
