import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-047 Mr.1(Daz.Bonez)", () => {
  test.each(["OP09-042", "OP18-041"])(
    "Leader %s bypasses Blocker for only this turn",
    (leaderCardId) => {
      const engine = OnePieceTestEngine.create(
        { leaderCardId, hand: ["OP18-047"], activeDon: 2 },
        { character: ["OP18-050"] },
      );
      const south = engine.asSouth(),
        north = engine.asNorth();
      south.play("OP18-047");
      south.attack(south.leader(), north.leader());
      expect(north.view().players.north.lifeCount).toBe(3);
      expect(north.view().players.north.characters[0]?.rested).toBe(false);
      south.endTurn();
      north.endTurn();
      south.attack(south.leader(), north.leader());
      north.chooseBlocker("OP18-050");
      expect(north.view().players.north.characters[0]?.rested).toBe(true);
      expect(north.view().players.north.lifeCount).toBe(3);
    },
  );
  test("a Leader outside Cross Guild and Baroque Works can still be blocked", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-047"], activeDon: 2 },
      { character: ["OP18-050"] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-047");
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.chooseBlocker("OP18-050");
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.lifeCount).toBe(4);
  });
});
