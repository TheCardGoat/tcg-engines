import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-067 Charlotte Smoothie", () => {
  test("selects just a Big Mom Pirates card as payment, then draws two", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-067", "OP17-107", "OP17-108", "OP18-073"],
      activeDon: 1,
      deck: ["OP18-090", "OP18-062", "OP18-102"],
    }).asSouth();
    south.play("OP18-067");
    south.acceptOptional();
    const step = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (step?.kind !== "payCost") throw new Error("Expected Big Mom Pirates payment");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP17-107"),
      south.findInZone("hand", "OP17-108"),
    ]);
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP17-108")]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP17-108"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "OP17-107",
      "OP18-073",
      "OP18-090",
      "OP18-062",
    ]);
  });
  test("declining keeps the hand card and draws nothing", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-067", "OP17-107"],
      activeDon: 1,
      deck: 6,
    }).asSouth();
    south.play("OP18-067");
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP17-107"]);
    expect(south.view().players.south.deckCount).toBe(6);
  });
});
