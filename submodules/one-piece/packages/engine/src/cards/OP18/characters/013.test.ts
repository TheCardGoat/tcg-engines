import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-013 Pell", () => {
  test("pays a Character of up to 5000 power, draws two and trashes by base power before attacking", () => {
    const south = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-001",
        hand: ["OP18-013", "OP18-007", "OP18-006", "OP18-003", "OP18-018"],
        activeDon: 5,
      },
      {
        leaderCardId: "OP18-001",
        character: [{ cardId: "OP18-051", attachedDon: 1 }, "OP18-006", "OP18-043"],
      },
    ).asSouth();
    south.play("OP18-013");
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
    expect(south.view().players.north.characters[0]?.power).toBe(4000);
    const target = south.pendingDecision("effectTargetSelection").steps[0];
    if (target?.kind !== "selectEntity") throw new Error("Missing trash target");
    expect(target.candidates.map((c) => c.ref.id)).toEqual([
      south.view().players.north.characters[0]?.instanceId,
    ]);
    south.chooseTargets("OP18-051");
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-051");
    south.attack("OP18-013", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
  });
  test("declining keeps the hand, deck and opposing field intact, and a different Leader gives no Rush", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-013", "OP18-007"], activeDon: 5 },
      { character: ["OP18-002"] },
    ).asSouth();
    south.play("OP18-013");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.deckCount).toBe(10);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-002");
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP18-013"),
        targetId: south.opponentLeader(),
      }).reason,
    ).toBe("The selected attacker cannot attack.");
  });
});
