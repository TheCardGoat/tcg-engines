import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-013 Mr.5(Gem)", () => {
  test("two base-cost-four or larger foes enable a K.O. through current cost five", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST38-001", hand: ["ST38-013"], activeDon: 6 },
      { character: ["OP18-089", "OP18-073"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST38-013");
    expect(north.view().players.north.characters[0]?.cost).toBe(16);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-five target");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-073")]);
    south.chooseTargets("OP18-073");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
  });
  test("a current cost of fifteen does not qualify when base cost is three", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "ST38-001", hand: ["ST38-013"], activeDon: 6 },
      { character: ["OP18-086", "OP18-073"] },
    ).asSouth();
    south.play("ST38-013");
    expect(south.view().players.north.characters[0]?.cost).toBe(15);
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.trash).toEqual([]);
  });
  test("the Leader also needs Baroque Works", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST38-013"], activeDon: 6 },
      { character: ["OP18-102", "OP18-073"] },
    ).asSouth();
    south.play("ST38-013");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.trash).toEqual([]);
  });
  test("at six hand cards the opponent chooses which two cards to discard On K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "ST38-013", rested: true }] },
      {
        character: ["OP18-073"],
        hand: ["ST38-002", "ST38-014", "OP18-073", "OP18-062", "OP18-067", "OP18-102"],
      },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack("OP18-073", "ST38-013");
    expect(south.hasPendingChoice()).toBe(false);
    const step = north.pendingDecision("effectTrashFromHandSelection").steps[0];
    expect(step).toMatchObject({ kind: "selectEntity", min: 2, max: 2 });
    north.trashFromHand("ST38-014", "OP18-067");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["ST38-014", "OP18-067"]);
    expect(north.view().players.north.handCount).toBe(4);
  });
  test("five opposing hand cards cause no discard", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "ST38-013", rested: true }] },
      { character: ["OP18-073"], hand: 5 },
      { activeSeat: "north" },
    );
    const north = engine.asNorth();
    north.attack("OP18-073", "ST38-013");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.handCount).toBe(5);
    expect(north.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-013"]);
  });
});
