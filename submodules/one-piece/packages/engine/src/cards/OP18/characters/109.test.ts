import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-109 Fukurou", () => {
  test("blocks a Leader attack and is K.O.'d in place of Life damage", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-109"], life: 3 },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-109");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-109"]);
  });
  test.each(["0", "1"] as const)(
    "the CP Life Trigger's branch %s applies only through cost six",
    (option) => {
      const engine = OnePieceTestEngine.create(
        { leaderCardId: "OP18-079", life: ["OP18-109", "OP18-090"] },
        { character: ["OP18-100", "OP18-098"] },
        { activeSeat: "north" },
      );
      const south = engine.asSouth(),
        north = engine.asNorth();
      north.attack(north.leader(), south.leader());
      south.activateLifeTrigger();
      south.chooseOption("effectActionChoice", option);
      const step = south.pendingDecision("effectTargetSelection").steps[0];
      if (step?.kind !== "selectEntity") throw new Error("Expected cost-six Character");
      expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-100")]);
      south.chooseTargets("OP18-100");
      if (option === "0")
        expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-100"]);
      else expect(north.view().players.north.characters[0]?.rested).toBe(true);
      expect(north.view().players.north.characters[1]?.rested).toBe(false);
    },
  );
  test("a Leader without CP cannot choose either branch", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-109", "OP18-090"] },
      { character: ["OP18-100"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.characters[0]).toMatchObject({
      cardId: "OP18-100",
      rested: false,
    });
  });
});
