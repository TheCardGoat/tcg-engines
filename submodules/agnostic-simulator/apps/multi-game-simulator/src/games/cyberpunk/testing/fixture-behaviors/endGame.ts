import { CYBERPUNK_P1, CYBERPUNK_P2, type CyberpunkSimulatorPom } from "../cyberpunk-simulator-pom";
import {
  expectDefined,
  expectEqual,
  type CyberpunkFixtureBehavior,
} from "./cyberpunk-fixture-behavior";

async function expectEndGameFixtureState(pom: CyberpunkSimulatorPom): Promise<void> {
  expectEqual("endGame phase", await pom.getPhase(), "main");
  expectEqual("endGame active player", await pom.getActivePlayerId(), CYBERPUNK_P1);
  expectEqual("endGame game over", await pom.isGameOver(), false);

  await pom.expectBoardMode(CYBERPUNK_P1, "select-action");
  await pom.expectBoardMode(CYBERPUNK_P2, "view");
  await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
  await pom.expectPendingChoiceType(CYBERPUNK_P2, null);

  await pom.expectHandSize(CYBERPUNK_P1, 9);
  await pom.expectFieldSize(CYBERPUNK_P1, 4);
  await pom.expectFaceDownLegendsCount(CYBERPUNK_P1, 1);
  await pom.expectFixerDiceCount(CYBERPUNK_P1, 2);
  await pom.expectGigCount(CYBERPUNK_P1, 4);
  await pom.expectEddies(CYBERPUNK_P1, 8);

  await pom.expectFieldSize(CYBERPUNK_P2, 4);
  await pom.expectFaceDownLegendsCount(CYBERPUNK_P2, 0);
  await pom.expectFixerDiceCount(CYBERPUNK_P2, 3);
  await pom.expectGigCount(CYBERPUNK_P2, 3);
  await pom.expectEddies(CYBERPUNK_P2, 7);
}

export const endGameBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "endGame",
  label: "End game - order gear effects before passing to the rival",
  references: [
    "packages/engine/tests/win-condition-gigs.test.ts",
    "packages/engine/tests/win-condition-overtime.test.ts",
  ],
  async run(pom) {
    await expectEndGameFixtureState(pom);

    await pom.passPhase(CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, "chooseTrigger");
    const triggers = await pom.getPendingTriggerOptions(CYBERPUNK_P1);
    expectEqual("end of turn triggers", triggers.length, 2);
    const sandevistan = expectDefined(
      "Sandevistan trigger",
      triggers.find((option) => option.cardName === "Sandevistan"),
    );
    const pistol = expectDefined(
      "Dying Night trigger",
      triggers.find((option) => option.cardName === "Dying Night: V's Pistol"),
    );
    expectEqual("Sandevistan is required", sandevistan.optional, false);
    expectEqual("Dying Night is required", pistol.optional, false);
    await pom.resolveTrigger(sandevistan.triggerId, CYBERPUNK_P1);

    expectEqual("phase after dense board pass", await pom.getPhase(), "start");
    expectEqual(
      "active player after dense board pass",
      await pom.getActivePlayerId(),
      CYBERPUNK_P2,
    );
    await pom.expectPendingChoiceType(CYBERPUNK_P2, "gainGig");
    await pom.expectBoardMode(CYBERPUNK_P1, "view");
    await pom.expectBoardMode(CYBERPUNK_P2, "select-target");
    expectEqual("game over after dense board pass", await pom.isGameOver(), false);
  },
};
