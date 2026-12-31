import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-111 Momonga", () => {
  test("Rush permits a Leader attack on the turn Momonga enters play", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-111"], activeDon: 7 },
      { life: 3 },
    ).asSouth();
    south.play("OP18-111");
    south.attack("OP18-111", south.opponentLeader());
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("Rush does not override the first turn battle ban", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-111"], activeDon: 7 },
      { life: 3 },
      { turnNumber: 1 },
    ).asSouth();
    south.play("OP18-111");
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("OP18-111"),
      targetId: south.opponentLeader(),
    });
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(south.view().players.north.lifeCount).toBe(3);
  });
});
