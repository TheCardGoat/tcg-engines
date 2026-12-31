import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-066 Zambai", () => {
  test("pays with a cost-five Stage to attack immediately with Rush", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-066"], stage: "OP18-075", activeDon: 5 },
      { life: 3 },
    ).asSouth();
    south.play("OP18-066");
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("OP18-066"),
      targetId: south.opponentLeader(),
    });
    south.activateMain("OP18-066");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-075"]);
    south.attack("OP18-066", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("declining keeps the Stage and leaves the attack illegal", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-066"],
      stage: "OP18-075",
      activeDon: 5,
    }).asSouth();
    south.play("OP18-066");
    south.activateMain("OP18-066");
    south.declineOptional();
    expect(south.view().players.south.trash).toEqual([]);
    expect(south.view().players.south.stage?.cardId).toBe("OP18-075");
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("OP18-066"),
      targetId: south.opponentLeader(),
    });
  });
  test("a cost-six Stage cannot be used", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-066"],
      stage: "OP06-041",
    }).asSouth();
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.findOnField("OP18-066"),
      trigger: "activateMain",
    });
    expect(south.view().players.south.stage?.cardId).toBe("OP06-041");
  });
});
