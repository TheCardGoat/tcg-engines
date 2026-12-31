import { expect, test } from "vite-plus/test";
import {
  prm01DavidMartinezBuiltDifferent as david,
  prm01LucynaKushinadaFreshBeginnings as lucyna,
  prm01RebeccaHavingAMoment as rebecca,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1 as player } from "@cyberpunk/testing/cyberpunk-simulator-pom";
import { ensureJsdomAnimationSupport } from "@cyberpunk/testing/fixture-behaviors/run-cyberpunk-fixture-behavior-jsdom";
import {
  createTestingLibraryCyberpunkSimulatorPom,
  renderCyberpunkSimulatorScenario,
} from "@cyberpunk/testing/render-cyberpunk-simulator";

for (const [scenarioId, legend, draws] of [
  ["legendDavidBuiltDifferentPrm01", david, 0],
  ["legendLucynaFreshBeginningsOneMin", lucyna, 1],
  ["legendLucynaFreshBeginningsTwoMin", lucyna, 2],
] as const) {
  test(`${scenarioId} spends one Eddie and draws ${draws}`, async () => {
    ensureJsdomAnimationSupport();
    const view = renderCyberpunkSimulatorScenario({ scenarioId });
    try {
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);
      await pom.waitForReady();
      const card = await pom.getCardInZoneByDefinitionId("legendArea", player, legend.id);
      expect(card.faceDown).toBe(true);
      await pom.expectEddies(player, 1);
      const hand = await pom.getHandSize(player);
      const deck = await pom.getDeckSize(player);

      await pom.callLegend(card.instanceId, player);

      const called = await pom.getCardInZoneByInstanceId("legendArea", player, card.instanceId);
      expect(called.faceDown).toBe(false);
      if (legend === david) {
        const other = await pom.getCardInZoneByDefinitionId("legendArea", player, rebecca.id);
        expect(other.faceDown).toBe(true);
      }
      await pom.expectEddies(player, 0);
      await pom.expectHandSize(player, hand + draws);
      expect(await pom.getDeckSize(player)).toBe(deck - draws);
      await pom.expectPendingChoiceType(player, null);
      await pom.expectStructuralState();
    } finally {
      view.unmount();
    }
  });
}
