import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-085 Cerberus", () => {
  test("returns Cerberus and its attached DON!! to give a newly played Saint Shamrock Rush", () => {
    const south = OnePieceTestEngine.create(
      {
        character: [{ cardId: "OP18-085", attachedDon: 1 }, "OP18-073"],
        hand: ["OP18-119"],
        activeDon: 8,
      },
      { life: 3 },
    ).asSouth();
    const cerberus = south.findOnField("OP18-085");
    south.play("OP18-119");
    south.activateMain("OP18-085");
    south.chooseOption("effectActionChoice", "0");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Saint Shamrock target");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP18-119")]);
    south.chooseTargets("OP18-119");
    expect(south.findInZone("hand", "OP18-085")).toBe(cerberus);
    expect(south.view().players.south.hand[0]?.attachedDon).toBe(0);
    expect(south.view().players.south.restedDon).toBe(9);
    south.attack("OP18-119", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("Banish trashes the damaged Life card without opening its Trigger", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-085", "OP18-119"] },
      { life: ["OP18-094", "OP18-090"] },
    ).asSouth();
    south.activateMain("OP18-085");
    south.chooseOption("effectActionChoice", "1");
    south.chooseTargets("OP18-119");
    south.attack("OP18-119", south.opponentLeader());
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-094"]);
    expect(south.view().players.north.handCount).toBe(0);
    expect(south.view().battle).toBeNull();
  });
  test("Unblockable bypasses the opposing Blocker", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-085", "OP18-119"] },
      { character: ["OP18-112"], life: 3 },
    ).asSouth();
    south.activateMain("OP18-085");
    south.chooseOption("effectActionChoice", "2");
    south.chooseTargets("OP18-119");
    south.attack("OP18-119", south.opponentLeader());
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("declining keeps Cerberus in play and allows an ordinary block", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-085", "OP18-119"] },
      { character: ["OP18-112"], life: 3 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.activateMain("OP18-085");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-085");
    south.attack("OP18-119", north.leader());
    north.chooseBlocker("OP18-112");
    expect(north.view().players.north.lifeCount).toBe(3);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-112"]);
  });
});
