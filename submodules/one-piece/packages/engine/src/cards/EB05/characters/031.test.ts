import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-031 Vinsmoke Reiju", () => {
  test("returns one DON!! to trash the top ten cards with a Vinsmoke Family Leader", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP12-041",
      hand: ["EB05-031"],
      activeDon: 5,
      donDeckCount: 5,
      deck: ["EB05-041", ...Array<string>(9).fill("EB05-003"), "EB05-032"],
    }).asSouth();
    south.play("EB05-031");
    south.acceptOptional();
    south.choose("effectCostReturnDon", ["active-don:0"]);
    expect(south.view().players.south.donDeckCount).toBe(6);
    expect(south.view().players.south.deckCount).toBe(1);
    expect(south.view().players.south.trash).toHaveLength(10);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("EB05-041");
    expect(south.view().players.south.trash.map((c) => c.cardId)).not.toContain("EB05-032");
  });

  test("a non-Vinsmoke Leader can still pay but does not trash cards", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-031"],
      activeDon: 4,
      donDeckCount: 6,
      deck: 12,
    }).asSouth();
    south.play("EB05-031");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(3);
    expect(south.view().players.south.donDeckCount).toBe(7);
    expect(south.view().players.south.deckCount).toBe(12);
  });

  test("declining the On Play cost preserves the deck and all four rested DON!!", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP12-041",
      hand: ["EB05-031"],
      activeDon: 4,
      deck: 12,
    }).asSouth();
    south.play("EB05-031");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.deckCount).toBe(12);
  });

  test("trashing Reiju adds up to four active DON!! against 8000 base power", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-031"], activeDon: 2, donDeckCount: 8 },
      { character: ["EB05-026"] },
    ).asSouth();
    south.activateMain("EB05-031");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-031");
    south.chooseAddDon(4);
    expect(south.view().players.south.activeDon).toBe(6);
    expect(south.view().players.south.donDeckCount).toBe(4);
  });

  test("an opposing 7000 base power Character with an extra 1000 power does not qualify", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-031"], activeDon: 2, donDeckCount: 8 },
      { leaderCardId: "OP10-001", character: ["EB05-015"] },
    ).asSouth();
    expect(south.view().players.north.characters[0]?.power).toBe(8000);
    south.activateMain("EB05-031");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-031");
    expect(south.view().players.south.activeDon).toBe(2);
    expect(south.hasPendingChoice()).toBe(false);
  });

  test("declining Main keeps Reiju in play and adds no DON!!", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-031"], activeDon: 2 },
      { character: ["EB05-026"] },
    ).asSouth();
    south.activateMain("EB05-031");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB05-031");
    expect(south.view().players.south.activeDon).toBe(2);
  });
});
