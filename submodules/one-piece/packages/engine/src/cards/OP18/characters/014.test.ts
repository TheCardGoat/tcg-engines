import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-014 Portgas.D.Ace", () => {
  test("attacking grants Rush to one Alabasta Character played this turn", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-014", "OP18-035"],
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
    south.attack("OP18-014", south.opponentLeader());
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Rush targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findOnField("OP18-014"),
      south.findOnField("OP18-003"),
    ]);
    south.chooseTargets("OP18-003");
    south.attack("OP18-003", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
    expect(south.view().players.south.characters[2]?.rested).toBe(true);
  });

  test("declining the Rush grant leaves the new Character unable to attack", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-014"],
      hand: ["OP18-003"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-003");
    south.attack("OP18-014", south.opponentLeader());
    south.chooseNoTargets();
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-003"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
  });
});
