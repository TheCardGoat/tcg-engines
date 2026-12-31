import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-056 Nico Olvia", () => {
  test("can discard an executable Trigger without separate Trigger metadata and draw two with Leader Nico Robin", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "EB05-010",
      activeDon: 1,
      hand: ["EB05-056", "OP04-106", "EB05-029", "EB05-003"],
      deck: ["EB05-015", "EB05-041", "EB05-032"],
    }).asSouth();
    south.play("EB05-056");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected Trigger cards");
    const payment = south.findInZone("hand", "OP04-106");
    expect(pick.candidates.map((c) => c.ref.id)).toEqual([
      payment,
      south.findInZone("hand", "EB05-029"),
    ]);
    south.choose("effectCostTrashFromHand", [payment]);
    expect(south.view().players.south.trash[0]?.instanceId).toBe(payment);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([
      "EB05-029",
      "EB05-003",
      "EB05-015",
      "EB05-041",
    ]);
  });

  test("a different Leader can still pay but does not draw", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 1,
      hand: ["EB05-056", "EB05-029"],
    }).asSouth();
    south.play("EB05-056");
    south.acceptOptional();
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-029");
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("declining preserves the Trigger card and draw pile", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "EB05-010",
      activeDon: 1,
      hand: ["EB05-056", "EB05-029"],
    }).asSouth();
    south.play("EB05-056");
    south.declineOptional();
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-029");
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("Life Trigger plays Olvia herself and can activate her On Play", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "EB05-010", life: ["EB05-056"], hand: ["EB05-029"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const olvia = north.findInZone("life", "EB05-056");
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.acceptOptional();
    expect(north.view().players.north.characters[0]?.instanceId).toBe(olvia);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-029");
    expect(north.view().players.north.handCount).toBe(2);
  });
});
