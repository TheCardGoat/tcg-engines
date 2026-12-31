import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-030 Take Care, Everybody. ♡", () => {
  test("Nami can return a Character of cost 5 or less from either side", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP03-040",
        activeDon: 4,
        hand: ["EB05-030", "EB05-030"],
        character: ["EB05-003"],
      },
      { character: ["EB05-015", "EB01-041"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const mine = south.findOnField("EB05-003"),
      theirs = north.findOnField("EB05-015");
    south.play("EB05-030");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity")
      throw new Error("Expected both players' eligible Characters");
    expect(
      pick.candidates
        .filter((c) => c.legal)
        .map((c) => c.ref.id)
        .sort(),
    ).toEqual([mine, theirs].sort());
    south.chooseTargets(theirs);
    expect(north.view().players.north.hand[0]?.instanceId).toBe(theirs);
    south.play("EB05-030");
    south.chooseTargets(mine);
    expect(south.view().players.south.hand[0]?.instanceId).toBe(mine);
    expect(north.view().players.north.characters[1]?.cardId).toBe("EB01-041");
  });

  test("a Character named Nami cannot satisfy the Leader condition", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 2, hand: ["EB05-030"], character: ["EB05-055"] },
      { character: ["EB05-015"] },
    ).asSouth();
    south.play("EB05-030");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("EB05-015");
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-030");
  });

  test("Counter draws before the choice and the bonus lasts into a second battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB01-025"] },
      { hand: ["EB05-030"], activeDon: 2, deck: ["EB05-003", "EB05-041"], life: 3 },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-030");
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    north.chooseTargets(north.leader());
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(6000);
    south.attack("EB01-025", north.leader());
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    expect(north.view().players.north.leader.power).toBe(5000);
  });
});
