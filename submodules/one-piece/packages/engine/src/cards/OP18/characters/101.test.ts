import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-101 Kumadori", () => {
  test("On K.O. adds one CP card from hand face-up to the top of Life", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-101"], hand: ["OP18-114", "OP18-073"], life: 2 },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const wanze = south.findInZone("hand", "OP18-114");
    north.play("OP18-115");
    north.chooseTargets("OP18-101");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected CP hand selection");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([wanze]);
    south.chooseTargets(wanze);
    south.chooseOption("effectLifePosition", "top");
    expect(north.view().players.south.life[0]).toMatchObject({
      instanceId: wanze,
      cardId: "OP18-114",
      hidden: false,
    });
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
  });
  test.each(["0", "1"] as const)(
    "the CP Life Trigger's branch %s applies only through cost six",
    (option) => {
      const engine = OnePieceTestEngine.create(
        { leaderCardId: "OP18-079", life: ["OP18-101", "OP18-090"] },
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
      { life: ["OP18-101", "OP18-090"] },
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
