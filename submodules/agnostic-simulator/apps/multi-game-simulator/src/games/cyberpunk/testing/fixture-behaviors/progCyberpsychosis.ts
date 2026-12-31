import {
  welcomeToNightCityRetailTBugAmateurPhilosopher,
  welcomeToNightCityRetailCyberpsychosis,
  welcomeToNightCityRetailSecondhandBombus,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const progCyberpsychosisBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "progCyberpsychosis",
  label: "Cyberpsychosis - power scales with equipped gear before combat",
  references: ["packages/engine/src/cards/programs/cyberpsychosis.test.ts"],
  async run(pom) {
    const attacker = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailTBugAmateurPhilosopher.id,
    );
    const program = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailCyberpsychosis.id,
    );
    const bombus = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailSecondhandBombus.id,
    );

    await pom.expectFieldCardAttachedGearCount(CYBERPUNK_P1, attacker.instanceId, 2);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, attacker.instanceId, 7);
    await pom.playCardFromHand(program.instanceId, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    const targets = await pom.getEligibleTargetIds(CYBERPUNK_P1);
    expectEqual("Only the equipped unit can be targeted", targets.length, 1);
    expectEqual("Equipped target", targets[0], attacker.instanceId);
    await pom.resolveEffectTarget([attacker.instanceId], CYBERPUNK_P1);
    await pom.expectEddies(CYBERPUNK_P1, 0);
    await pom.expectHandSize(CYBERPUNK_P1, 0);
    await pom.expectTrashSize(CYBERPUNK_P1, 1);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, attacker.instanceId, 13);
    await pom.attackRival(attacker.instanceId, CYBERPUNK_P1);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, attacker.instanceId, true);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, bombus.instanceId, false);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, attacker.instanceId, 13);
    expectEqual("Attacking unit", (await pom.getAttackState())?.attackerId, attacker.instanceId);
  },
};
