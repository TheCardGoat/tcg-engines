import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-036 Monkey.D.Luffy", () => {
  test("trashing Luffy at turn end draws once and sets the Leader active", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-036"] }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.endTurn();
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-036");
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.leader.rested).toBe(false);
  });
  test("declining keeps Luffy in play without drawing or activating the Leader", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-036"] }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.endTurn();
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-036");
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.leader.rested).toBe(true);
  });
});
