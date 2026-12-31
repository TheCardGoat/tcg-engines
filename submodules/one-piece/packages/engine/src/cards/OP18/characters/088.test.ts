import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-088 Saint Sommers", () => {
  test("six rested DON!! qualify and base cost four matches even when current cost is sixteen", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-088"], activeDon: 6 },
      { character: ["OP18-089", "OP18-073"] },
    ).asSouth();
    south.play("OP18-088");
    expect(south.view().players.north.characters[0]?.cost).toBe(16);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected base cost target");
    expect(step.candidates.map((c) => c.publicInfo?.cardId)).toEqual(["OP18-089"]);
    south.chooseTargets("OP18-089");
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-089"]);
  });
  test("a play from trash with only five DON!! cannot K.O. a Character", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-084"], trash: ["OP18-088"], activeDon: 5 },
      { character: ["OP18-102"] },
    ).asSouth();
    south.activateMain("OP18-084");
    south.choosePlay("OP18-088");
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP18-088");
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-102");
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("discards two to return active after battle K.O. without a new K.O. on the opponent's turn", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: [{ cardId: "OP18-088", rested: true }],
        hand: ["OP18-065", "OP18-119"],
        activeDon: 6,
      },
      { character: ["OP18-102"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const sommers = south.findOnField("OP18-088");
    north.attack("OP18-102", sommers);
    south.acceptOptional();
    expect(south.view().players.south.characters[0]).toMatchObject({
      instanceId: sommers,
      rested: false,
    });
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-065", "OP18-119"]);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining keeps both cards in hand and Sommers in trash", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-088", rested: true }], hand: ["OP18-065", "OP18-119"] },
      { character: ["OP18-102"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-102", "OP18-088");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-088"]);
  });
});
