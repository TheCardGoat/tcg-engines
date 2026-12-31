import {
  welcomeToNightCityRetailEvelynParkerBeautifulEnigma,
  welcomeToNightCityRetailCorpoSecurity,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const legendEvelynParkerBeautifulEnigmaBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendEvelynParkerBeautifulEnigma",
  label: "Evelyn Parker - spend forces a rival unit to attack next turn",
  references: ["packages/engine/src/cards/legends/evelyn-parker-beautiful-enigma.test.ts"],
  async run(pom) {
    const evelyn = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailEvelynParkerBeautifulEnigma.id,
    );
    const rival = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailCorpoSecurity.id,
    );
    await pom.expectFieldCardGrantedRule(CYBERPUNK_P2, rival.instanceId, "mustAttack", false);
    await pom.activateAbility(evelyn.instanceId, 1, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectLegendCardSpent(CYBERPUNK_P1, evelyn.instanceId, true);
    await pom.expectEddies(CYBERPUNK_P1, 2);
    await pom.expectFieldCardGrantedRule(CYBERPUNK_P2, rival.instanceId, "mustAttack", true);
  },
};
