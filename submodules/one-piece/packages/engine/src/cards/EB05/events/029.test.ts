import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-029 Kimono Sleeve Cage", () => {
  test("negates Kuzan's removal protection before returning that same Character", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["EB05-029", "EB05-003"], activeDon: 5 },
      { character: ["OP10-082", "EB01-041", "EB05-026"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const kuzan = north.findOnField("OP10-082");
    south.play("EB05-029");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toContain("EB05-003");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected cost-limited negation");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      kuzan,
      north.findOnField("EB01-041"),
    ]);
    south.chooseTargets(kuzan);
    expect(north.view().players.north.hand[0]?.instanceId).toBe(kuzan);
    expect(north.view().players.north.characters[1]?.cardId).toBe("EB01-041");
    expect(south.hasPendingChoice()).toBe(false);
  });

  test("paying but selecting no target returns nothing", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["EB05-029", "EB05-003"], activeDon: 5 },
      { character: ["EB01-041"] },
    ).asSouth();
    south.play("EB05-029");
    south.acceptOptional();
    south.chooseNoTargets();
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("EB01-041");
    expect(south.view().players.north.handCount).toBe(0);
  });

  test("declining keeps the hand card and the opponent's Character", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["EB05-029", "EB05-003"], activeDon: 5 },
      { character: ["EB01-041"] },
    ).asSouth();
    south.play("EB05-029");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.north.characters[0]?.cardId).toBe("EB01-041");
  });

  test("Life Trigger draws two then trashes one without a Main payment", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-029"], deck: ["EB05-003", "EB05-015", "EB05-041"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    expect(north.view().players.north.handCount).toBe(2);
    north.trashFromHand("EB05-003");
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["EB05-015"]);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(
      expect.arrayContaining(["EB05-003", "EB05-029"]),
    );
  });
});
