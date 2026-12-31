import {
  embracingPowerRetailStarterDeckMinotaur,
  welcomeToNightCityRetailRidingNomad,
  welcomeToNightCityRetailCorpoSecurity,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const unitRidingNomadBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "unitRidingNomad",
  label: "Riding Nomad - can attack spent units on played turn",
  references: [
    "packages/engine/src/cards/units/riding-nomad.test.ts",
    "apps/multi-game-simulator/src/games/cyberpunk/engine/fixtures/scenarios/units.ts",
  ],
  async run(pom) {
    const nomadInHand = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailRidingNomad.id,
    );
    const spentTarget = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailCorpoSecurity.id,
    );
    const readyRival = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      embracingPowerRetailStarterDeckMinotaur.id,
    );

    await pom.playCardFromHand(nomadInHand.instanceId, CYBERPUNK_P1);
    const nomad = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailRidingNomad.id,
    );
    expectEqual("Riding Nomad has Lag", nomad.hasLag, true);
    await pom.expectFieldCardGrantedRule(
      CYBERPUNK_P1,
      nomad.instanceId,
      "canAttackOnPlayedTurnAgainstUnits",
      true,
    );

    const attackers = await pom.getMoveCandidateIds(CYBERPUNK_P1, "attackUnit");
    const targets = await pom.getMoveTargetCandidateIds(CYBERPUNK_P1, "attackUnit");
    if (!attackers.includes(nomad.instanceId)) {
      throw new Error("Expected Riding Nomad to be an attackUnit candidate after being played.");
    }
    if (!targets.includes(spentTarget.instanceId)) {
      throw new Error("Expected spent Corpo Security to be a Riding Nomad attack target.");
    }
    if (targets.includes(readyRival.instanceId)) {
      throw new Error("Expected ready Armored Minotaur not to be a Riding Nomad attack target.");
    }
    const directCandidates = await pom.getMoveCandidateIds(CYBERPUNK_P1, "attackRival");
    if (!directCandidates.includes(nomad.instanceId)) {
      throw new Error(
        "Expected ADRENALINE to allow a rival attack on the turn Riding Nomad enters play.",
      );
    }

    await pom.attackUnit(nomad.instanceId, spentTarget.instanceId, CYBERPUNK_P1);

    const attack = await pom.getAttackState();
    if (!attack) {
      throw new Error("Expected Riding Nomad to start a fight.");
    }
    expectEqual("Riding Nomad attack kind", attack.kind, "fight");
    expectEqual("Riding Nomad attack defender", attack.defenderId, spentTarget.instanceId);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, nomad.instanceId, true);
  },
};
