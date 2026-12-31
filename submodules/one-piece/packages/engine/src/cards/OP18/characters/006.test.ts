import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-006 Koza", () => {
  test.each(["OP04-001", "EVENT-LEADER-MONKEY-D-LUFFY"])(
    "a Leader named Vivi (%s) allows Koza to attack immediately with 5000 power",
    (leaderCardId) => {
      const south = OnePieceTestEngine.create({
        leaderCardId,
        hand: ["OP18-006"],
        activeDon: 3,
      }).asSouth();
      south.play("OP18-006");
      expect(south.view().players.south.characters[0]?.power).toBe(5000);
      south.attack("OP18-006", south.opponentLeader());
      expect(south.view().players.north.lifeCount).toBe(3);
    },
  );
  test("playing Vivi later grants the same bonus to a Koza that could not yet attack", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-006", "OP18-011"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-006");
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-006"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
    south.play("OP18-011");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.attack("OP18-006", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
  });
});
