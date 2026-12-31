import {
  welcomeToNightCityRetailAltCunninghamSoulkillerArchitect,
  welcomeToNightCityRetailCorporateSurveillance,
  welcomeToNightCityRetailCorpoSecurity,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const legendAltCunninghamSoulkillerArchitectBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendAltCunninghamSoulkillerArchitectRetail",
  label: "Alt Cunningham - pays to replay a program from trash",
  references: ["packages/engine/src/cards/legends/alt-cunningham-soulkiller-architect.test.ts"],
  async run(pom) {
    const alt = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailAltCunninghamSoulkillerArchitect.id,
    );
    const program = await pom.getCardInZoneByDefinitionId(
      "trash",
      CYBERPUNK_P1,
      welcomeToNightCityRetailCorporateSurveillance.id,
    );
    const target = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailCorpoSecurity.id,
    );
    const deckBefore = await pom.getDeckSize(CYBERPUNK_P1);
    await pom.expectFieldCardSpent(CYBERPUNK_P2, target.instanceId, false);
    await pom.activateAbility(alt.instanceId, 1, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([program.instanceId], CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([target.instanceId], CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectLegendCardSpent(CYBERPUNK_P1, alt.instanceId, true);
    await pom.expectFieldCardSpent(CYBERPUNK_P2, target.instanceId, true);
    await pom.expectEddies(CYBERPUNK_P1, 5);
    await pom.expectTrashSize(CYBERPUNK_P1, 1);
    expectEqual(
      "Replayed Program goes to the deck",
      await pom.getDeckSize(CYBERPUNK_P1),
      deckBefore + 1,
    );
  },
};
