import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-001 Jewelry Bonney", () => {
  test("draws before playing two Characters of at most 2000 power for a Supernovas Leader", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP01-001",
      hand: ["EB05-001", "EB05-003", "EB05-009"],
      activeDon: 5,
      deck: ["EB05-006", "EB05-022", "EB05-041"],
    }).asSouth();
    south.play("EB05-001");
    expect(south.view().players.south.handCount).toBe(4);
    const play = south.pendingDecision("effectPlaySelection").steps[0];
    expect(play).toMatchObject({ kind: "selectEntity", min: 0, max: 2 });
    if (play?.kind !== "selectEntity") throw new Error("Expected Character choices");
    expect(play.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "EB05-006"),
      south.findInZone("hand", "EB05-022"),
    ]);
    south.choosePlay("EB05-006", "EB05-022");
    expect(
      south
        .view()
        .players.south.characters.filter(Boolean)
        .map((c) => c?.cardId),
    ).toEqual(["EB05-001", "EB05-006", "EB05-022"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-003", "EB05-009"]);
  });

  test("a non-Supernovas Leader skips the draw and play but can weaken a 6000 power Character once", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP08-001", hand: ["EB05-001", "EB05-006"], activeDon: 5 },
      { character: ["EB05-032", "EB01-025", "EB05-015"] },
    );
    const south = engine.asSouth();
    south.play("EB05-001");
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
    south.activateMain("EB05-001");
    const targets = south.pendingDecision("effectTargetSelection").steps[0];
    if (targets?.kind !== "selectEntity") throw new Error("Expected power targets");
    expect(targets.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asNorth().findOnField("EB05-032"),
      engine.asNorth().findOnField("EB05-015"),
    ]);
    south.chooseTargets("EB05-032");
    expect(south.view().players.north.characters[0]?.power).toBe(5000);
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("EB05-001"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(5000);
    engine.asNorth().endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(6000);
  });

  test("can also reduce a qualifying Leader", () => {
    const south = OnePieceTestEngine.create(
      { character: ["EB05-001"] },
      { leaderCardId: "OP02-001" },
    ).asSouth();
    south.activateMain("EB05-001");
    south.chooseTargets(south.opponentLeader());
    expect(south.view().players.north.leader.power).toBe(5000);
  });
});
