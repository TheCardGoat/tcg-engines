import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-039 Gum-Gum Giant Axe", () => {
  test("the Counter gives Luffy 2000 power for the battle and an active Leader draws", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      { hand: ["OP18-039", "OP18-003"], character: ["OP18-016", "OP18-035"], activeDon: 1 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP18-003", north.leader());
    north.chooseCounter("OP18-039");
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Luffy targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("OP18-016"),
    ]);
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(7000);
    expect(north.view().players.north.deckCount).toBe(9);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
  test("a rested Leader can still boost a Luffy Character but does not draw", () => {
    const engine = OnePieceTestEngine.create(
      {
        hand: ["OP18-039", "OP18-003"],
        activeDon: 1,
        character: [{ cardId: "OP18-016", rested: true }],
      },
      { character: ["EB01-041"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    south.endTurn();
    north.attack("EB01-041", "OP18-016");
    south.chooseCounter("OP18-039");
    south.chooseTargets("OP18-016");
    expect(south.view().players.south.characters[0]?.power).toBe(9000);
    expect(south.view().players.south.deckCount).toBe(10);
    south.chooseCounter();
    expect(south.view().players.south.characters[0]?.power).toBe(7000);
  });
  test("declining the bonus still draws for an active Leader", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP13-013"] },
      { hand: ["OP18-039"], activeDon: 1 },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("OP13-013", north.leader());
    north.chooseCounter("OP18-039");
    north.chooseNoTargets();
    expect(north.view().players.north.handCount).toBe(1);
    expect(north.view().players.north.deckCount).toBe(9);
  });
});
