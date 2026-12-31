import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-057 Nojiko", () => {
  test("FAQ — one rested DON!! can go to a multi-attribute Character with Special once per turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "EB05-010",
      character: ["EB05-057", "ST25-003", "EB05-032"],
      restedDon: 2,
      activeDon: 1,
    }).asSouth();
    south.activateMain("EB05-057");
    south.chooseAmount(1);
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Special and Wisdom recipients");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("EB05-057"),
      south.findOnField("ST25-003"),
    ]);
    south.chooseTargets("ST25-003");
    expect(south.view().players.south.characters[1]?.attachedDon).toBe(1);
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("EB05-057"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });

  test("can choose zero DON!!", () => {
    const south = OnePieceTestEngine.create({ character: ["EB05-057"], restedDon: 1 }).asSouth();
    south.activateMain("EB05-057");
    south.chooseAmount(0);
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
  });

  test("at two remaining Life plays a Trigger Character of at most 6000 power", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        life: ["EB05-057", "EB05-015", "EB05-041"],
        hand: ["EB05-016", "OP04-106", "EB05-032", "OP09-104", "EB05-029"],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    const pick = north.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Trigger Characters");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "EB05-016"),
      north.findInZone("hand", "OP04-106"),
    ]);
    north.choosePlay("EB05-016");
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-016");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-057");
  });

  test("three remaining Life prevent the Trigger play", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-057", "EB05-015", "EB05-041", "EB05-032"], hand: ["EB05-016"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-016");
  });
});
