import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
  createMockCharacter,
} from "@tcg/lorcana-engine/testing";
import { jetsamUrsulasSpy } from "../../001/characters/046-jetsam-ursulas-spy";
import { dinnerBell } from "./134-dinner-bell";

describe("Dinner Bell", () => {
  it("draws cards equal to the damage on your chosen character, then banishes them", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      deck: 5,
      inkwell: 2,
      play: [dinnerBell, jetsamUrsulasSpy],
    });

    testEngine.asServer().manualSetDamage(jetsamUrsulasSpy, 2);
    expect(testEngine.asPlayerOne().getDamage(jetsamUrsulasSpy)).toBe(2);

    const result = testEngine.asPlayerOne().activateAbility(dinnerBell, {
      targets: [jetsamUrsulasSpy],
    });

    expect(result).toBeSuccessfulCommand();
    expect(testEngine.asPlayerOne().getZonesCardCount().hand).toBe(2);
    expect(testEngine.asPlayerOne().getCardZone(jetsamUrsulasSpy)).toBe("discard");
    expect(testEngine.asPlayerOne().getCardZone(dinnerBell)).toBe("play");
  });

  /**
   * Fabled Release Notes Ruling:
   * You CAN choose a character with 0 damage. You draw 0 cards but still banish them.
   */
  it("draws 0 cards but still banishes when the chosen character has no damage", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      deck: 5,
      inkwell: 2,
      play: [dinnerBell, jetsamUrsulasSpy],
    });

    expect(testEngine.asPlayerOne().getDamage(jetsamUrsulasSpy)).toBe(0);

    const result = testEngine.asPlayerOne().activateAbility(dinnerBell, {
      targets: [jetsamUrsulasSpy],
    });

    expect(result).toBeSuccessfulCommand();
    expect(testEngine.asPlayerOne().getZonesCardCount().hand).toBe(0);
    expect(testEngine.asPlayerOne().getCardZone(jetsamUrsulasSpy)).toBe("discard");
    expect(testEngine.asPlayerOne().getCardZone(dinnerBell)).toBe("play");
  });
});

// CR 6.7.2.4: choose before counting damage and drawing; banish the same character.
// Fabled release notes: choosing a character with zero damage still banishes it.
for (const damage of [0, 2]) {
  it(`draws ${damage} before banishing a character chosen after activation`, () => {
    const otherCharacter = createMockCharacter({
      id: "dinner-bell-other-character",
      name: "Other character",
      cost: 1,
      willpower: 5,
    });
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture(
      {
        deck: 5,
        inkwell: 2,
        play: [dinnerBell, { card: jetsamUrsulasSpy, damage }, { card: otherCharacter, damage: 3 }],
      },
      { play: [otherCharacter], deck: 5 },
    );
    try {
      const player = testEngine.asPlayerOne();
      expect(player.activateAbility(dinnerBell)).toBeSuccessfulCommand();
      expect(player.getAvailableInk(PLAYER_ONE)).toBe(0);
      expect(testEngine.asServer().getZonesCardCount(PLAYER_ONE).hand).toBe(0);
      expect(player.getCardZone(jetsamUrsulasSpy)).toBe("play");
      expect(player.getPendingEffects()).toHaveLength(1);
      expect(
        player.resolvePendingByCard(dinnerBell, { targets: [jetsamUrsulasSpy] }),
      ).toBeSuccessfulCommand();
      expect(testEngine.asServer().getZonesCardCount(PLAYER_ONE).hand).toBe(damage);
      expect(testEngine.asServer().getZonesCardCount(PLAYER_ONE).deck).toBe(5 - damage);
      expect(player.getCardZone(jetsamUrsulasSpy)).toBe("discard");
      expect(player.getCardZone(otherCharacter)).toBe("play");
      expect(player.getCardZone(dinnerBell)).toBe("play");
      expect(player.getPendingEffects()).toHaveLength(0);
      expect(player.passTurn()).toBeSuccessfulCommand();
    } finally {
      testEngine.dispose();
    }
  });
}
