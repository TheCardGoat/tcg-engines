import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-009 Mr.1(Daz.Bonez)", () => {
  test("attacks on the turn played at exactly ten cards in trash", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST38-009"], activeDon: 5, trash: 10 },
      { life: 3 },
    ).asSouth();
    south.play("ST38-009");
    south.attack("ST38-009", south.opponentLeader());
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("cannot attack at nine, then gains Rush when an Event becomes card ten", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST38-009", "OP18-115"], activeDon: 9, trash: 9 },
      { life: 3, character: ["OP18-073"] },
    ).asSouth();
    south.play("ST38-009");
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("ST38-009"),
      targetId: south.opponentLeader(),
    });
    south.play("OP18-115");
    south.chooseNoTargets();
    south.attack("ST38-009", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
});
