import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-055 Nami", () => {
  test("with a Wisdom Leader, adds the top deck card on top of Life on the controller's turn", () => {
    const engine = OnePieceTestEngine.create({
      leaderCardId: "EB05-010",
      hand: ["EB05-055"],
      activeDon: 5,
      life: 2,
      deck: ["EB05-041", "EB05-015", "EB05-032"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const top = south.findInZone("deck", "EB05-041");
    south.play("EB05-055");
    south.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.deckCount).toBe(2);
    south.endTurn();
    north.attack(north.leader(), south.leader());
    expect(south.view().players.south.hand[0]?.instanceId).toBe(top);
  });

  test("a Leader without Wisdom cannot add Life", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-055"],
      activeDon: 5,
      life: 2,
    }).asSouth();
    south.play("EB05-055");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.lifeCount).toBe(2);
  });

  test.each([2, 3])(
    "Trigger pays before checking %i remaining Life, without adding Life on the opponent's turn",
    (remaining) => {
      const engine = OnePieceTestEngine.create(
        {},
        {
          leaderCardId: "EB05-010",
          life: ["EB05-055", ...Array<string>(remaining).fill("EB05-041")],
          hand: ["EB05-003"],
        },
      );
      const south = engine.asSouth();
      const north = engine.asNorth();
      const nami = north.findInZone("life", "EB05-055");
      south.attack(south.leader(), north.leader());
      north.chooseCounter();
      north.activateLifeTrigger();
      north.acceptOptional();
      expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("EB05-003");
      expect(north.view().players.north.characters.some((c) => c?.instanceId === nami)).toBe(
        remaining === 2,
      );
      expect(north.view().players.north.trash.some((c) => c.instanceId === nami)).toBe(
        remaining === 3,
      );
      expect(north.hasPendingChoice()).toBe(false);
      expect(north.view().players.north.lifeCount).toBe(remaining);
    },
  );
  test("can decline the Trigger payment", () => {
    const engine = OnePieceTestEngine.create({}, { life: ["EB05-055"], hand: ["EB05-003"] });
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    north.declineOptional();
    expect(north.view().players.north.handCount).toBe(1);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-055");
  });
});
