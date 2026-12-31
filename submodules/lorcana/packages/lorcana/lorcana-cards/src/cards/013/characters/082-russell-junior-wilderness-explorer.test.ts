import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
  createMockCharacter,
  createMockLocation,
} from "@tcg/lorcana-engine/testing";
import { russellJuniorWildernessExplorer } from "./082-russell-junior-wilderness-explorer";

const otherCharacter = createMockCharacter({
  id: "russell-junior-other",
  name: "Other Character",
  cost: 2,
});

const locationA = createMockLocation({
  id: "russell-junior-location-a",
  name: "Location A",
  cost: 2,
  moveCost: 1,
});

const locationB = createMockLocation({
  id: "russell-junior-location-b",
  name: "Location B",
  cost: 2,
  moveCost: 1,
});

describe("Russell - Junior Wilderness Explorer", () => {
  // CR 1.8.1.4, 4.7.3.2; official Hyperia City release notes, Port Authority / Russell:
  // https://www.disneylorcana.com/en-US/news/2026/10/hyperia-city-set-release-notes
  // Both characters move at the same time. The synthetic companion makes an
  // intermediate game state check observable without adding another real card's text.
  it("keeps a companion's location willpower bonus through the simultaneous move", () => {
    const guardian = createMockCharacter({
      id: "russell-location-guardian",
      name: "Location Guardian",
      cost: 2,
      abilities: [
        {
          type: "static",
          condition: { type: "at-location" },
          effect: {
            type: "modify-stat",
            stat: "willpower",
            modifier: 1,
            target: {
              selector: "all",
              count: "all",
              owner: "you",
              zones: ["play"],
              cardTypes: ["character"],
              filter: [{ type: "same-location-as-source" }],
            },
          },
        },
      ],
    });
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [
        {
          card: russellJuniorWildernessExplorer,
          isDrying: false,
          damage: 2,
          atLocation: locationA,
        },
        { card: guardian, atLocation: locationA },
        locationA,
        locationB,
      ],
    });
    try {
      expect(game.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getCardZone(russellJuniorWildernessExplorer)).toBe("play");
      expect(
        game.asPlayerOne().resolvePendingByCard(russellJuniorWildernessExplorer, {
          resolveOptional: true,
          targets: [guardian, locationB],
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getCardZone(russellJuniorWildernessExplorer)).toBe("play");
      expect(game.asPlayerOne()).toBeAtLocation({
        card: russellJuniorWildernessExplorer,
        location: locationB,
      });
      expect(game.asPlayerOne()).toBeAtLocation({ card: guardian, location: locationB });
    } finally {
      game.dispose();
    }
  });

  it("accepts explicit movement slots when both characters already share a location", () => {
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [
        { card: russellJuniorWildernessExplorer, isDrying: false, atLocation: locationA },
        { card: otherCharacter, atLocation: locationA },
        locationA,
        locationB,
      ],
    });
    try {
      expect(game.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
      const otherId = game.findCardInstanceId(otherCharacter, "play");
      const locationId = game.findCardInstanceId(locationB, "play");
      expect(
        game.asPlayerOne().resolvePendingByCard(russellJuniorWildernessExplorer, {
          resolveOptional: true,
          targets: { kind: "move-to-location", subject: [otherId], location: [locationId] },
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne()).toBeAtLocation({
        card: russellJuniorWildernessExplorer,
        location: locationB,
      });
      expect(game.asPlayerOne()).toBeAtLocation({ card: otherCharacter, location: locationB });
    } finally {
      game.dispose();
    }
  });

  it("can decline the move while keeping the quest's lore", () => {
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [
        { card: russellJuniorWildernessExplorer, isDrying: false, atLocation: locationA },
        otherCharacter,
        locationA,
        locationB,
      ],
    });
    try {
      expect(game.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
      expect(
        game
          .asPlayerOne()
          .resolvePendingByCard(russellJuniorWildernessExplorer, { resolveOptional: false }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne()).toBeAtLocation({
        card: russellJuniorWildernessExplorer,
        location: locationA,
      });
      expect(game.asPlayerOne()).not.toBeAtLocation({ card: otherCharacter, location: locationB });
      expect(game.asPlayerOne().getBagCount()).toBe(0);
      expect(game.getLore(PLAYER_ONE)).toBe(1);
    } finally {
      game.dispose();
    }
  });

  it("can move Russell when no other character is available", () => {
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: russellJuniorWildernessExplorer, isDrying: false }, locationA],
    });
    try {
      expect(game.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
      expect(
        game.asPlayerOne().resolvePendingByCard(russellJuniorWildernessExplorer, {
          resolveOptional: true,
          targets: [locationA],
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne()).toBeAtLocation({
        card: russellJuniorWildernessExplorer,
        location: locationA,
      });
    } finally {
      game.dispose();
    }
  });

  it("moves Russell and another character to a chosen location for free when questing", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: russellJuniorWildernessExplorer, isDrying: false }, otherCharacter, locationA],
    });

    expect(testEngine.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
    expect(
      testEngine.asPlayerOne().resolvePendingByCard(russellJuniorWildernessExplorer, {
        resolveOptional: true,
        targets: [otherCharacter, locationA],
      }),
    ).toBeSuccessfulCommand();

    expect(testEngine.asPlayerOne()).toBeAtLocation({
      card: russellJuniorWildernessExplorer,
      location: locationA,
    });
    expect(testEngine.asPlayerOne()).toBeAtLocation({
      card: otherCharacter,
      location: locationA,
    });
  });

  it("moves Russell from one location to another when he is already at a location (bugrepQloz6x)", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [
        {
          card: russellJuniorWildernessExplorer,
          isDrying: false,
          atLocation: locationA,
        },
        otherCharacter,
        locationA,
        locationB,
      ],
    });

    expect(testEngine.asPlayerOne()).toBeAtLocation({
      card: russellJuniorWildernessExplorer,
      location: locationA,
    });

    expect(testEngine.asPlayerOne().quest(russellJuniorWildernessExplorer)).toBeSuccessfulCommand();
    expect(
      testEngine.asPlayerOne().resolvePendingByCard(russellJuniorWildernessExplorer, {
        resolveOptional: true,
        targets: [otherCharacter, locationB],
      }),
    ).toBeSuccessfulCommand();

    expect(testEngine.asPlayerOne()).toBeAtLocation({
      card: otherCharacter,
      location: locationB,
    });
    expect(testEngine.asPlayerOne()).toBeAtLocation({
      card: russellJuniorWildernessExplorer,
      location: locationB,
    });
  });
});
