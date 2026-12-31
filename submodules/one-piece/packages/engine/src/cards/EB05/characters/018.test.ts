import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-018 Rebecca", () => {
  test("only an opposing rested Character of at most cost 6 misses the next refresh", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["EB05-018"], activeDon: 1 },
      {
        character: [
          { cardId: "EB01-041", rested: true },
          { cardId: "EB05-026", rested: true },
          "EB05-032",
        ],
      },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    south.play("EB05-018");
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected rested target");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findOnField("EB01-041"),
    ]);
    south.chooseTargets("EB01-041");
    south.endTurn();
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.characters[1]?.rested).toBe(false);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
  });

  test("choosing no target allows normal refresh", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["EB05-018"], activeDon: 1 },
      { character: [{ cardId: "EB01-041", rested: true }] },
    );
    const south = engine.asSouth();
    south.play("EB05-018");
    south.chooseNoTargets();
    south.endTurn();
    expect(south.view().players.north.characters[0]?.rested).toBe(false);
  });
});
