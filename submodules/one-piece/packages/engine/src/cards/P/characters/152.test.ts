import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("P-152 Edward.Newgate", () => {
  test("On Play raises every friendly combatant before the K.O. checks current power", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["P-152"], character: ["OP18-035", "OP13-013"], activeDon: 10 },
      { character: ["OP13-013", "ST37-008", { cardId: "OP18-051", attachedDon: 1 }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("P-152");
    expect(south.view().players.south.leader.power).toBe(7000);
    expect(
      south
        .view()
        .players.south.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([7000, 5000, 14000]);
    expect(north.view().players.north.leader.power).toBe(5000);
    expect(
      north
        .view()
        .players.north.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([3000, 4000, 4000]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing K.O. targets");
    const target = north.findOnField("OP13-013");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([target]);
    south.chooseTargets(target);
    expect(north.view().players.north.trash[0]?.instanceId).toBe(target);
    south.endTurn();
    expect(south.view().players.south.leader.power).toBe(5000);
    expect(
      south
        .view()
        .players.south.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([5000, 3000, 12000]);
  });
  test("choosing no K.O. target leaves the power bonus in place", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["P-152"], activeDon: 10 },
      { character: ["OP13-013"] },
    ).asSouth();
    south.play("P-152");
    south.chooseNoTargets();
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP13-013");
    expect(south.view().players.south.characters[0]?.power).toBe(14000);
    expect(south.view().players.south.restedDon).toBe(10);
  });
});
