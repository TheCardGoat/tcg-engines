import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-077 White Hobby Horse 1", () => {
  test("draws and adds rested DON!!, then lets a newly played Straw Hat attack Characters only", () => {
    const engine = OnePieceTestEngine.create(
      {
        hand: ["OP18-077", "OP18-092"],
        activeDon: 7,
        character: ["OP18-073"],
        deck: ["OP18-090", "OP18-073"],
      },
      { character: [{ cardId: "OP18-067", rested: true }] },
    );
    const south = engine.asSouth();
    south.play("OP18-077");
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-090");
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(6);
    south.play("OP18-092");
    south.activateMain("OP18-077");
    south.acceptOptional();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Straw Hat choice");
    const zoro = south.findOnField("OP18-092");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([zoro]);
    south.chooseTargets(zoro);
    expect(south.view().players.south.stage?.rested).toBe(true);
    south.expectFailure({
      type: "declareAttack",
      attackerId: zoro,
      targetId: south.opponentLeader(),
    });
    south.attack(zoro, "OP18-067");
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-067"]);
  });
  test("declining keeps the Stage active and the new Character cannot attack", () => {
    const engine = OnePieceTestEngine.create(
      { stage: "OP18-077", hand: ["OP18-092"], activeDon: 2 },
      { character: [{ cardId: "OP18-067", rested: true }] },
    );
    const south = engine.asSouth();
    south.play("OP18-092");
    south.activateMain("OP18-077");
    south.declineOptional();
    expect(south.view().players.south.stage?.rested).toBe(false);
    south.expectFailure({
      type: "declareAttack",
      attackerId: south.findOnField("OP18-092"),
      targetId: engine.asNorth().findOnField("OP18-067"),
    });
  });
});
