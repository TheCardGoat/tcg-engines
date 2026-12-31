import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-013 Shirley", () => {
  test.each(["OP06-020", "OP11-022"])(
    "rests one DON!! to give %s +2000 for just one battle per turn",
    (leaderCardId) => {
      const engine = OnePieceTestEngine.create(
        { character: ["EB05-032"] },
        { leaderCardId, character: ["EB05-013"], activeDon: 2, hand: ["EB05-003"] },
      );
      const south = engine.asSouth();
      const north = engine.asNorth();
      south.attack("EB05-032", north.leader());
      north.acceptOptional();
      expect(north.view().players.north.restedDon).toBe(1);
      expect(north.view().players.north.leader.power).toBe(7000);
      north.chooseCounter();
      expect(north.view().players.north.leader.power).toBe(5000);
      south.attack(south.leader(), north.leader());
      north.chooseCounter();
      expect(north.view().players.north.activeDon).toBe(1);
    },
  );
  test("declining saves the DON!! and the use for another attack", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-032"] },
      { leaderCardId: "OP11-022", character: ["EB05-013"], activeDon: 1, hand: ["EB05-003"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.activeDon).toBe(1);
    expect(north.view().players.north.leader.power).toBe(5000);
    north.chooseCounter();
    south.attack("EB05-032", north.leader());
    north.acceptOptional();
    expect(north.view().players.north.leader.power).toBe(7000);
  });

  test("a different Leader receives no power even after payment", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["EB05-013"], activeDon: 1, hand: ["EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.activeDon).toBe(0);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
