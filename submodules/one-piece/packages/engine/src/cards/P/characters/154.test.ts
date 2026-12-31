import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("P-154 Monkey.D.Luffy", () => {
  test("pays three more DON!! to play an 8000-power Ace from hand and resolves Ace's On Play", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "OP03-001", hand: ["P-154", "P-153", "OP07-119", "OP18-073"], activeDon: 9 },
      { character: ["OP18-073"] },
    ).asSouth();
    const ace = south.findInZone("hand", "P-153");
    south.play("P-154");
    south.acceptOptional();
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected eligible Ace");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([ace]);
    south.choosePlay(ace);
    south.chooseTargets("OP18-073");
    expect(south.findOnField("P-153")).toBe(ace);
    expect(south.view().players.south.restedDon).toBe(9);
    expect(south.view().players.north.characters[0]?.power).toBe(4000);
  });
  test("the Leader check occurs after paying the extra DON!!", () => {
    const south = OnePieceTestEngine.create({ hand: ["P-154", "P-153"], activeDon: 9 }).asSouth();
    south.play("P-154");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(9);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["P-153"]);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining leaves the three extra DON!! active and Ace in hand", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP03-001",
      hand: ["P-154", "P-153"],
      activeDon: 9,
    }).asSouth();
    south.play("P-154");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(3);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["P-153"]);
  });
});
