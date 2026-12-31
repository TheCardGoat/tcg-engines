import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-068 Senor Pink", () => {
  test("pays one DON!! to prevent a cost-seven Character from resting until the end of the next opposing turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-068"], activeDon: 8 },
      { character: ["OP18-098", "OP18-062"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-068");
    south.acceptOptional();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-seven choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-098")]);
    south.chooseTargets("OP18-098");
    expect(south.view().players.south.restedDon).toBe(7);
    south.endTurn();
    north.expectFailure({
      type: "declareAttack",
      attackerId: north.findOnField("OP18-098"),
      targetId: south.leader(),
    });
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
    north.endTurn();
    south.endTurn();
    north.attack("OP18-098", south.leader());
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
  });
  test("declining On Play lets the target attack", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-068"], activeDon: 8 },
      { character: ["OP18-098"] },
    );
    const south = engine.asSouth();
    south.play("OP18-068");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(8);
    south.endTurn();
    engine.asNorth().attack("OP18-098", south.leader());
    expect(south.view().players.north.characters[0]?.rested).toBe(true);
  });
  test("a battle replacement spends the same once-per-turn use as an effect replacement", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-068", rested: true }], activeDon: 2 },
      { character: ["OP18-062"], hand: ["EB01-059"], activeDon: 6, life: 1 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const pink = south.findOnField("OP18-068");
    north.attack("OP18-062", pink);
    south.chooseOption("battleKoReplacement", "yes");
    south.choose("effectReturnDon", ["active-don:0"]);
    expect(south.findOnField("OP18-068")).toBe(pink);
    expect(south.view().players.south.activeDon).toBe(1);
    north.play("EB01-059");
    north.chooseTargets(pink);
    expect(south.findInZone("trash", "OP18-068")).toBe(pink);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("returns one DON!! in place of an effect K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-068"], restedDon: 1 },
      { hand: ["EB01-059"], activeDon: 6, life: 1 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("EB01-059");
    north.chooseTargets("OP18-068");
    south.acceptKoReplacement();
    expect(south.view().players.south.restedDon).toBe(0);
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-068");
  });
});
