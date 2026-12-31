import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-016 You Still Don't Get It!!", () => {
  test("Main checks the 3000 base power limit despite a current power bonus", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", hand: ["ST37-016"], activeDon: 1 },
      { character: [{ cardId: "OP18-051", attachedDon: 1 }, "ST37-008"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    expect(north.view().players.north.characters[0]?.power).toBe(4000);
    south.play("ST37-016");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing K.O. targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-051")]);
    south.chooseTargets("OP18-051");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-051");
    expect(north.view().players.north.characters[1]?.cardId).toBe("ST37-008");
    expect(south.view().players.south.restedDon).toBe(1);
  });
  test("a Leader without Alabasta cannot enable the K.O.", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["ST37-016"], activeDon: 1 },
      { character: ["OP18-051"] },
    ).asSouth();
    south.play("ST37-016");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-051");
    expect(south.view().players.south.restedDon).toBe(1);
  });
  test("Counter protects any Leader for a single battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-004"] },
      { character: ["ST37-008"], hand: ["ST37-016", "ST37-011"], activeDon: 1 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("ST37-004", north.leader());
    north.chooseCounter("ST37-016");
    expect(north.view().players.north.leader.power).toBe(8000);
    expect(north.view().players.north.characters[0]?.power).toBe(4000);
    expect(north.view().players.north.restedDon).toBe(1);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("the Main effect K.O. activates Koza's discard", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", hand: ["ST37-016", "ST37-008", "OP18-014"], activeDon: 1 },
      { character: ["ST37-010"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-016");
    south.chooseTargets("ST37-010");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-010");
    south.trashFromHand("ST37-008");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-014"]);
  });
});
