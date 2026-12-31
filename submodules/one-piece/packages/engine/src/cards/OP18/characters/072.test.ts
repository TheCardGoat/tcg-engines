import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-072 The Franky Family", () => {
  test("pays with a Stage to reduce opposing power only on its play turn and only once", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-072", "OP18-097"], stage: "OP18-075", activeDon: 6 },
      { character: ["OP18-073"] },
    );
    const south = engine.asSouth();
    south.play("OP18-072");
    south.activateMain("OP18-072");
    south.chooseTargets("OP18-073");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-075"]);
    expect(south.view().players.north.characters[0]?.power).toBe(4000);
    south.play("OP18-097");
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.findOnField("OP18-072"),
      trigger: "activateMain",
    });
    expect(south.view().players.south.stage?.cardId).toBe("OP18-097");
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
  });
  test("a later turn still allows the payment but grants no power reduction", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-072"], stage: "OP18-075" },
      { character: ["OP18-073"] },
    ).asSouth();
    south.activateMain("OP18-072");
    south.acceptOptional();
    expect(south.view().players.south.stage).toBeNull();
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declines the Stage cost and then blocks the next attack", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-072"], stage: "OP18-075", activeDon: 5, life: 3 },
      { character: ["OP18-073"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-072");
    south.activateMain("OP18-072");
    south.declineOptional();
    expect(south.view().players.south.stage?.cardId).toBe("OP18-075");
    expect(south.view().players.north.characters[0]?.power).toBe(7000);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-072");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
});
