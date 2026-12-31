import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-053 Charlotte Praline", () => {
  test("against nine cards Praline places one hand card on top of Life only once across two attacks", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "EB05-010",
        character: ["EB05-053"],
        life: 2,
        hand: ["EB05-003", "EB05-015"],
      },
      { hand: 9 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const top = south.findInZone("hand", "EB05-015");
    south.attack("EB05-053", north.leader());
    south.chooseTargets(top);
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.handCount).toBe(1);
    south.activateMain(south.leader());
    south.chooseTargets("EB05-053");
    south.attack("EB05-053", north.leader());
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.lifeCount).toBe(3);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    south.chooseCounter();
    expect(south.view().players.south.hand.map((c) => c.instanceId)).toContain(top);
  });

  test("eight opposing cards do not qualify even if damage adds a ninth", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-053"], hand: ["EB05-003"], life: 2 },
      { hand: 8 },
    ).asSouth();
    south.attack("EB05-053", south.opponentLeader());
    expect(south.view().players.north.handCount).toBe(9);
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.handCount).toBe(1);
  });

  test.each([2, 3])(
    "the Trigger pays first, then checks whether %i Life permits playing Praline",
    (remaining) => {
      const engine = OnePieceTestEngine.create(
        {},
        { life: ["EB05-053", ...Array<string>(remaining).fill("EB05-041")], hand: ["EB05-003"] },
      );
      const south = engine.asSouth();
      const north = engine.asNorth();
      const praline = north.findInZone("life", "EB05-053");
      south.attack(south.leader(), north.leader());
      north.chooseCounter();
      north.activateLifeTrigger();
      north.acceptOptional();
      expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("EB05-003");
      expect(north.view().players.north.characters.some((c) => c?.instanceId === praline)).toBe(
        remaining === 2,
      );
      expect(north.view().players.north.trash.some((c) => c.instanceId === praline)).toBe(
        remaining === 3,
      );
    },
  );
  test("declining the Trigger payment keeps the hand card and puts Praline in trash", () => {
    const engine = OnePieceTestEngine.create({}, { life: ["EB05-053"], hand: ["EB05-003"] });
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    north.declineOptional();
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-053");
  });
});
