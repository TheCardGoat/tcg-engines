import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-051 Ahiru", () => {
  test("counts both players' Life cards when resting an opposing Character", () => {
    const engine = OnePieceTestEngine.create(
      { activeDon: 3, hand: ["EB05-051"], life: 2 },
      { life: 3, character: ["EB05-015", "EB01-041"] },
    );
    const south = engine.asSouth();
    south.play("EB05-051");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected cost up to five");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asNorth().findOnField("EB05-015"),
    ]);
    south.chooseTargets("EB05-015");
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
  });

  test("Life Trigger plays the physical Ahiru and uses the reduced Life count for On Play", () => {
    const engine = OnePieceTestEngine.create(
      { life: 3, character: ["EB05-032", "EB05-015"] },
      { life: ["EB05-051", "EB05-041"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const ahiru = north.findInZone("life", "EB05-051");
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    expect(north.view().players.north.characters[0]?.instanceId).toBe(ahiru);
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected cost up to four");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("EB05-032"),
    ]);
    north.chooseTargets("EB05-032");
    expect(north.view().players.south.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.trash).toHaveLength(0);
  });
});
