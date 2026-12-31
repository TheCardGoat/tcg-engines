import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-050 Mr.3 & Miss.Goldenweek", () => {
  test("a Baroque Works Leader stops a cost-seven attacker for its next turn and still gets a Blocker", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-041", hand: ["OP18-050"], activeDon: 5 },
      { character: ["OP03-122", "EB04-013"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-050");
    const choice = south.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing attack restriction targets");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP03-122")]);
    south.chooseTargets("OP03-122");
    south.endTurn();
    expect(
      north.expectFailure({
        type: "declareAttack",
        attackerId: north.findOnField("OP03-122"),
        targetId: south.leader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-050");
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.lifeCount).toBe(5);
    north.endTurn();
    south.endTurn();
    north.attack("OP03-122", south.leader());
    south.chooseBlocker();
    expect(south.view().players.south.lifeCount).toBe(4);
  });
  test("a different Leader gets the Blocker without preventing an attack", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-050"], activeDon: 5 },
      { character: ["OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-050");
    expect(south.hasPendingChoice()).toBe(false);
    south.endTurn();
    north.attack("OP18-035", south.leader());
    south.chooseBlocker("OP18-050");
    expect(south.view().players.south.lifeCount).toBe(4);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
});
