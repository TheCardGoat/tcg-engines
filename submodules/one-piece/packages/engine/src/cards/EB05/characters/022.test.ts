import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-022 Octopako", () => {
  test("battle K.O. draws the next two cards for Octopako's owner", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        character: [{ cardId: "EB05-022", rested: true }],
        deck: ["EB05-003", "EB05-015", "EB05-041"],
      },
    );
    const south = engine.asSouth();
    south.attack(south.leader(), "EB05-022");
    const north = engine.asNorth().view().players.north;
    expect(north.trash[0]?.cardId).toBe("EB05-022");
    expect(north.hand.map((c) => c.cardId)).toEqual(["EB05-003", "EB05-015"]);
    expect(north.deckCount).toBe(1);
    expect(south.view().players.south.handCount).toBe(0);
  });

  test("effect K.O. also draws two cards", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP02-046"], activeDon: 2 },
      { character: [{ cardId: "EB05-022", rested: true }] },
    );
    const south = engine.asSouth();
    south.play("OP02-046");
    south.chooseTargets("EB05-022");
    expect(south.view().players.north.trash[0]?.cardId).toBe("EB05-022");
    expect(south.view().players.north.handCount).toBe(2);
    expect(south.view().players.north.deckCount).toBe(8);
  });
});
