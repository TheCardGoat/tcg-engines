import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-100 Kalifa", () => {
  test("draws before choosing a CP card and can put the card just drawn face-up at the bottom of Life", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-100", "OP18-073"],
      activeDon: 6,
      life: 2,
      deck: ["OP18-115", "OP18-062", "OP18-090"],
    });
    const south = engine.asSouth();
    const event = south.findInZone("deck", "OP18-115");
    south.play("OP18-100");
    expect(south.findInZone("hand", "OP18-115")).toBe(event);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected drawn CP card");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([event]);
    south.chooseTargets(event);
    south.chooseOption("effectLifePosition", "bottom");
    expect(engine.asNorth().view().players.south.life.at(-1)).toMatchObject({
      instanceId: event,
      cardId: "OP18-115",
      hidden: false,
    });
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
  });
  test("a CP Leader enables both the draw and the opposing Leader or Character rest", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", life: ["OP18-100", "OP18-073"], deck: ["OP18-090", "OP18-062"] },
      { character: ["OP18-073", "OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack("OP18-073", south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-090"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected opposing field choice");
    expect(step.candidates.map((c) => c.ref.id)).toContain(north.findOnField("OP18-062"));
    south.chooseTargets(north.leader());
    expect(north.view().players.north.leader.rested).toBe(true);
    expect(north.view().players.north.characters[1]?.rested).toBe(false);
  });
  test("a non-CP Leader gets neither part of the Trigger", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-100", "OP18-073"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack("OP18-073", south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.handCount).toBe(0);
    expect(north.view().players.north.leader.rested).toBe(false);
    expect(south.hasPendingChoice()).toBe(false);
  });
});
