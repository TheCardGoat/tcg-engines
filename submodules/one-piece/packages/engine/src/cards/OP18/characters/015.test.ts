import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-015 Eyelashes", () => {
  test("can trash itself to weaken an opposing Character that did not attack", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      { leaderCardId: "OP18-001", character: ["OP18-015"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.acceptOptional();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing opposing targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-003"),
    ]);
    north.chooseTargets("OP18-003");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-015");
    expect(north.view().players.south.characters[0]?.power).toBe(3000);
    expect(north.view().players.north.lifeCount).toBe(3);
    south.endTurn();
    expect(north.view().players.south.characters[0]?.power).toBe(6000);
  });
  test("declining leaves Eyelashes on the field and allows normal damage", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { leaderCardId: "OP18-001", character: ["OP18-015"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.declineOptional();
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-015");
    expect(north.view().players.north.lifeCount).toBe(3);
  });
  test("a non-Alabasta Leader can pay the cost but cannot weaken the attacker", () => {
    const engine = OnePieceTestEngine.create({}, { character: ["OP18-015"] });
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.acceptOptional();
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-015");
    expect(north.view().players.south.leader.power).toBe(5000);
    expect(north.view().players.north.lifeCount).toBe(3);
  });
});
