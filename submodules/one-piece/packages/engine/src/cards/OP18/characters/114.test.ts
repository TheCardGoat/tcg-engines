import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-114 Wanze", () => {
  test("privately orders all Life cards, keeping their face states and changing the next damage card", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-114"],
      activeDon: 3,
      life: ["OP18-067", { cardId: "OP18-102", faceUp: true, publicKnowledge: true }, "OP18-090"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const life = ["OP18-067", "OP18-102", "OP18-090"].map((c) => south.findInZone("life", c));
    south.play("OP18-114");
    const step = south.pendingDecision("effectRearrangeLifeOrder").steps[0];
    if (step?.kind !== "orderItems") throw new Error("Expected Life ordering");
    expect(step.candidates.map((c) => c.ref.id)).toEqual(life);
    expect(north.view().decisions).toEqual([]);
    expect(north.view().players.south.life.map((c) => c.cardId)).toEqual([null, "OP18-102", null]);
    south.orderCards("effectRearrangeLifeOrder", [life[2]!, life[0]!, life[1]!]);
    expect(north.view().players.south.life.map((c) => c.cardId)).toEqual([null, null, "OP18-102"]);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    expect(south.findInZone("hand", "OP18-090")).toBe(life[2]);
  });
  test("the CP Life Trigger returns a friendly cost-five Character and excludes a cost-six Character", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-114", "OP18-090"],
        character: ["OP18-073"],
        deck: ["OP18-062", "OP18-067"],
      },
      { character: ["OP18-066", "OP18-100"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = south.findOnField("OP18-073");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-five choice");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([target, north.findOnField("OP18-066")]),
    );
    south.chooseTargets(target);
    expect(south.findInZone("deck", "OP18-073")).toBe(target);
    north.endTurn();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
  });
  test("a Leader without CP cannot return a Character", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-114", "OP18-090"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-073");
  });
});
