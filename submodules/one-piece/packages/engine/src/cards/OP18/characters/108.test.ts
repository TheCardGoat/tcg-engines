import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-108 Funkfreed", () => {
  test("discards a card with CP in its type to draw two", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-108", "OP18-102", "OP18-114", "OP18-073"],
      activeDon: 1,
      deck: ["OP18-090", "OP18-067", "OP18-062"],
    }).asSouth();
    south.play("OP18-108");
    south.acceptOptional();
    const step = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (step?.kind !== "payCost") throw new Error("Expected CP payment");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP18-102"),
      south.findInZone("hand", "OP18-114"),
    ]);
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-114")]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-114"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "OP18-102",
      "OP18-073",
      "OP18-090",
      "OP18-067",
    ]);
  });
  test("declining the discard leaves the hand unchanged", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-108", "OP18-102"],
      activeDon: 1,
      deck: 6,
    }).asSouth();
    south.play("OP18-108");
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-102"]);
    expect(south.view().players.south.deckCount).toBe(6);
  });
  test("rests to give one Spandam, Leader or Character, 1000 power this turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      character: ["OP18-108", "OP18-105", "OP18-073"],
    }).asSouth();
    south.activateMain("OP18-108");
    south.acceptOptional();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Spandam targets");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([south.leader(), south.findOnField("OP18-105")]),
    );
    south.chooseTargets(south.leader());
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    expect(south.view().players.south.leader.power).toBe(6000);
    expect(south.view().players.south.characters[1]?.power).toBe(1000);
    south.endTurn();
    expect(south.view().players.south.leader.power).toBe(5000);
  });
  test("declining to rest preserves Funkfreed and gives no power", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-079",
      character: ["OP18-108"],
    }).asSouth();
    south.activateMain("OP18-108");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(south.view().players.south.leader.power).toBe(5000);
  });
});
