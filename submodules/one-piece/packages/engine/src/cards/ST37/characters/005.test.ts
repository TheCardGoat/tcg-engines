import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-005 Nami", () => {
  test("trashing Nami with an Alabasta Leader reduces only the selected Character for the turn", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", character: ["ST37-005"] },
      { character: ["ST37-004", "ST37-011"] },
    ).asSouth();
    south.activateMain("ST37-005");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-005");
    south.chooseTargets("ST37-004");
    expect(
      south
        .view()
        .players.north.characters.slice(0, 2)
        .map((c) => c?.power),
    ).toEqual([4000, 8000]);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
  test("without an Alabasta Leader the cost is paid but there is no reduction", () => {
    const south = OnePieceTestEngine.create(
      { character: ["ST37-005"] },
      { character: ["ST37-004"] },
    ).asSouth();
    south.activateMain("ST37-005");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-005");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
  test("declining keeps Nami in play and leaves power unchanged", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", character: ["ST37-005"] },
      { character: ["ST37-004"] },
    ).asSouth();
    south.activateMain("ST37-005");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("ST37-005");
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
});
