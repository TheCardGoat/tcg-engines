import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-046 Mr.0 & Ms. All Sunday", () => {
  test("draws two before giving each Leader and Character an independent zero to two rested DON!!", () => {
    const south = OnePieceTestEngine.create({
      character: ["OP18-003"],
      hand: ["OP18-046"],
      activeDon: 10,
    }).asSouth();
    south.play("OP18-046");
    expect(south.view().players.south.handCount).toBe(2);
    south.chooseAmount(2, "effectGiveDonEachCount");
    south.chooseAmount(0, "effectGiveDonEachCount");
    south.chooseAmount(1, "effectGiveDonEachCount");
    expect(south.view().players.south).toMatchObject({
      activeDon: 1,
      restedDon: 6,
      leader: { attachedDon: 2 },
    });
    expect(
      south
        .view()
        .players.south.characters.slice(0, 2)
        .map((c) => c?.attachedDon),
    ).toEqual([0, 1]);
  });
  test("paying one hand card sets the Baroque Works Leader's base power for the entire opposing turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      { leaderCardId: "OP18-041", character: ["OP18-046"], hand: ["OP18-035"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-035");
    expect(north.view().players.north.leader.power).toBe(7000);
    south.attack("OP18-003", north.leader());
    expect(north.view().players.north.lifeCount).toBe(5);
    south.endTurn();
    expect(north.view().players.north.leader.power).toBe(5000);
  });
  test("declining keeps the hand card and allows normal battle damage", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP18-041", character: ["OP18-046"], hand: ["OP18-014"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.hand[0]?.cardId).toBe("OP18-014");
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(4);
  });
  test("paying with an unrelated Leader does not change its base power", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["OP18-046"], hand: ["OP18-035"] });
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-035");
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(3);
  });
});
