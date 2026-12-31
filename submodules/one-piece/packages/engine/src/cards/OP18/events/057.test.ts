import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-057 Atomic Dicer", () => {
  test("Main pays three extra DON!! and can return a Character of either player up to cost five", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4, character: ["OP18-003"] },
      { character: ["OP18-032", "OP18-016"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-057");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(4);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing return targets");
    const target = north.findOnField("OP18-032");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP18-003"), target]);
    south.chooseTargets(target);
    expect(north.view().players.north.hand[0]?.instanceId).toBe(target);
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP18-016");
  });
  test("declining Main preserves the three optional DON!! and the opposing Character", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-057"], activeDon: 4 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-057");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(3);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-003");
  });
  test("Counter gives 3000 power for one battle without the Main cost", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-016"] },
      { hand: ["OP18-057", "OP18-003"], activeDon: 1 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-016", north.leader());
    north.chooseCounter("OP18-057");
    expect(north.view().players.north.leader.power).toBe(8000);
    expect(north.view().players.north.restedDon).toBe(1);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
