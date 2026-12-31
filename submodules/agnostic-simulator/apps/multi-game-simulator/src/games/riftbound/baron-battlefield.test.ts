import { riftboundBoardLayout } from "./board-layout";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { arenaZones, arenaZoneId, battlefieldCard } from "./arena-layout";

function baronGame() {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["unl-147-219", "ogn-104-298", "ogn-094-298"],
      board: Array.from({ length: 18 }, () => ({ cardId: "ogn-166-298" })),
    },
  });
  game.playerOne.energy(10).power("ogn-166-298", 3).play("unl-147-219");
  game.settle({ showdown: true, triggerOrder: "listed" });
  return game;
}

describe("Baron Pit simulator boundary", () => {
  it.each([
    [390, 844],
    [844, 390],
    [773, 832],
    [970, 838],
    [768, 1024],
    [1280, 720],
  ])("keeps all three fields separate at %s × %s", (width, height) => {
    const board = projectRiftboundPractice(baronGame().state);
    const { profile, rect } = riftboundBoardLayout({ width: width!, height: height! }, 3);
    const fields = arenaZones(board, "p1", profile).filter((zone) => zone.ownerId === "shared");
    expect(fields).toHaveLength(3);
    expect(fields[1]?.zone).toBe("battlefieldThree");
    expect(fields[1]?.x).toBeCloseTo(0, 10);
    expect(rect.left).toBeGreaterThanOrEqual(-1e-8);
    expect(rect.left + rect.width).toBeLessThanOrEqual(width! + 1e-8);
    expect(rect.top + rect.height).toBeLessThanOrEqual(height! + 1e-8);
    for (const field of fields) {
      expect(field.width / field.depth).toBeCloseTo(profile.fieldAspect);
      expect(Math.abs(field.x) + field.width / 2).toBeLessThanOrEqual(profile.width / 2);
    }
    for (let i = 0; i < fields.length - 1; i++) {
      const left = fields[i]!,
        right = fields[i + 1]!;
      expect(left.x + left.width / 2).toBeLessThan(right.x - right.width / 2);
    }
  });
  it.each(["p1", "p2"] as const)("keeps the Pit identity and central location for %s", (viewer) => {
    const game = baronGame();
    const board = projectRiftboundPractice(game.state, viewer);
    const fields = arenaZones(board, viewer).filter((zone) => zone.ownerId === "shared");
    expect(fields.map((zone) => zone.zone)).toEqual(
      viewer === "p1"
        ? ["play", "battlefieldThree", "battlefieldTwo"]
        : ["battlefieldTwo", "battlefieldThree", "play"],
    );
    expect(fields[1]?.x).toBeCloseTo(0, 10);
    expect(battlefieldCard(board, "battlefieldThree")).toMatchObject({
      id: "battlefield:2",
      cardId: "unl-t01",
      ownerId: "p1",
    });
    expect(battlefieldCard(board, "play")?.id).toBe("battlefield:0");
    expect(battlefieldCard(board, "battlefieldTwo")?.id).toBe("battlefield:1");
    expect(arenaZoneId(viewer, "battlefieldThree")).toBe("shared:battlefieldThree");
    expect(board.cards[game.playerOne.card("unl-147-219", "board").id]?.zone).toBe(
      "battlefieldThree",
    );
  });

  it("keeps the empty Pit after Baron leaves", () => {
    const game = baronGame();
    game.energy("p1", 3);
    game.act("p1", {
      type: "play",
      card: game.id("p1", "ogn-104-298", "hand"),
      targets: [[game.id("p1", "unl-147-219", "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    const board = projectRiftboundPractice(game.state);
    expect(Object.values(board.cards).some((card) => card.zone === "battlefieldThree")).toBe(false);
    expect(arenaZones(board, "p1").filter((zone) => zone.ownerId === "shared")).toHaveLength(3);
  });

  it("keeps hidden cards at the Pit and conceals their identity from the rival", () => {
    const withMind = new RiftboundTestEngine({
      p1: {
        hand: ["unl-147-219", "ogn-094-298"],
        board: [
          ...Array.from({ length: 18 }, () => ({ cardId: "ogn-166-298" })),
          { cardId: "ogn-089-298" },
        ],
      },
    });
    withMind.playerOne.energy(10).power("ogn-166-298", 3).play("unl-147-219");
    withMind.settle({ showdown: true, triggerOrder: "listed" });
    withMind.playerOne.power("ogn-089-298", 1).hide("ogn-094-298", "battlefield:2");
    const own = Object.values(projectRiftboundPractice(withMind.state).cards).find(
      (card) => card.hiddenAt,
    );
    const rival = Object.values(projectRiftboundPractice(withMind.state, "p2").cards).find(
      (card) => card.hiddenAt,
    );
    expect(own).toMatchObject({
      zone: "battlefieldThree",
      hiddenAt: "battlefieldThree",
      cardId: "ogn-094-298",
    });
    expect(rival).toMatchObject({
      zone: "battlefieldThree",
      hiddenAt: "battlefieldThree",
      cardId: "",
      face: "down",
    });
  });
});
