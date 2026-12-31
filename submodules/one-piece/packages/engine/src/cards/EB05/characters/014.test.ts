import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-014 Shirahoshi", () => {
  test.each([
    ["EB04-018", "OP11-112"],
    ["OP11-027", "OP11-033"],
    ["EB04-018", "OP11-027"],
  ])("FAQ — can take %s and %s and trashes the other three", (a, b) => {
    const top = ["EB04-018", "OP11-112", "OP11-027", "OP11-033", "EB05-003"];
    const south = OnePieceTestEngine.create({
      activeDon: 1,
      hand: ["EB05-014"],
      deck: [...top, "EB04-016"],
    }).asSouth();
    south.play("EB05-014");
    const pick = south.pendingDecision("effectSearchSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Megalo or Neptunian search");
    expect(pick).toMatchObject({ min: 0, max: 2 });
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual(
      top.slice(0, 4),
    );
    south.chooseSearch(a, b);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual([a, b]);
    expect(new Set(south.view().players.south.trash.map((c) => c.cardId))).toEqual(
      new Set(top.filter((c) => c !== a && c !== b)),
    );
    expect(south.view().players.south.deckCount).toBe(1);
  });

  test("rests to give Rush to a newly played Neptunian of 6000 power", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP11-027"],
      character: ["EB05-014", "OP11-033", "EB05-032"],
      activeDon: 4,
    }).asSouth();
    south.play("OP11-027");
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP11-027"),
        targetId: south.opponentLeader(),
      }).accepted,
    ).toBe(false);
    south.activateMain("EB05-014");
    south.acceptOptional();
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected eligible Neptunian");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("OP11-027"),
    ]);
    south.chooseTargets("OP11-027");
    south.attack("OP11-027", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(3);
  });

  test("declining leaves Shirahoshi active and the newly played Character unable to attack", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP11-027"],
      character: ["EB05-014"],
      activeDon: 4,
    }).asSouth();
    south.play("OP11-027");
    south.activateMain("EB05-014");
    south.declineOptional();
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    expect(
      south.expectFailure({
        type: "declareAttack",
        attackerId: south.findOnField("OP11-027"),
        targetId: south.opponentLeader(),
      }).accepted,
    ).toBe(false);
  });
});
