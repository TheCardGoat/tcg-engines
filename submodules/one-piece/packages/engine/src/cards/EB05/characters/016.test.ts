import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-016 Nico Robin", () => {
  test("on the controller's turn plays only a Wisdom Character of cost 5 or less", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 6,
      hand: ["EB05-016", "EB05-055", "EB01-041", "EB05-032", "EB05-009"],
    }).asSouth();
    south.play("EB05-016");
    const pick = south.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Wisdom Character");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "EB05-055"),
    ]);
    south.choosePlay("EB05-055");
    expect(south.view().players.south.characters[1]?.cardId).toBe("EB05-055");
  });

  test("being played by Nojiko on the opponent's turn does not start another play", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { hand: ["EB05-016", "EB05-003"], life: ["EB05-057", "EB05-032"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    north.choosePlay("EB05-016");
    expect(north.view().players.north.characters[0]?.cardId).toBe("EB05-016");
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    expect(north.hasPendingChoice()).toBe(false);
  });

  test("Life Trigger rests an attacker-side Character of up to cost 6", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB01-041", "EB05-026"] },
      { life: ["EB05-016", "EB05-032"], character: ["EB05-003"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    const pick = north.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected attacker's Character");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      engine.asSouth().findOnField("EB01-041"),
    ]);
    north.chooseTargets("EB01-041");
    expect(north.view().players.south.characters[0]?.rested).toBe(true);
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-016");
  });
});
