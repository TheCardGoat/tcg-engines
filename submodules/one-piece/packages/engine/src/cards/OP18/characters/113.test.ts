import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-113 Rob Lucci", () => {
  test("trashes the top opposing Life card on play and again on K.O. without activating Triggers", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-113"], activeDon: 8 },
      { life: ["OP18-094", "OP18-095", "OP18-067"], hand: ["EB01-039"], activeDon: 3 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-113");
    south.chooseAmount(1, "effectRemoveFromLifeCount");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-094"]);
    south.endTurn();
    north.play("EB01-039");
    north.chooseTargets("OP18-113");
    south.chooseAmount(1, "effectRemoveFromLifeCount");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("OP18-095");
    expect(north.view().players.north.lifeCount).toBe(1);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-113"]);
  });
  test("the Life Trigger draws and puts a cost-eight Character under its owner's deck", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-113", "OP18-073"],
        character: ["OP18-067"],
        deck: ["OP18-090", "OP18-073", "OP18-065"],
      },
      { character: ["OP18-062", "OP18-081"], deck: ["OP18-090", "OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = north.findOnField("OP18-062");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-090"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-eight targets");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([south.findOnField("OP18-067"), target]),
    );
    south.chooseTargets(target);
    expect(north.findInZone("deck", "OP18-062")).toBe(target);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.hand.at(-1)?.cardId).toBe("OP18-090");
  });
  test("without CP neither Trigger action resolves", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-113", "OP18-073"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(0);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-062");
  });
});
