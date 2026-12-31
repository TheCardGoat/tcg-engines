import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-012 Chaka & Pell", () => {
  test("Rush attacks on the play turn, then one discard redirects only the first attack", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", hand: ["ST37-012", "OP18-014", "ST37-008"], activeDon: 5 },
      { character: ["OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-012");
    south.attack("ST37-012", north.leader());
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "OP18-014")]);
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-014");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    north.attack("OP18-035", south.leader());
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST37-008");
  });
  test("an attack with enough power defeats Chaka & Pell instead of damaging their Leader", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-004"] },
      { leaderCardId: "ST37-001", character: ["ST37-012", "ST37-008"], hand: ["OP18-014"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("ST37-004", north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-014", "ST37-012"]);
    expect(north.view().players.north.lifeCount).toBe(3);
    expect(north.view().players.north.characters[1]?.cardId).toBe("ST37-008");
  });
  test("declining keeps the hand card and allows normal battle damage", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "ST37-001", character: ["ST37-012"], hand: ["OP18-014"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.lifeCount).toBe(2);
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-014");
    expect(north.view().players.north.trash).toHaveLength(0);
  });
  test("paying the cost with a Leader outside Alabasta leaves the original target in place", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["ST37-012"], hand: ["OP18-014"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-014");
    expect(north.view().players.north.lifeCount).toBe(3);
  });
});
