import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-001 Mr.0(Crocodile)", () => {
  test("trashes one hand card before drawing on attack", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      hand: ["ST38-002", "ST38-014"],
      deck: ["ST38-013", "ST38-004"],
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "ST38-014")]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-014"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-002", "ST38-013"]);
  });
  test("an empty hand cannot pay to draw on attack", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      hand: [],
      deck: 5,
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.deckCount).toBe(5);
  });
  test("declining the attack payment leaves hand and deck intact", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      hand: ["ST38-002"],
      deck: 5,
    }).asSouth();
    south.attack(south.leader(), south.opponentLeader());
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-002"]);
    expect(south.view().players.south.deckCount).toBe(5);
  });
  test("pays with only base-cost-three or higher Baroque Works Characters and draws before their On K.O.", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      character: ["ST38-007", "OP02-064", "OP18-053", "OP18-073"],
      hand: 4,
      deck: ["ST38-014", "ST38-002", "ST38-013"],
    }).asSouth();
    const drophy = south.findOnField("ST38-007");
    south.activateMain("ST38-001");
    south.acceptOptional();
    const step = south.pendingDecision("effectCostKoCharacter").steps[0];
    if (step?.kind !== "payCost") throw new Error("Expected eligible Baroque Works payment");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([drophy, south.findOnField("OP02-064")]);
    south.choose("effectCostKoCharacter", [drophy]);
    expect(south.findInZone("trash", "ST38-007")).toBe(drophy);
    expect(south.view().players.south.handCount).toBe(5);
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("ST38-014");
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.leader(),
      trigger: "activateMain",
    });
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP02-064");
  });
  test("declining the Character payment preserves the once-per-turn activation", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "ST38-001",
      character: ["ST38-002"],
    }).asSouth();
    south.activateMain("ST38-001");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.cardId).toBe("ST38-002");
    expect(south.view().players.south.handCount).toBe(0);
    south.activateMain("ST38-001");
    south.acceptOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-002"]);
  });
});
