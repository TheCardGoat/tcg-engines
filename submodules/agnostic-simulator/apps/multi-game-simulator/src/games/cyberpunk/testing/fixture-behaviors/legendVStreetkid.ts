import {
  welcomeToNightCityRetailVStreetkid,
  welcomeToNightCityRetailAfterpartyAtLizzieS,
  welcomeToNightCityRetailSwordwiseHuscle,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";

export const legendVStreetkidBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "legendVStreetkid",
  label: "V - Streetkid - CALL recovers a Braindance before GO SOLO",
  references: ["packages/engine/src/cards/legends/v-streetkid.test.ts"],
  async run(pom) {
    const hidden = await pom.getCardInZoneByIndex("legendArea", CYBERPUNK_P1, 0);
    expectEqual("V starts face-down", hidden.faceDown, true);
    const program = await pom.getCardInZoneByDefinitionId(
      "trash",
      CYBERPUNK_P1,
      welcomeToNightCityRetailAfterpartyAtLizzieS.id,
    );
    const deckBefore = await pom.getDeckSize(CYBERPUNK_P1);
    await pom.callLegend(hidden.instanceId, CYBERPUNK_P1);
    const v = await pom.getCardInZoneByDefinitionId(
      "legendArea",
      CYBERPUNK_P1,
      welcomeToNightCityRetailVStreetkid.id,
    );
    expectEqual("Called legend", v.instanceId, hidden.instanceId);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTarget");
    await pom.resolveEffectTarget([program.instanceId], CYBERPUNK_P1);
    await pom.getCardInZoneByInstanceId("hand", CYBERPUNK_P1, program.instanceId);
    expectEqual("V trashes three cards", await pom.getDeckSize(CYBERPUNK_P1), deckBefore - 3);
    // The called Legend can contribute its own Sell Tag to GO SOLO.
    await pom.expectEddies(CYBERPUNK_P1, 4);
    await pom.goSolo(v.instanceId, CYBERPUNK_P1);
    await pom.expectEddies(CYBERPUNK_P1, 0);
    await pom.expectFieldCardSpent(CYBERPUNK_P1, v.instanceId, false);
    const rival = await pom.getCardInZoneByDefinitionId(
      "field",
      CYBERPUNK_P2,
      welcomeToNightCityRetailSwordwiseHuscle.id,
    );
    await pom.attackUnit(v.instanceId, rival.instanceId, CYBERPUNK_P1);
    expectEqual(
      "V attacks on the GO SOLO turn",
      (await pom.getAttackState())?.attackerId,
      v.instanceId,
    );
  },
};
