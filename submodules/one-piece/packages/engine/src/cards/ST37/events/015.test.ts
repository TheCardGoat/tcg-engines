import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST37-015 You're the One Who's a Minnow!!!", () => {
  test("Counter offers the Leader and the Alabasta Character and adds 4000 only during the battle", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-011"] },
      { character: ["ST37-004"], hand: ["ST37-015", "ST37-011"], activeDon: 1 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack("ST37-011", north.leader());
    north.chooseCounter("ST37-015");
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Counter targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      north.leader(),
      north.findOnField("ST37-004"),
    ]);
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(9000);
    expect(north.view().players.north.restedDon).toBe(1);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(4);
    expect(north.view().players.north.leader.power).toBe(5000);
  });
  test("an empty field cannot enable the Counter bonus", () => {
    const engine = OnePieceTestEngine.create({}, { hand: ["ST37-015", "ST37-011"], activeDon: 1 });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("ST37-015");
    expect(north.view().players.north.leader.power).toBe(5000);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(3);
  });
  test("one Character without Alabasta prevents the bonus", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { character: ["ST37-004", "OP13-013"], hand: ["ST37-015", "ST37-011"], activeDon: 1 },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("ST37-015");
    expect(north.view().players.north.leader.power).toBe(5000);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(3);
  });
  test("the Life Trigger can trash a 5000-power Character without using the Counter condition", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-035", "ST37-004", "ST37-008"], activeDon: 1 },
      { life: ["ST37-015"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attachDon("ST37-008");
    expect(south.view().players.south.characters[2]?.power).toBe(6000);
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    const step = north.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing Trigger targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([south.findOnField("OP18-035")]);
    north.chooseTargets("OP18-035");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-035");
    expect(north.view().players.north.trash[0]?.cardId).toBe("ST37-015");
  });

  test("trashing Koza with the Life Trigger does not activate his On K.O. discard", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["ST37-010"] },
      { life: ["ST37-015"], hand: ["ST37-008", "OP18-014"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.chooseTargets("ST37-010");
    expect(south.view().players.south.trash[0]?.cardId).toBe("ST37-010");
    expect(north.hasPendingChoice()).toBe(false);
    expect(north.view().players.north.handCount).toBe(2);
  });
});
