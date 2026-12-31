import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-025 Gonbe", () => {
  test("a rested Gonbe sets the Leader active at the end of the turn", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-025"] }).asSouth();
    south.attack("OP18-025", south.opponentLeader());
    south.attack(south.leader(), south.opponentLeader());
    expect(south.view().players.south.leader.rested).toBe(true);
    south.endTurn();
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
  test("an active Gonbe leaves the Leader rested", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-025"] }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.endTurn();
    expect(south.view().players.south.leader.rested).toBe(true);
  });
});
