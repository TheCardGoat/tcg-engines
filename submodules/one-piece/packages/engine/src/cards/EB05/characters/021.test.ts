import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-021 Alvida", () => {
  test("FAQ — draws two, plays Crocodile & Mihawk, then prevents even their On Play from playing another Character", () => {
    const engine = OnePieceTestEngine.create({
      activeDon: 10,
      hand: ["EB05-021", "EB05-003", "EB05-021"],
      deck: ["ST25-003", "EB05-015", "OP09-054", "EB05-041", "EB05-032", "EB05-026"],
    });
    const south = engine.asSouth();
    south.play("EB05-021");
    expect(south.view().players.south.handCount).toBe(4);
    const play = south.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected Cross Guild play");
    expect(play.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "ST25-003"),
    ]);
    south.choosePlay("ST25-003");
    expect(south.view().players.south.handCount).toBe(5);
    south.trashFromHand("EB05-041");
    expect(south.hasPendingChoice()).toBe(false);
    expect(
      south
        .view()
        .players.south.characters.filter(Boolean)
        .map((c) => c?.cardId),
    ).toEqual(["EB05-021", "ST25-003"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toContain("OP09-054");
    expect(
      south.expectFailure({ type: "playCard", instanceId: south.findInZone("hand", "EB05-003") })
        .reason,
    ).toBe("A card effect prevents this card from being played.");
    south.endTurn();
    engine.asNorth().endTurn();
    south.play("EB05-003");
    expect(south.view().players.south.characters[2]?.cardId).toBe("EB05-003");
  });

  test("choosing no Cross Guild play still prevents further Character plays but allows Events", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 10,
      hand: ["EB05-021", "EB05-003", "OP09-054", "EB05-009"],
    }).asSouth();
    south.play("EB05-021");
    south.chooseNoPlay();
    expect(
      south.expectFailure({ type: "playCard", instanceId: south.findInZone("hand", "EB05-003") })
        .accepted,
    ).toBe(false);
    south.play("EB05-009");
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-009");
  });

  test("attack negation stops Blocker before the Block Step and ends this turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-021"] },
      { character: ["OP09-054"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.attack("EB05-021", north.leader());
    south.chooseTargets("OP09-054");
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    north.endTurn();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("OP09-054");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP09-054");
  });
});
