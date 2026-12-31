import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-037 Yokozuna", () => {
  test("blocking and losing the battle exposes opposing Leader, Character, Stage and DON!! in one choice", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"], stage: "OP05-040", activeDon: 1 },
      { character: ["OP18-037"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("OP18-037");
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-037");
    const step = north.pendingDecision("effectMixedRestSelection").steps[0];
    if (step?.kind !== "payCost") throw new Error("Missing field or DON!! choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-003"),
      south.findInZone("stage", "OP05-040"),
      "active-don:south:0",
    ]);
    north.choose("effectMixedRestSelection", ["active-don:south:0"]);
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.view().players.south.stage?.rested).toBe(false);
  });
  test("choosing an opposing Stage after effect K.O. leaves the DON!! active", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-040"], stage: "OP05-040", activeDon: 5 },
      { character: [{ cardId: "OP18-037", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-040");
    south.chooseTargets("OP18-037");
    north.choose("effectMixedRestSelection", [south.findInZone("stage", "OP05-040")]);
    expect(south.view().players.south.stage?.rested).toBe(true);
    expect(south.view().players.south.activeDon).toBe(1);
  });
});
