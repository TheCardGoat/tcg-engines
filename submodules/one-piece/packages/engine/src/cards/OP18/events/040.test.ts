import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-040 Diable Jambe Flambé Shot", () => {
  test("Main can K.O. a rested cost-seven Character but excludes active and cost-eight cards", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-040"], activeDon: 4 },
      {
        character: [
          { cardId: "OP03-122", rested: true },
          { cardId: "EB04-013", rested: true },
          "OP18-003",
        ],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-040");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing K.O. targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP03-122")]);
    south.chooseTargets("OP03-122");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP03-122");
    expect(south.view().players.south.restedDon).toBe(4);
  });
  test("the Life Trigger instead rests a cost-seven opposing Character", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP03-122", "EB04-013"] },
      { life: ["OP18-040"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing rest targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP03-122")]);
    north.chooseTargets("OP03-122");
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.characters[1]?.rested).toBe(false);
  });
});
