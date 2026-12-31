import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-010 Nico Robin", () => {
  test("two battle K.O.s of Wisdom Characters allow only one card from the deck to the top of Life", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026", "EB05-032"] },
      {
        leaderCardId: "EB05-010",
        character: [
          { cardId: "EB05-003", rested: true },
          { cardId: "EB05-006", rested: true },
        ],
        life: 2,
        deck: ["EB05-041", "EB05-015", "EB05-003"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-026", "EB05-003");
    north.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(north.view().players.north.lifeCount).toBe(3);
    expect(north.view().players.north.deckCount).toBe(2);
    south.attack("EB05-032", "EB05-006");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.lifeCount).toBe(3);
    south.attack(south.leader(), north.leader());
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-041");
  });

  test("a non-Wisdom K.O. or a Wisdom Blocker K.O. does not grant Life", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      { leaderCardId: "EB05-010", character: [{ cardId: "EB05-032", rested: true }, "EB01-057"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("EB01-057");
    south.attack("EB05-026", "EB05-032");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(
      expect.arrayContaining(["EB01-057", "EB05-032"]),
    );
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.lifeCount).toBe(4);
  });

  test("FAQ — Black Hole negates printed Blocker before the K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP09-081", hand: ["OP09-098"], activeDon: 4 },
      { leaderCardId: "EB05-010", character: ["EB01-057"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("OP09-098");
    south.chooseTargets("EB01-057");
    expect(north.pendingDecision("effectAddToLifeFromDeck").source?.id).toBe(north.leader());
    north.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB01-057");
    expect(north.view().players.north.lifeCount).toBe(5);
    expect(north.hasPendingChoice()).toBe(false);
  });

  test("FAQ — Black Hole negates Vegapunk's own DON!! Blocker before the K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "EB05-010", activeDon: 1, character: ["EB04-057"] },
      { leaderCardId: "OP09-081", hand: ["OP09-098"], activeDon: 4 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attachDon("EB04-057");
    south.endTurn();
    north.play("OP09-098");
    north.chooseTargets("EB04-057");
    south.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB04-057");
    expect(south.view().players.south.lifeCount).toBe(5);
  });

  test("FAQ — a Blocker grant from Chopper's Trigger survives Black Hole through the K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP09-081", hand: ["OP09-098"], activeDon: 4 },
      { leaderCardId: "EB05-010", character: ["EB05-050"], life: ["OP07-103", "EB05-003"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.chooseTargets("EB05-050");
    south.play("OP09-098");
    south.chooseTargets("EB05-050");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toContain("EB05-050");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.lifeCount).toBe(1);
  });

  test("sets one Wisdom Character of at most 6000 power active once per turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "EB05-010",
      character: ["EB05-016", "EB05-032", "EB01-041", "EB05-003"].map((cardId) => ({
        cardId,
        rested: true,
      })),
    }).asSouth();
    south.activateMain(south.leader());
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Wisdom choices");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("EB05-016"),
      south.findOnField("EB05-003"),
    ]);
    south.chooseTargets("EB05-016");
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.leader(),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });

  test("a Wisdom K.O. on the opposing field does not grant Life", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "EB05-010", character: ["EB05-026"], life: 2 },
      { character: [{ cardId: "EB05-003", rested: true }] },
    ).asSouth();
    south.attack("EB05-026", "EB05-003");
    expect(south.view().players.north.trash[0]?.cardId).toBe("EB05-003");
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.hasPendingChoice()).toBe(false);
  });
});
