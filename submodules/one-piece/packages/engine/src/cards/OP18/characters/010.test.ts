import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-010 Tony Tony.Chopper", () => {
  test("battle K.O. recovers only a Character with 4000 power or less", () => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        character: [{ cardId: "OP18-010", rested: true }],
        trash: ["OP18-006", "OP18-007", "OP18-019"],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.findOnField("OP18-010"));
    const choice = north.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing recovery targets");
    const koza = north.findInZone("trash", "OP18-006");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([koza]);
    north.chooseTargets(koza);
    expect(north.view().players.north.hand[0]?.instanceId).toBe(koza);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual([
      "OP18-007",
      "OP18-019",
      "OP18-010",
    ]);
  });
  test("can leave all eligible Characters in the trash after effect K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-040"], activeDon: 4 },
      { character: [{ cardId: "OP18-010", rested: true }], trash: ["OP18-006"] },
    );
    engine.asSouth().play("OP18-040");
    engine.asSouth().chooseTargets("OP18-010");
    engine.asNorth().chooseNoTargets();
    expect(engine.asNorth().view().players.north.handCount).toBe(0);
    expect(
      engine
        .asNorth()
        .view()
        .players.north.trash.map((c) => c.cardId),
    ).toEqual(["OP18-006", "OP18-010"]);
  });
});
