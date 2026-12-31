import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-017 I'm Gonna Defeat You!!!", () => {
  test("only Alabasta Characters allow Main to trash a 10000-base-power Character", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["ST37-017"], character: ["ST37-011"], activeDon: 6 },
      { character: ["OP18-046", "OP17-061"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-017");
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing trash targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-046")]);
    south.chooseTargets("OP18-046");
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-046");
    expect(north.view().players.north.characters[1]?.cardId).toBe("OP17-061");
    expect(south.view().players.south.restedDon).toBe(6);
  });
  test("Main cannot trash a Character when the controller has no Characters", () => {
    const south = OnePieceTestEngine.create(
      { leaderCardId: "ST37-001", hand: ["ST37-017"], activeDon: 6 },
      { character: ["OP18-046"] },
    ).asSouth();
    south.play("ST37-017");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-046");
    expect(south.view().players.south.restedDon).toBe(6);
  });
  test("one Character without Alabasta prevents Main from trashing a target", () => {
    const south = OnePieceTestEngine.create(
      { character: ["ST37-011", "OP13-013"], hand: ["ST37-017"], activeDon: 6 },
      { character: ["OP18-046"] },
    ).asSouth();
    south.play("ST37-017");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-046");
  });
  test("the Life Trigger can weaken the opposing Leader or Character until the end of the turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-004"] },
      { life: ["ST37-017", "ST37-011"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Trigger targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("ST37-004"),
    ]);
    north.chooseTargets("ST37-004");
    expect(south.view().players.south.characters[0]?.power).toBe(3000);
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-017");
    south.attack("ST37-004", north.leader());
    expect(north.view().players.north.lifeCount).toBe(1);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
  });

  test("trashing Koza does not activate his On K.O. discard", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-011"], hand: ["ST37-017", "ST37-008", "OP18-014"], activeDon: 6 },
      { character: ["ST37-010"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("ST37-017");
    south.chooseTargets("ST37-010");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-010");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(2);
  });
});
