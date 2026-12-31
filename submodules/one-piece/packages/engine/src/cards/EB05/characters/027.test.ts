import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-027 Hibari", () => {
  test("draws three and trashes two before placing a cost 2 Character at the bottom of its owner's deck", () => {
    const engine = OnePieceTestEngine.create(
      {
        activeDon: 5,
        hand: ["EB05-027"],
        character: ["EB05-003"],
        deck: ["EB05-015", "EB05-032", "EB05-041", "EB05-026"],
      },
      { character: ["EB05-006", "EB01-025"], deck: ["EB05-058", "EB05-015"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const target = north.findOnField("EB05-006");
    south.play("EB05-027");
    expect(south.view().players.south.handCount).toBe(3);
    south.trashFromHand("EB05-032", "EB05-041");
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-015");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Characters on either side");
    expect(
      pick.candidates
        .filter((c) => c.legal)
        .map((c) => c.ref.id)
        .sort(),
    ).toEqual([south.findOnField("EB05-003"), target].sort());
    south.chooseTargets(target);
    expect(north.view().players.north.deckCount).toBe(3);
    expect(north.view().players.north.characters[0]).toBeNull();
    south.endTurn();
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-058");
    expect(north.findInZone("deck", "EB05-006")).toBe(target);
  });

  test("can place the controller's own Character at the bottom", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 5,
      hand: ["EB05-027"],
      character: ["EB05-041"],
      deck: ["EB05-015", "EB05-032", "EB05-003", "EB05-026"],
    }).asSouth();
    const target = south.findOnField("EB05-041");
    south.play("EB05-027");
    south.trashFromHand("EB05-015", "EB05-032");
    south.chooseTargets(target);
    expect(south.view().players.south.deckCount).toBe(2);
    expect(south.findInZone("deck", "EB05-041")).toBe(target);
  });
});
