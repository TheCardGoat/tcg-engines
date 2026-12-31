import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-002 Usopp", () => {
  test("Usopp blocks, then his K.O. can defeat an opposing Character at 2000 power", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-002", "OP13-013"] },
      { character: ["ST37-002", "OP18-002"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseBlocker("ST37-002");
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-002");
    const choice = north.pendingDecision("effectTargetSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing On K.O. targets");
    const target = south.findOnField("OP18-002");
    expect(choice.candidates.map((c) => c.ref.id)).toEqual([target]);
    north.chooseTargets(target);
    expect(south.view().players.south.trash[0]?.instanceId).toBe(target);
    expect(south.view().players.south.characters[1]?.cardId).toBe("OP13-013");
  });
  test("the K.O. can be declined after effect removal", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-002"], hand: ["OP18-040"], activeDon: 4 },
      { character: [{ cardId: "ST37-002", rested: true }] },
    );
    const south = engine.asSouth();
    south.play("OP18-040");
    south.chooseTargets("ST37-002");
    engine.asNorth().chooseNoTargets();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-002");
    expect(south.view().players.north.trash[0]?.cardId).toBe("ST37-002");
  });
});
