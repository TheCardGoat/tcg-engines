import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-001 Karoo", () => {
  test("only Characters with both types get the power bonus and can attack on play", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP18-001", hand: ["OP18-003", "OP18-006", "OP18-025"], activeDon: 9 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-003");
    south.play("OP18-006");
    south.play("OP18-025");
    expect(
      south
        .view()
        .players.south.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([7000, 4000, 0]);
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
    for (const id of ["OP18-006", "OP18-025"]) {
      expect(
        south.expectFailure({
          type: "declareAttack",
          attackerId: south.findOnField(id),
          targetId: south.opponentLeader(),
        }).reason,
      ).toBe("The selected attacker cannot attack.");
    }
    south.attack("OP18-003", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
  });
  test("draws only on the first friendly Alabasta K.O. in a turn", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-001",
        character: [
          { cardId: "OP18-025", rested: true },
          { cardId: "OP18-006", rested: true },
          { cardId: "OP18-002", rested: true },
        ],
      },
      { character: ["OP18-003", "OP18-035"] },
      { activeSeat: "north" },
    );
    const north = engine.asNorth();
    north.attack(north.leader(), "OP18-025");
    expect(north.view().players.south.handCount).toBe(0);
    north.attack("OP18-003", "OP18-006");
    expect(north.view().players.south.handCount).toBe(1);
    north.attack("OP18-035", "OP18-002");
    expect(north.view().players.south.trash).toHaveLength(3);
    expect(north.view().players.south.handCount).toBe(1);
  });

  test("simultaneously losing two Alabasta Characters still draws just one card", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP01-091", hand: ["OP01-094"], activeDon: 10 },
      { leaderCardId: "OP18-001", character: ["OP18-003", "OP18-006"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP01-094");
    south.acceptOptional();
    expect(south.view().players.north.trash).toHaveLength(2);
    const order = north.pendingDecision("readyEffectOrder").steps[0];
    if (order?.kind !== "chooseOption") throw new Error("Missing K.O. order");
    north.chooseOption("readyEffectOrder", order.options[0]!.id);
    expect(north.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.handCount).toBe(1);
  });
});
