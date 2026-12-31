import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-115 Ten Finger Pistol", () => {
  test("Main only K.O.s a cost-five or cheaper opposing Character", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-115"], activeDon: 4, character: ["OP18-067"] },
      { character: ["OP18-073", "OP18-100"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-115");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-five target");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-073")]);
    south.chooseTargets("OP18-073");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
  });
  test("the CP Life Trigger draws and puts a Character costing up to seven on the bottom", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-115", "OP18-090"],
        character: ["OP18-073"],
        deck: ["OP18-067", "OP18-090", "OP18-073"],
      },
      { character: ["OP18-098", "OP18-062"], deck: ["OP18-090", "OP18-067"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = north.findOnField("OP18-098");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-seven choice");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([target, south.findOnField("OP18-073")]),
    );
    south.chooseTargets(target);
    expect(north.findInZone("deck", "OP18-098")).toBe(target);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.hand.at(-1)?.cardId).toBe("OP18-090");
  });
  test("without CP neither Trigger action resolves", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-115", "OP18-090"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(0);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-073");
  });
});
