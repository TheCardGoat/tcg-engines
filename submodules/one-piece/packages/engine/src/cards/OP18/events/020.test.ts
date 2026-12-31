import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-020 Stop Fighting!!!", () => {
  test("Vivi adds all Life to hand, then reduces every opposing attacker for the turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003", "OP18-035"] },
      {
        leaderCardId: "OP04-001",
        hand: ["OP18-020"],
        activeDon: 1,
        life: ["OP18-018", "OP18-019", "OP18-038"],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("OP18-020");
    north.acceptOptional();
    expect(north.view().players.north.lifeCount).toBe(0);
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual([
      "OP18-018",
      "OP18-019",
      "OP18-038",
    ]);
    expect(north.view().players.south.leader.power).toBe(0);
    expect(
      north
        .view()
        .players.south.characters.slice(0, 2)
        .map((c) => c?.power),
    ).toEqual([1000, 0]);
    south.attack("OP18-003", north.leader());
    expect(north.view().winner).toBeNull();
    south.endTurn();
    expect(north.view().players.south.leader.power).toBe(5000);
    expect(north.view().players.south.characters[0]?.power).toBe(6000);
  });
  test("the Leader name is checked after payment", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP13-013"] },
      { hand: ["OP18-020"], activeDon: 1, life: ["OP18-018"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP13-013", north.leader());
    north.chooseCounter("OP18-020");
    north.acceptOptional();
    expect(north.view().players.north.lifeCount).toBe(0);
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-018");
    expect(north.view().players.south.leader.power).toBe(5000);
  });
  test("declining the cost preserves Life and the opponent's power", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP13-013"] },
      { leaderCardId: "OP04-001", hand: ["OP18-020"], activeDon: 1, life: 2 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP13-013", north.leader());
    north.chooseCounter("OP18-020");
    north.declineOptional();
    expect(north.view().players.north.lifeCount).toBe(2);
    expect(north.view().players.north.handCount).toBe(0);
    expect(north.view().players.south.leader.power).toBe(5000);
  });
  test("at zero Life the cost cannot be paid and the attack still deals damage", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP04-001", hand: ["OP18-020"], activeDon: 1, life: 0 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.chooseCounter("OP18-020");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.south.leader.power).toBe(5000);
    expect(north.view().winner).toBe("south");
  });
});
