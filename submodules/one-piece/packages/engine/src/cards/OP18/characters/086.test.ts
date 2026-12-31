import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-086 Goldberg", () => {
  test("plays for three and becomes cost fifteen on the field", () => {
    const south = OnePieceTestEngine.create({ hand: ["OP18-086"], activeDon: 3 }).asSouth();
    south.play("OP18-086");
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.view().players.south.characters[0]?.cost).toBe(15);
  });
  test("On K.O. removes a cost-four foe and excludes a cost-five foe", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-086", rested: true }] },
      { character: ["OP18-102", "OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "OP18-086");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-four K.O.");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-102")]);
    south.chooseTargets("OP18-102");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-086"]);
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-102"]);
  });
});
