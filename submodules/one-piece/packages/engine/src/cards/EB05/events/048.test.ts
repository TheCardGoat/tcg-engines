import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-048 Hedgehog Stinger", () => {
  test("rests one additional DON!! and K.O.s a Baroque Works ally to stop all cost zero Blockers", () => {
    const engine = OnePieceTestEngine.create(
      {
        activeDon: 4,
        hand: ["OP02-117", "OP02-117", "EB05-048"],
        character: ["EB05-045", "OP09-056", "EB05-041"],
        deck: ["EB05-044", "EB05-003", "EB05-032", "EB05-026", "EB05-015"],
      },
      { character: ["ST01-006", "ST02-004", "ST03-008"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    for (const target of ["ST01-006", "ST02-004"]) {
      south.play("OP02-117");
      south.chooseTargets(target);
    }
    south.play("EB05-048");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostKoCharacter").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected eligible K.O. payments");
    const monday = south.findOnField("EB05-045");
    expect(pick.candidates.map((c) => c.ref.id)).toEqual([monday, south.findOnField("OP09-056")]);
    south.choose("effectCostKoCharacter", [monday]);
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.trash.map((c) => c.instanceId)).toContain(monday);
    south.chooseSearch("EB05-044");
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-044");
    south.attack(south.leader(), north.leader());
    const block = north.pendingDecision("battleBlocker").steps[0];
    if (block?.kind !== "selectEntity") throw new Error("Expected a remaining Blocker");
    expect(block.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      "skip",
      north.findOnField("ST03-008"),
    ]);
    north.chooseBlocker("ST03-008");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST03-008");
    south.endTurn();
    north.endTurn();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("ST01-006");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("ST01-006");
  });

  test("an unrelated Character cannot pay the K.O. cost", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 2,
      hand: ["EB05-048"],
      character: ["EB05-041"],
    }).asSouth();
    south.play("EB05-048");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB05-041");
  });

  test("declining keeps the extra DON!! and Character", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 2,
      hand: ["EB05-048"],
      character: ["EB05-044"],
    }).asSouth();
    south.play("EB05-048");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB05-044");
  });

  test("Counter gives the Leader +3000 for one battle without an additional cost", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-015"] },
      { activeDon: 1, hand: ["EB05-048", "EB05-003"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-015", north.leader());
    north.chooseCounter("EB05-048");
    expect(north.view().players.north.leader.power).toBe(8000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
