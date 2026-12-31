import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-055 Mr.9 & Ms. Wednesday", () => {
  test("returns only an opposing cost-two or cheaper Character and gains extra power with DON!!", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-055"], character: ["OP18-002"], activeDon: 4 },
      { character: ["OP18-056", "OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = north.findOnField("OP18-056");
    south.play("OP18-055");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing return targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([target]);
    south.chooseTargets(target);
    expect(north.view().players.north.hand[0]?.instanceId).toBe(target);
    expect(south.view().players.south.characters[1]?.power).toBe(4000);
    south.attachDon("OP18-055");
    expect(south.view().players.south.characters[1]?.power).toBe(6000);
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(5000);
  });
  test("choosing no target leaves the opposing field unchanged", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-055"], activeDon: 3 },
      { character: ["OP18-056"] },
    ).asSouth();
    south.play("OP18-055");
    south.chooseNoTargets();
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-056");
    expect(south.view().players.north.handCount).toBe(0);
  });
});
