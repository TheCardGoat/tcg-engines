import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-023 Gaimon", () => {
  test("Banish applies only to the selected East Blue card and expires this turn", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP03-021",
        character: ["OP18-032", "OP18-035"],
        hand: ["OP18-023"],
        activeDon: 1,
      },
      { life: ["OP18-018", "OP18-018"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-023");
    const choice = south.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing East Blue targets");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-032"),
      south.findOnField("OP18-023"),
    ]);
    south.chooseTargets(south.leader());
    south.attack(south.leader(), north.leader());
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    south.endTurn();
    north.endTurn();
    south.attack(south.leader(), north.leader());
    north.declineLifeTrigger();
    expect(north.view().players.north.hand.map((c) => c.cardId)).toContain("OP18-018");
  });
  test("a chosen East Blue Character can also banish a Life Trigger", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-032"], hand: ["OP18-023"], activeDon: 1 },
      { life: ["OP18-018"] },
    ).asSouth();
    south.play("OP18-023");
    south.chooseTargets("OP18-032");
    south.attack("OP18-032", south.opponentLeader());
    expect(south.view().players.north.trash[0]?.cardId).toBe("OP18-018");
    expect(south.view().players.north.handCount).toBe(0);
  });
});
