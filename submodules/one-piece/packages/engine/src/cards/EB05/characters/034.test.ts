import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-034 Sugar", () => {
  test("with seven DON!! left after payment, reduces an opposing Character by 4000 for the turn", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 9, donDeckCount: 1, hand: ["EB05-034"] },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-034");
    south.acceptOptional();
    south.choose("effectCostReturnDon", ["rested-don:0", "active-don:0"]);
    expect(south.view().players.south.donDeckCount).toBe(3);
    expect(south.view().players.south.activeDon).toBe(6);
    south.chooseTargets("EB05-032");
    expect(south.view().players.north.characters[0]?.power).toBe(2000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });

  test.each([7, 8])("FAQ — starting with %i DON!! leaves too few after payment", (activeDon) => {
    const south = OnePieceTestEngine.create(
      { activeDon, donDeckCount: 10 - activeDon, hand: ["EB05-034"] },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-034");
    south.acceptOptional();
    south.choose("effectCostReturnDon", ["rested-don:0", "rested-don:1"]);
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.donDeckCount).toBe(12 - activeDon);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });

  test("declining keeps both DON!! and the opposing Character's power", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 9, donDeckCount: 1, hand: ["EB05-034"] },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-034");
    south.declineOptional();
    expect(south.view().players.south.donDeckCount).toBe(1);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });
});
