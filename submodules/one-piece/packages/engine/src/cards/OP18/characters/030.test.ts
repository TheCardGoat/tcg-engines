import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-030 Nami", () => {
  test("only rested Nami loses power on the opponent's turn and can then lose to a 5000-power Leader", () => {
    const engine = OnePieceTestEngine.create({ character: ["OP18-030", "OP18-030"] });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("OP18-030", north.leader());
    expect(south.view().players.south.characters[0]).toMatchObject({ rested: true, power: 6000 });
    south.endTurn();
    expect(
      south
        .view()
        .players.south.characters.slice(0, 2)
        .map((c) => c?.power),
    ).toEqual([4000, 6000]);
    north.attack(north.leader(), "OP18-030");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-030");
    expect(south.view().players.south.characters[1]?.power).toBe(6000);
  });
});
