import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-116 Iron Body Empty Tree", () => {
  test("the zero-cost Counter discards a hand card and adds 3000 power for this battle only", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-116", "OP18-065", "OP18-067"], life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-116");
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-065")]);
    south.chooseTargets(south.leader());
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-116", "OP18-065"]);
    expect(south.view().players.south.leader.power).toBe(8000);
    south.chooseCounter();
    expect(south.view().players.south.leader.power).toBe(5000);
    expect(south.view().players.south.lifeCount).toBe(3);
  });
  test("declining the Counter payment keeps the hand card and allows the damage", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-116", "OP18-065"], life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-116");
    south.declineOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-116"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toContain("OP18-065");
    expect(south.view().players.south.lifeCount).toBe(2);
  });
  test("the CP Life Trigger rests an opposing Character only", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", life: ["OP18-116", "OP18-090"], character: ["OP18-073"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected opposing Character");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-062")]);
    south.chooseTargets("OP18-062");
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
  });
  test("without CP the Trigger cannot rest a Character", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-116", "OP18-090"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
  });
});
