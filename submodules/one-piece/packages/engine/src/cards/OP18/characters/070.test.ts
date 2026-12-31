import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-070 Tom", () => {
  test("returns DON!! and discards a Stage before recovering it and one other Stage", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-070", "OP18-075", "OP18-062"],
      activeDon: 2,
      trash: ["OP18-076", "OP18-073", "OP18-077"],
    }).asSouth();
    const stage = south.findInZone("hand", "OP18-075");
    south.play("OP18-070");
    south.choose("effectCostReturnDon", ["rested-don:0"]);
    south.choose("effectCostTrashFromHand", [stage]);
    expect(south.view().players.south.restedDon).toBe(0);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Stage recovery");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("trash", "OP18-076"),
      south.findInZone("trash", "OP18-077"),
      stage,
    ]);
    expect(step).toMatchObject({ min: 0, max: 2 });
    south.chooseTargets(stage, "OP18-077");
    expect(south.findInZone("hand", "OP18-075")).toBe(stage);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-076", "OP18-073"]);
  });
  test("declining pays neither cost and recovers no Stage", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-070", "OP18-062"],
      activeDon: 1,
      trash: ["OP18-076"],
    }).asSouth();
    south.play("OP18-070");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-076"]);
  });
});
