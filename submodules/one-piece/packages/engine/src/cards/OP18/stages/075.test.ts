import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-075 Thousand Sunny", () => {
  test("draws before adding rested DON!! and can pay two to ready a 7000-power Straw Hat", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-075"],
      deck: ["OP18-062", "OP18-073"],
      activeDon: 5,
      donDeckCount: 5,
      character: [
        { cardId: "OP18-034", rested: true },
        { cardId: "OP18-090", rested: true },
        { cardId: "OP18-073", rested: true },
      ],
    }).asSouth();
    south.play("OP18-075");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(6);
    south.activateMain("OP18-075");
    south.acceptOptional();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected eligible Straw Hats");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP18-034")]);
    south.chooseTargets("OP18-034");
    expect(south.view().players.south.stage?.rested).toBe(true);
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
  });
  test("declining keeps both DON!! and leaves the Stage active", () => {
    const south = OnePieceTestEngine.create({
      stage: "OP18-075",
      activeDon: 2,
      character: [{ cardId: "OP18-034", rested: true }],
    }).asSouth();
    south.activateMain("OP18-075");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(2);
    expect(south.view().players.south.stage?.rested).toBe(false);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
});
