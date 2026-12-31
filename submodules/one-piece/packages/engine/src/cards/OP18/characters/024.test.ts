import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-024 Kokoro", () => {
  test("trashing Kokoro at turn end sets a rested Leader active", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-024"] }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    expect(south.view().players.south.leader.rested).toBe(true);
    south.endTurn();
    south.acceptOptional();
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-024");
  });
  test("declining keeps the Leader rested and leaves Kokoro available to block", () => {
    const engine = OnePieceTestEngine.create({ character: ["OP18-024"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    south.endTurn();
    south.declineOptional();
    expect(south.view().players.south.leader.rested).toBe(true);
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-024");
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-024");
    expect(south.view().players.south.lifeCount).toBe(4);
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-024");
  });
});
