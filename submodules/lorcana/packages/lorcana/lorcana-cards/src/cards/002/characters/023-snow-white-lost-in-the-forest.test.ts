import { describe, expect, it } from "bun:test";
import { LorcanaMultiplayerTestEngine, createMockCharacter } from "@tcg/lorcana-engine/testing";
import { snowWhiteLostInTheForest } from "./023-snow-white-lost-in-the-forest";
const damagedCharacter = createMockCharacter({
  id: "snow-white-damaged-ally",
  name: "Damaged ally",
  cost: 1,
  willpower: 5,
});

describe("Snow White - Lost in the Forest", () => {
  it("I WON'T HURT YOU - removes up to 2 damage from chosen character", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: damagedCharacter, damage: 3 }],
      hand: [{ card: snowWhiteLostInTheForest }],
      inkwell: Array.from({ length: 5 }).map(() => ({ card: damagedCharacter })),
    });

    const damagedId = testEngine.findCardInstanceId(damagedCharacter, "play");

    expect(testEngine.asPlayerOne().playCard(snowWhiteLostInTheForest)).toBeSuccessfulCommand();

    expect(
      testEngine.asPlayerOne().resolvePendingByCard(snowWhiteLostInTheForest),
    ).toBeSuccessfulCommand();

    expect(
      testEngine.asPlayerOne().resolveNextPending({ targets: [damagedId] }),
    ).toBeSuccessfulCommand();

    const damaged = testEngine.asServer().getCard(damagedId);
    expect(damaged.damage).toBe(1); // 3 - 2 = 1
  });

  it("I WON'T HURT YOU - player may decline the optional effect", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: damagedCharacter, damage: 3 }],
      hand: [{ card: snowWhiteLostInTheForest }],
      inkwell: Array.from({ length: 5 }).map(() => ({ card: damagedCharacter })),
    });

    const damagedId = testEngine.findCardInstanceId(damagedCharacter, "play");

    expect(testEngine.asPlayerOne().playCard(snowWhiteLostInTheForest)).toBeSuccessfulCommand();

    const [bagEffect] = testEngine.asPlayerOne().getBagEffects();
    expect(bagEffect).toBeDefined();

    expect(
      testEngine
        .asPlayerOne()
        .resolvePendingByCard(snowWhiteLostInTheForest, { resolveOptional: false }),
    ).toBeSuccessfulCommand();

    // Damage is unchanged because the player declined the optional
    const damaged = testEngine.asServer().getCard(damagedId);
    expect(damaged.damage).toBe(3);
  });
});
