import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-004 Miss.Goldenweek(Marianne)", () => {
  test("returns a friendly cost-two Character On Play and an opposing one On K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-004"], activeDon: 4, character: ["OP18-092"] },
      { hand: ["OP18-115"], activeDon: 2, character: ["OP18-053", "OP18-063"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const own = south.findOnField("OP18-092"),
      other = north.findOnField("OP18-053");
    south.play("ST38-004");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two return targets");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(new Set([own, other]));
    south.chooseTargets(own);
    expect(south.findInZone("hand", "OP18-092")).toBe(own);
    south.endTurn();
    north.play("OP18-115");
    north.chooseTargets("ST38-004");
    south.chooseTargets(other);
    expect(north.findInZone("hand", "OP18-053")).toBe(other);
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-063");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-004"]);
  });
});
