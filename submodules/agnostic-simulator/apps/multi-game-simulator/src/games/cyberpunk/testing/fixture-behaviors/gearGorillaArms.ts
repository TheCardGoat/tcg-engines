import { welcomeToNightCityRetailTBugAmateurPhilosopher } from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
  type CyberpunkFixtureBehavior,
} from "./cyberpunk-fixture-behavior";

export const gearGorillaArmsBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "gearGorillaArms",
  label: "Gorilla Arms - extra same-sided gig steal",
  references: ["packages/engine/src/cards/gear/gorilla-arms.test.ts"],
  async run(pom) {
    const attacker = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P1,
      welcomeToNightCityRetailTBugAmateurPhilosopher.id,
    );
    const firstD4 = expectDefined(
      "Gorilla Arms first rival d4",
      (await pom.getGigDice(CYBERPUNK_P2)).find((die) => die.dieType === "d4"),
    );

    await pom.expectGigCount(CYBERPUNK_P1, 1);
    await pom.expectGigCount(CYBERPUNK_P2, 3);
    await pom.expectFieldCardEffectivePower(CYBERPUNK_P1, attacker.instanceId, 7);

    await pom.attackRival(attacker.instanceId, CYBERPUNK_P1);
    await pom.resolveAttack(CYBERPUNK_P1);
    await pom.resolveAttack(CYBERPUNK_P2, { pass: true });
    await pom.resolveAttack(CYBERPUNK_P1, { gigIdsToSteal: [firstD4.id] });

    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    const heldValues = new Set((await pom.getGigDice(CYBERPUNK_P1)).map((die) => die.faceValue));
    const extra = expectDefined(
      "Gorilla Arms extra Gig",
      (await pom.getGigDice(CYBERPUNK_P2)).find((die) => !heldValues.has(die.faceValue)),
    );
    const eligible = await pom.getEligibleTargetIds(CYBERPUNK_P1);
    if (!eligible.includes(extra.id)) throw new Error("The unshared Gig should be eligible.");
    await pom.resolveEffectTarget([extra.id], CYBERPUNK_P1);
    expectEqual("Gorilla Arms attack cleared", await pom.getAttackState(), null);
    await pom.expectGigCount(CYBERPUNK_P1, 3);
    await pom.expectGigCount(CYBERPUNK_P2, 1);
    const stolen = await pom.getGigDice(CYBERPUNK_P1);
    for (const gig of [firstD4, extra]) {
      if (!stolen.some((die) => die.id === gig.id)) throw new Error(`Expected to steal ${gig.id}.`);
    }
  },
};
