import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-002 Igaram", () => {
  test("pays with an Alabasta Event or Character and draws two cards", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-002", "OP18-003", "OP18-018", "OP18-035"],
      activeDon: 1,
    }).asSouth();
    south.play("OP18-002");
    south.acceptOptional();
    const payment = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (payment?.kind !== "payCost") throw new Error("Missing hand cost");
    const event = south.findInZone("hand", "OP18-018");
    expect(payment.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP18-003"),
      event,
    ]);
    south.choose("effectCostTrashFromHand", [event]);
    expect(south.view().players.south.trash[0]?.instanceId).toBe(event);
    expect(south.view().players.south.handCount).toBe(4);
    expect(south.view().players.south.deckCount).toBe(8);
  });
  test("declining keeps the Alabasta card and the top of the deck", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-002", "OP18-003"],
      activeDon: 1,
    }).asSouth();
    south.play("OP18-002");
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-003"]);
    expect(south.view().players.south.deckCount).toBe(10);
  });
});
