import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-015 Don't Be So Full of Yourself. Fish Bait.", () => {
  test("a Baroque Works Leader can return a friendly or opposing Character through cost two", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST38-001", hand: ["ST38-015"], activeDon: 1, character: ["OP18-092"] },
      { character: ["OP18-053", "OP18-063"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const own = south.findOnField("OP18-092");
    south.play("ST38-015");
    south.chooseOption("effectActionChoice", "0");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two return targets");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([own, north.findOnField("OP18-053")]),
    );
    south.chooseTargets(own);
    expect(south.findInZone("hand", "OP18-092")).toBe(own);
  });
  test("the alternative places a cost-two Character at the bottom of its owner's deck", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST38-001", hand: ["ST38-015"], activeDon: 1 },
      { character: ["OP18-053", "OP18-063"], deck: ["ST38-002", "ST38-014"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const target = north.findOnField("OP18-053");
    south.play("ST38-015");
    south.chooseOption("effectActionChoice", "1");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two deck targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([target]);
    south.chooseTargets(target);
    expect(north.findInZone("deck", "OP18-053")).toBe(target);
    south.endTurn();
    expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual(["ST38-002"]);
  });
  test("without a Baroque Works Leader neither Main branch resolves", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST38-015"], activeDon: 1 },
      { character: ["OP18-053"] },
    ).asSouth();
    south.play("ST38-015");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-053");
  });
  test("Counter gives the Leader 3000 power for one battle even without Baroque Works", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-015", "ST38-002"], activeDon: 1, life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("ST38-015");
    expect(south.view().players.south.leader.power).toBe(8000);
    south.chooseCounter();
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.leader.power).toBe(5000);
  });
});
