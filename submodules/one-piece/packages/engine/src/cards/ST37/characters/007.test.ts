import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-007 Monkey.D.Luffy", () => {
  test("Rush attacks past a negated Blocker and the same Blocker works again next turn", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST37-007", "ST37-004", "ST37-011"], activeDon: 7 },
      { character: ["ST37-006", "OP18-046", "OP17-061"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-007");
    south.activateMain("ST37-007");
    south.acceptOptional();
    south.choose("effectCostTrashFromHand", [south.findInZone("hand", "ST37-004")]);
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-004");
    const targets = south.pendingDecision("effectTargetSelection").steps[0];
    if (targets?.kind !== "selectEntity") throw new Error("Missing negation targets");
    expect(targets.candidates.map((c) => c.ref.id)).toEqual([
      north.findOnField("ST37-006"),
      north.findOnField("OP18-046"),
    ]);
    south.chooseTargets("ST37-006");
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("ST37-007"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
    south.attack("ST37-007", north.leader());
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    north.endTurn();
    south.attack(south.leader(), north.leader());
    north.declineOptional();
    north.chooseBlocker("ST37-006");
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.lifeCount).toBe(3);
  });
  test("declining keeps the hand card and allows the opposing Blocker to defend", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST37-007", "ST37-004"], activeDon: 7 },
      { character: ["ST37-006"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-007");
    south.activateMain("ST37-007");
    south.declineOptional();
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST37-004");
    south.attack("ST37-007", north.leader());
    north.chooseBlocker("ST37-006");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-006");
    expect(north.view().players.north.lifeCount).toBe(4);
  });
});
