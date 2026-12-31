import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-023 Osome", () => {
  test("trashes exactly two selected Events before drawing three", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-023", "EB05-008", "EB05-009", "EB05-029", "EB05-003"],
      activeDon: 1,
      deck: ["EB05-015", "EB05-026", "EB05-041", "EB05-032"],
    }).asSouth();
    south.play("EB05-023");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected Event payment");
    expect(pick).toMatchObject({ min: 2, max: 2 });
    const events = ["EB05-008", "EB05-009", "EB05-029"].map((c) => south.findInZone("hand", c));
    expect(pick.candidates.map((c) => c.ref.id)).toEqual(events);
    south.choose("effectCostTrashFromHand", events.slice(1));
    expect(south.view().players.south.trash.map((c) => c.instanceId)).toEqual(
      expect.arrayContaining(events.slice(1)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "EB05-008",
      "EB05-003",
      "EB05-015",
      "EB05-026",
      "EB05-041",
    ]);
  });

  test("one Event and one Character cannot pay the cost", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-023", "EB05-009", "EB05-003"],
      activeDon: 1,
    }).asSouth();
    south.play("EB05-023");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("declining keeps both Events and does not draw", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-023", "EB05-009", "EB05-029"],
      activeDon: 1,
    }).asSouth();
    south.play("EB05-023");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.deckCount).toBe(10);
  });
});
