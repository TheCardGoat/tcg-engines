import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-064 Saint Killingham", () => {
  test("pays one DON!! to stop one 7000 and one 5000 base power attacker for the next turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-064"], activeDon: 5 },
      { character: ["OP18-073", "OP18-080", "OP18-062"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-064");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(4);
    const first = south.pendingDecision("effectTargetSelection").steps[0];
    if (first?.kind !== "selectEntity") throw new Error("Expected 7000 power choice");
    expect(first.candidates.map((c) => c.ref.id)).toEqual([
      north.findOnField("OP18-073"),
      north.findOnField("OP18-080"),
    ]);
    south.chooseTargets("OP18-073");
    const second = south.pendingDecision("effectTargetSelection").steps[0];
    if (second?.kind !== "selectEntity") throw new Error("Expected 5000 power choice");
    expect(second.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-080")]);
    south.chooseTargets("OP18-080");
    south.endTurn();
    for (const card of ["OP18-073", "OP18-080"]) {
      north.expectFailure({
        type: "declareAttack",
        attackerId: north.findOnField(card),
        targetId: south.leader(),
      });
    }
    north.attack("OP18-062", south.leader());
    north.endTurn();
    south.endTurn();
    north.attack("OP18-073", south.leader());
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
  });
  test("declining On Play leaves all paid DON!! in the cost area", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-064"], activeDon: 5 },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("OP18-064");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(5);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("On K.O. replays that copy from trash without an opponent-turn On Play effect", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-064", rested: true }], activeDon: 2 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const card = south.findOnField("OP18-064");
    north.attack("OP18-073", card);
    south.acceptOptional();
    expect(south.findOnField("OP18-064")).toBe(card);
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining On K.O. leaves the Character in trash", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-064", rested: true }], activeDon: 1 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", "OP18-064");
    south.declineOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-064"]);
    expect(south.view().players.south.activeDon).toBe(1);
  });
});
