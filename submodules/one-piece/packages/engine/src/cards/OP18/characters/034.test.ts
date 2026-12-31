import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-034 Franky", () => {
  test("can play a cost-five Straw Hat Stage, then rest an opposing Character before its On Play", () => {
    const engine = OnePieceTestEngine.create(
      {
        hand: ["OP18-034", "OP18-075", "OP03-061", "OP18-030", "OP18-016", "OP18-003"],
        activeDon: 6,
      },
      { character: ["OP18-016", "OP18-029"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-034");
    const choices = south.pendingDecision("effectPlaySelection").steps[0];
    if (choices?.kind !== "selectEntity") throw new Error("Missing Stage or Character choices");
    expect(choices.candidates.map((c) => c.ref.id)).toEqual(
      ["OP18-075", "OP03-061", "OP18-030"].map((id) => south.findInZone("hand", id)),
    );
    south.choosePlay("OP18-075");
    expect(south.view().players.south.stage?.cardId).toBe("OP18-075");
    const targets = south.pendingDecision("effectTargetSelection").steps[0];
    if (targets?.kind !== "selectEntity") throw new Error("Missing rest targets");
    expect(targets.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-016")]);
    south.chooseTargets("OP18-016");
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(7);
  });
  test("a Franky Family Character is playable even with only a cheap Stage, which cannot enable the rest", () => {
    const south = OnePieceTestEngine.create(
      { stage: "EB02-041", hand: ["OP18-034", "OP03-061"], activeDon: 6 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-034");
    south.choosePlay("OP03-061");
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP03-061");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
  });
  test("an existing cost-five Stage enables the rest even after choosing not to play a card", () => {
    const south = OnePieceTestEngine.create(
      { stage: "OP05-040", hand: ["OP18-034", "OP03-061"], activeDon: 6 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-034");
    south.chooseNoPlay();
    south.chooseTargets("OP18-003");
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
  });
});
