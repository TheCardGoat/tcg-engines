import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-048 Mr.1 & Miss Doublefinger", () => {
  test("On Play includes Former Baroque Works and a cost-five Character, then Rush allows immediate attack", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-048", "OP18-047", "OP18-050", "OP18-046", "OP18-057", "OP18-003"],
      activeDon: 6,
    }).asSouth();
    south.play("OP18-048");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Baroque Works candidates");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP18-047"),
      south.findInZone("hand", "OP18-050"),
    ]);
    south.choosePlay("OP18-050");
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-050");
    expect(south.view().players.south.activeDon).toBe(0);
    south.attack("OP18-048", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
  });
  test("declining the play keeps the hand card and retains Rush", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-048", "OP18-047"],
      activeDon: 6,
    }).asSouth();
    south.play("OP18-048");
    south.chooseNoPlay();
    south.attack("OP18-048", south.opponentLeader());
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.north.lifeCount).toBe(3);
  });
});
