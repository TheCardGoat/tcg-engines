import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-039 Pink Hornet", () => {
  test("returns one DON!! to weaken an opposing Character for a Vinsmoke Family Leader", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP12-041", hand: ["EB05-039"], activeDon: 2, donDeckCount: 8 },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-039");
    south.acceptOptional();
    south.choose("effectCostReturnDon", ["rested-don:0"]);
    expect(south.view().players.south.donDeckCount).toBe(9);
    south.chooseTargets("EB05-032");
    expect(south.view().players.north.characters[0]?.power).toBe(2000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });

  test("a different Leader can return a DON!! but gets no power reduction", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["EB05-039"], activeDon: 1, donDeckCount: 9 },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-039");
    south.acceptOptional();
    expect(south.view().players.south.donDeckCount).toBe(10);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
    expect(south.hasPendingChoice()).toBe(false);
  });

  test("declining the Main return leaves the DON!! rested", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP12-041", hand: ["EB05-039"], activeDon: 1 },
      { character: ["EB05-032"] },
    ).asSouth();
    south.play("EB05-039");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });

  test("Counter returns a DON!! for +4000 for this battle with no Leader requirement", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      { hand: ["EB05-039", "EB05-003"], activeDon: 1, donDeckCount: 9 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-026", north.leader());
    north.chooseCounter("EB05-039");
    north.acceptOptional();
    expect(north.view().players.north.donDeckCount).toBe(10);
    expect(north.view().players.north.leader.power).toBe(9000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("declining the Counter cost gives no bonus", () => {
    const engine = OnePieceTestEngine.create({}, { hand: ["EB05-039", "EB05-003"], activeDon: 1 });
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-039");
    north.declineOptional();
    expect(north.view().players.north.restedDon).toBe(1);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
