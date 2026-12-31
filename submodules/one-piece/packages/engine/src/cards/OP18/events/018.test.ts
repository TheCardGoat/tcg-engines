import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-018 Let's Go, Karoo!!", () => {
  test("Main boosts only current Alabasta Characters until the end of the turn", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-003", "OP18-035", "OP18-006"],
      hand: ["OP18-018", "OP18-010"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-018");
    south.play("OP18-010");
    expect(
      south
        .view()
        .players.south.characters.slice(0, 4)
        .map((c) => c?.power),
    ).toEqual([7000, 5000, 5000, 5000]);
    south.endTurn();
    expect(
      south
        .view()
        .players.south.characters.slice(0, 4)
        .map((c) => c?.power),
    ).toEqual([6000, 5000, 4000, 5000]);
  });
  test("the Life Trigger can boost either defender for the rest of the attacking turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      { life: ["OP18-018", "OP18-003"], character: ["OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Trigger targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("OP18-035"),
    ]);
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(7000);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    south.attack("OP18-003", north.leader());
    expect(north.view().players.north.lifeCount).toBe(1);
    south.endTurn();
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
