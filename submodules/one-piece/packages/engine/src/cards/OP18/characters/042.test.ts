import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-042 Hack", () => {
  test("can give one rested DON!! to a Dressrosa Leader or Character only once per turn", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP10-042",
      character: ["OP18-042", "OP18-035"],
      restedDon: 2,
      activeDon: 1,
    }).asSouth();
    south.activateMain("OP18-042");
    south.chooseAmount(1);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Dressrosa recipients");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-042"),
    ]);
    south.chooseTargets(south.leader());
    expect(south.view().players.south).toMatchObject({
      restedDon: 1,
      activeDon: 1,
      leader: { attachedDon: 1 },
    });
    expect(
      south.expectFailure({
        type: "activateEffect",
        sourceInstanceId: south.findOnField("OP18-042"),
        trigger: "activateMain",
      }).reason,
    ).toBe("This effect has already been used this turn.");
  });
  test("a battle K.O. draws one card", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: [{ cardId: "OP18-042", rested: true }] },
    );
    engine.asSouth().attack(engine.asSouth().leader(), "OP18-042");
    expect(engine.asNorth().view().players.north.trash[0]?.cardId).toBe("OP18-042");
    expect(engine.asNorth().view().players.north.handCount).toBe(1);
  });
});
