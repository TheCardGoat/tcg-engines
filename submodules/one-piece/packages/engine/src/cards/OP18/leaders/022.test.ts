import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-022 Monkey.D.Luffy", () => {
  test("three given DON!! let Luffy attack twice but skip exactly the next Refresh", () => {
    const engine = OnePieceTestEngine.create({ leaderCardId: "OP18-022", activeDon: 3 });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attachDon(south.leader(), 3);
    south.attack(south.leader(), north.leader());
    south.acceptOptional();
    expect(south.view().players.south.leader.rested).toBe(false);
    south.attack(south.leader(), north.leader());
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.lifeCount).toBe(2);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.leader.rested).toBe(true);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.leader.rested).toBe(false);
  });
  test("an active Leader stays active through the next Refresh", () => {
    const engine = OnePieceTestEngine.create({ leaderCardId: "OP18-022", activeDon: 3 });
    const south = engine.asSouth();
    south.attachDon(south.leader(), 3);
    south.attack(south.leader(), south.opponentLeader());
    south.acceptOptional();
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.leader.rested).toBe(false);
  });
  test("declining the extra attack allows normal Refresh", () => {
    const engine = OnePieceTestEngine.create({ leaderCardId: "OP18-022", activeDon: 3 });
    const south = engine.asSouth();
    south.attachDon(south.leader(), 3);
    south.attack(south.leader(), south.opponentLeader());
    south.declineOptional();
    expect(south.view().players.south.leader.rested).toBe(true);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.leader.rested).toBe(false);
  });
  test("two DON!! do not unlock another attack", () => {
    const south = OnePieceTestEngine.create({ leaderCardId: "OP18-022", activeDon: 2 }).asSouth();
    south.attachDon(south.leader(), 2);
    south.attack(south.leader(), south.opponentLeader());
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.leader.rested).toBe(true);
  });
});
