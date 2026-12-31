import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-033 Banban", () => {
  test("Banban can trash itself at turn end to set a Character active", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-033", "OP18-003"] }).asSouth();
    south.attack("OP18-003", south.opponentLeader());
    south.endTurn();
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-033");
    south.chooseTargets("OP18-003");
    expect(south.view().players.south.characters[1]?.rested).toBe(false);
  });
  test("declining leaves Banban available to block and the other Character rested", () => {
    const engine = OnePieceTestEngine.create({ character: ["OP18-033", "OP18-003"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("OP18-003", north.leader());
    south.endTurn();
    south.declineOptional();
    expect(south.view().players.south.characters[1]?.rested).toBe(true);
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-033");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-033");
    expect(south.view().players.south.lifeCount).toBe(4);
  });
});
