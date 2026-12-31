import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-079 Spandam", () => {
  test("rests two DON!! and Spandam, then trashes a CP card and places the top deck card on Life", () => {
    const engine = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      activeDon: 2,
      hand: ["OP18-062", "OP18-102", "OP18-115"],
      deck: ["OP18-090", "OP18-073", "OP18-067"],
      life: 2,
    });
    const south = engine.asSouth();
    south.activateMain("OP18-079");
    south.acceptOptional();
    const step = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (step?.kind !== "payCost") throw new Error("Expected CP payment");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP18-102"),
      south.findInZone("hand", "OP18-115"),
    ]);
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-102")]);
    expect(south.view().players.south.leader.rested).toBe(true);
    expect(south.view().players.south.restedDon).toBe(2);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-102"]);
    south.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(south.view().players.south.lifeCount).toBe(3);
    south.endTurn();
    const north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseCounter();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-090");
  });
  test("declining leaves all three resources unchanged", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      activeDon: 2,
      hand: ["OP18-102"],
      life: 2,
    }).asSouth();
    south.activateMain("OP18-079");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(2);
    expect(south.view().players.south.leader.rested).toBe(false);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-102"]);
    expect(south.view().players.south.lifeCount).toBe(2);
  });
  test("an unrelated hand card cannot fund the activation", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      activeDon: 2,
      hand: ["OP18-073"],
    }).asSouth();
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.leader(),
      trigger: "activateMain",
    });
    expect(south.view().players.south.activeDon).toBe(2);
  });
});
