import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-060 Saint Gunko", () => {
  test("a Character played from trash draws two before the discard and leaves the separate Main effect available", () => {
    const engine = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["OP17-093"],
      activeDon: 8,
      donDeckCount: 2,
      trash: ["OP03-061"],
      deck: ["OP18-003", "OP18-006", "OP18-010", "OP18-016"],
    });
    const south = engine.asSouth();
    south.play("OP17-093");
    expect(south.view().players.south.handCount).toBe(1);
    south.choosePlay("OP03-061");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "OP18-003",
      "OP18-006",
      "OP18-010",
    ]);
    south.trashFromHand("OP18-010");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-010");
    south.activateMain(south.leader());
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-003")]);
    south.chooseAddDon(1);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.donDeckCount).toBe(1);
    expect(south.view().players.south.hand[0]?.cardId).toBe("OP18-006");
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.leader(),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });
  test("only the first play from trash draws cards in a turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["EB05-047", "EB05-047", "OP03-061", "OP18-025"],
      activeDon: 8,
      deck: ["OP18-003", "OP18-006", "OP18-016", "OP18-035"],
    }).asSouth();
    south.play("EB05-047");
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP03-061")]);
    south.choosePlay("OP03-061");
    south.trashFromHand("OP18-003");
    expect(south.view().players.south.deckCount).toBe(2);
    south.play("EB05-047");
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-025")]);
    south.choosePlay("OP18-025");
    expect(south.view().players.south.characters.filter(Boolean)).toHaveLength(4);
    expect(south.view().players.south.deckCount).toBe(2);
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("an 8000-power Character with only 7000 base power cannot earn the DON!! after payment", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["OP18-003"],
      character: ["OP18-016"],
      activeDon: 1,
    }).asSouth();
    south.attachDon("OP18-016");
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    south.activateMain(south.leader());
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-003");
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining Main preserves the hand and DON!! deck even at 8000 base power", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["OP18-003"],
      character: ["EB01-041"],
    }).asSouth();
    south.activateMain(south.leader());
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.donDeckCount).toBe(10);
    expect(south.view().players.south.activeDon).toBe(0);
  });
});
