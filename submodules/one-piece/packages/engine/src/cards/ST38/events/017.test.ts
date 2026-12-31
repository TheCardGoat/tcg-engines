import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-017 I've Won. Soon the Poison Will Start to Take Effect.", () => {
  test("choosing no opposing Character still permits a friendly Former Baroque Works K.O.", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST38-017"], activeDon: 5, character: ["OP02-064", "OP18-073"] },
      { character: ["ST38-002", "ST38-013"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST38-017");
    const first = south.pendingDecision("effectTargetSelection").steps[0];
    if (first?.kind !== "selectEntity") throw new Error("Expected cost-five foe");
    expect(first.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("ST38-002")]);
    south.chooseNoTargets();
    const second = south.pendingDecision("effectTargetSelection").steps[0];
    if (second?.kind !== "selectEntity") throw new Error("Expected friendly Baroque Works target");
    expect(second.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP02-064")]);
    south.chooseTargets("OP02-064");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-017", "OP02-064"]);
    expect(north.view().players.north.characters[0]?.cardId).toBe("ST38-002");
  });
  test("can K.O. an opposing Character and skip the friendly one", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST38-017"], activeDon: 5, character: ["ST38-002"] },
      { character: ["OP18-073"] },
    ).asSouth();
    south.play("ST38-017");
    south.chooseTargets("OP18-073");
    south.chooseNoTargets();
    expect(south.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.characters[0]?.cardId).toBe("ST38-002");
  });
  test("the Life Trigger runs both Main actions for the damaged player", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["ST38-017", "ST38-002"], character: ["ST38-014"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.chooseTargets("OP18-073");
    south.chooseTargets("ST38-014");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-014", "ST38-017"]);
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.restedDon).toBe(0);
  });
});
