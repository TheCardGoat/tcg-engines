import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-017 Mermaid Cafe Dancers", () => {
  test.each(["OP06-020", "OP11-022"])(
    "pays both costs for %s to gain +4000 for this battle",
    (leaderCardId) => {
      const engine = OnePieceTestEngine.create(
        { character: ["EB05-026"] },
        { leaderCardId, character: ["EB05-017"], activeDon: 1, hand: ["EB05-003"] },
      );
      const north = engine.asNorth();
      engine.asSouth().attack("EB05-026", north.leader());
      north.acceptOptional();
      expect(north.view().players.north.restedDon).toBe(1);
      expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-017");
      expect(north.view().players.north.leader.power).toBe(9000);
      north.chooseCounter();
      expect(north.view().players.north.leader.power).toBe(5000);
    },
  );
  test("declining preserves both the DON!! and the Dancers", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP11-022", character: ["EB05-017"], activeDon: 1, hand: ["EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.activeDon).toBe(1);
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-017");
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("cannot trash the Character without active DON!!", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP11-022", character: ["EB05-017"], restedDon: 1, life: 2 },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-017");
  });

  test("a Leader with neither type cannot gain power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["EB05-017"], activeDon: 1, hand: ["EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-017");
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
