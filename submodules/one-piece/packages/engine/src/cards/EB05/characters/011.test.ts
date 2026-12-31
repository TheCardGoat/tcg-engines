import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-011 Otohime", () => {
  test("turns Shirahoshi's top Life face-down before resting a cost 5 Character", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP11-022",
        hand: ["EB05-011"],
        activeDon: 1,
        life: [{ cardId: "EB05-003", faceUp: true, publicKnowledge: true }],
      },
      { character: ["EB05-015", "EB01-041"] },
    );
    const south = engine.asSouth();
    expect(engine.asNorth().view().players.south.life[0]?.cardId).toBe("EB05-003");
    south.play("EB05-011");
    south.acceptOptional();
    expect(engine.asNorth().view().players.south.life[0]?.hidden).toBe(true);
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected cost-limited rest choice");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asNorth().findOnField("EB05-015"),
    ]);
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
  });

  test("FAQ — cannot pay with face-down top Life even if another Life card is face-up", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP11-022",
        hand: ["EB05-011"],
        activeDon: 1,
        life: ["EB05-003", { cardId: "EB05-041", faceUp: true, publicKnowledge: true }],
      },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-011");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.life[1]?.cardId).toBe("EB05-041");
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
  });

  test("a different Leader cannot pay even with face-up Life", () => {
    const south = OnePieceTestEngine.create(
      {
        hand: ["EB05-011"],
        activeDon: 1,
        life: [{ cardId: "EB05-003", faceUp: true, publicKnowledge: true }],
      },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-011");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.life[0]?.hidden).toBe(false);
  });

  test("declining keeps the top Life card face-up and the target active", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP11-022",
        hand: ["EB05-011"],
        activeDon: 1,
        life: [{ cardId: "EB05-003", faceUp: true, publicKnowledge: true }],
      },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-011");
    south.declineOptional();
    expect(south.view().players.south.life[0]?.hidden).toBe(false);
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
  });
});
