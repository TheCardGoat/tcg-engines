import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-107 Nero", () => {
  test("blocks a Leader attack and is K.O.'d in place of Life damage", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-107"], life: 3 },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-107");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-107"]);
  });
  test("the Life Trigger can return either player's cost-five Character to the bottom of its owner's deck", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", life: ["OP18-107", "OP18-090"], character: ["OP18-073"] },
      { character: ["OP18-066", "OP18-100"], deck: ["OP18-090", "OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = north.findOnField("OP18-066");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-five choice");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([target, south.findOnField("OP18-073")]),
    );
    south.chooseTargets(target);
    expect(north.findInZone("deck", "OP18-066")).toBe(target);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.hand.at(-1)?.cardId).toBe("OP18-090");
  });
  test("no CP Leader means no return", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-107", "OP18-090"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-073");
    expect(south.hasPendingChoice()).toBe(false);
  });
});
