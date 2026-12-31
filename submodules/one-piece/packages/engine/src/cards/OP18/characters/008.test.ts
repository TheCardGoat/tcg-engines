import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-008 Chaka", () => {
  test("an Alabasta Leader grants Rush and paying a 5000-power Character grants the draw and Banish", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-001",
        hand: ["OP18-008", "OP18-007", "OP18-006", "OP18-003", "OP18-018"],
        activeDon: 5,
      },
      { life: ["OP18-018"] },
    ).asSouth();
    south.play("OP18-008");
    south.acceptOptional();
    const cost = south.pendingDecision("effectCostTrashFromHand").steps[0];
    if (cost?.kind !== "payCost") throw new Error("Missing hand cost");
    const payment = south.findInZone("hand", "OP18-007");
    expect(cost.candidates.map((c) => c.ref.id)).toEqual([
      payment,
      south.findInZone("hand", "OP18-006"),
    ]);
    south.choose("effectCostTrashFromHand", [payment]);
    expect(south.view().players.south.trash[0]?.instanceId).toBe(payment);
    expect(south.view().players.south.deckCount).toBe(8);
    south.attack("OP18-008", south.opponentLeader());
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
  });
  test("declining leaves the hand and deck intact while Rush still works", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-001", hand: ["OP18-008", "OP18-007"], activeDon: 5 },
      { life: ["OP18-018"] },
    );
    const south = engine.asSouth();
    south.play("OP18-008");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.deckCount).toBe(10);
    south.attack("OP18-008", south.opponentLeader());
    engine.asNorth().declineLifeTrigger();
    expect(south.view().players.north.handCount).toBe(1);
  });
  test("the draw works without an Alabasta Leader but Rush does not", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-008", "OP18-007"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-008");
    south.acceptOptional();
    expect(south.view().players.south.deckCount).toBe(8);
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-008"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
  });
});
