import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-003 Sanji", () => {
  test("an Alabasta Leader enables the K.O. using base power despite a current bonus", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", hand: ["ST37-003"], activeDon: 2 },
      { character: [{ cardId: "ST37-008", attachedDon: 1 }, "OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    expect(north.view().players.north.characters[0]?.power).toBe(5000);
    south.play("ST37-003");
    const choice = south.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing base-power targets");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("ST37-008")]);
    south.chooseTargets("ST37-008");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-008");
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-035");
  });
  test("a Straw Hat Crew Leader without Alabasta cannot enable the K.O.", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST37-003"], activeDon: 2 },
      { character: ["ST37-008"] },
    ).asSouth();
    south.play("ST37-003");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("ST37-008");
  });
});
