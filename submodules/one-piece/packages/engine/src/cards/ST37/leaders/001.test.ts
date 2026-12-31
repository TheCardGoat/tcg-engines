import { validateDeckForFormat } from "@tcg/op-cards";
import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-001 Monkey.D.Luffy", () => {
  test("a full Alabasta deck can include multiple types but cannot include one off-type card", () => {
    const main = Array.from({ length: 13 }, (_, i) => ({
      cardId: "ST37-" + String(i + 2).padStart(3, "0"),
      quantity: i === 12 ? 2 : 4,
    }));
    const deck = [
      { cardId: "ST37-001", quantity: 1 },
      { cardId: "DON-001", quantity: 10 },
      ...main,
    ];
    expect(validateDeckForFormat("standard", deck).valid).toBe(true);
    const changed = deck.map((entry) =>
      entry.cardId === "ST37-004" ? { ...entry, quantity: 3 } : entry,
    );
    const invalid = validateDeckForFormat("standard", [
      ...changed,
      { cardId: "OP13-013", quantity: 1 },
    ]);
    expect(invalid.valid).toBe(false);
    expect(invalid.rules.filter((rule) => !rule.passed).map((rule) => rule.kind)).toEqual([
      "leader-restrictions",
    ]);
  });
  test("attacking draws two immediately and waits until turn end to trim the hand to seven", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST37-001",
      hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005", "ST37-006", "ST37-007", "ST37-008"],
      deck: ["ST37-009", "ST37-010", "ST37-011"],
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    expect(south.view().players.south.handCount).toBe(9);
    expect(south.view().players.south.trash).toHaveLength(0);
    south.endTurn();
    expect(south.pendingDecision("effectTrashFromHandSelection").steps[0]).toMatchObject({
      kind: "selectEntity",
      min: 2,
      max: 2,
    });
    south.trashFromHand("ST37-009", "ST37-003");
    expect(south.view().players.south.handCount).toBe(7);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST37-009", "ST37-003"]);
    expect(south.view().activeSeat).toBe("north");
  });
  test("playing down to seven before the end of the turn avoids the delayed discard", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST37-001",
      hand: ["ST37-002", "ST37-003", "ST37-004", "ST37-005", "ST37-006", "ST37-007"],
      deck: ["ST37-009", "ST37-010", "ST37-011"],
      activeDon: 1,
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    expect(south.view().players.south.handCount).toBe(8);
    south.play("ST37-005");
    south.endTurn();
    expect(south.view().activeSeat).toBe("north");
    expect(south.view().players.south.handCount).toBe(7);
    expect(south.view().players.south.trash).toHaveLength(0);
  });
});
