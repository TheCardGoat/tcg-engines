import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-017 Roronoa Zoro", () => {
  test("attacking grants Rush to one Alabasta Character played this turn", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-017", "OP18-035"],
      hand: ["OP18-003"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-003");
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-003"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
    south.attack("OP18-017", south.opponentLeader());
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Rush targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findOnField("OP18-017"),
      south.findOnField("OP18-003"),
    ]);
    south.chooseTargets("OP18-003");
    south.attack("OP18-003", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
    expect(south.view().players.south.characters[2]?.rested).toBe(true);
  });

  test("Zoro can replace his own return to hand, but cannot protect another Character again that turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057", "OP18-057"], activeDon: 8 },
      { character: ["OP18-017", "OP18-003"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.acceptOptional();
    south.chooseTargets("OP18-017");
    north.chooseOption("effectRemovalReplacement", "yes");
    expect(north.view().players.north.leader.power).toBe(3000);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-017");
    south.play("OP18-057");
    south.acceptOptional();
    south.chooseTargets("OP18-003");
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-003");
    south.endTurn();
    expect(north.view().players.north.leader.power).toBe(5000);
  });
  test("declining the replacement lets an Alabasta Character leave and preserves Leader power", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-017", "OP18-003"] },
    );
    const north = engine.asNorth();
    engine.asSouth().play("OP18-057");
    engine.asSouth().chooseTargets("OP18-003");
    north.chooseOption("effectRemovalReplacement", "no");
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-003");
    expect(north.view().players.north.leader.power).toBe(5000);
  });
  test("neither a different type nor a battle K.O. can be replaced", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-017", "OP18-035", { cardId: "OP18-006", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.chooseTargets("OP18-035");
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-035");
    south.attack(south.leader(), "OP18-006");
    north.chooseCounter();
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-006");
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
