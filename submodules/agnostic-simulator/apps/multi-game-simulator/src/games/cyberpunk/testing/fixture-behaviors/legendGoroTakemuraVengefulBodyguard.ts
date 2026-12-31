import {
  embracingPowerRetailStarterDeckMinotaur,
  welcomeToNightCityRetailSwordwiseHuscle,
  welcomeToNightCityRetailGoroTakemuraVengefulBodyguard,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
  type CyberpunkFixtureBehavior,
} from "./cyberpunk-fixture-behavior";

export const legendGoroTakemuraVengefulBodyguardBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendGoroTakemuraVengefulBodyguard",
  label: "Goro Takemura - Vengeful Bodyguard grants BLOCKER",
  references: ["packages/engine/src/cards/legends/goro-takemura-vengeful-bodyguard.test.ts"],
  async run(pom) {
    const goro = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailGoroTakemuraVengefulBodyguard.id,
    );
    const huscle = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailSwordwiseHuscle.id,
    );
    const attacker = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      embracingPowerRetailStarterDeckMinotaur.id,
    );

    await pom.expectFieldCardGrantedRule(CYBERPUNK_P1, huscle.instanceId, "blocker", false);
    await pom.resolveAttack(CYBERPUNK_P2);
    await pom.activateAbility(goro.instanceId, 1, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    const targets = await pom.getEligibleTargetIds(CYBERPUNK_P1);
    if (!targets.includes(huscle.instanceId)) {
      throw new Error("Expected Goro to be able to grant BLOCKER to Corpo Security.");
    }

    await pom.resolveEffectTarget([huscle.instanceId], CYBERPUNK_P1);

    await pom.expectLegendCardSpent(CYBERPUNK_P1, goro.instanceId, true);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, huscle.instanceId, 4);
    await pom.expectFieldCardGrantedRule(CYBERPUNK_P1, huscle.instanceId, "blocker", true);

    const attackState = expectDefined("Goro React attack", await pom.getAttackState());
    expectEqual("Goro React attacker", attackState.attackerId, attacker.instanceId);

    await pom.useBlocker(huscle.instanceId, CYBERPUNK_P1);

    const redirected = expectDefined("Goro redirected attack", await pom.getAttackState());
    expectEqual("Goro redirected kind", redirected.kind, "fight");
    expectEqual("Goro redirected defender", redirected.defenderId, huscle.instanceId);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, huscle.instanceId, true);
  },
};
