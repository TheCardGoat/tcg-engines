import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-008 Luffy, Now's Your Chance", () => {
  test("gives active DON!! to the Leader and reveals two red Events to reduce only a rested opponent", () => {
    const south = OnePieceTestEngine.create(
      {
        hand: ["EB05-008", "EB05-009", "EB01-009", "EB02-007", "EB05-029", "EB05-003"],
        activeDon: 2,
        character: ["EB05-006"],
      },
      { character: [{ cardId: "EB05-026", rested: true }, "EB05-015"] },
    ).asSouth();
    south.play("EB05-008");
    south.acceptOptional();
    const reveal = south.pendingDecision("effectCostRevealFromHand").steps[0];
    if (reveal?.kind !== "payCost") throw new Error("Expected red Events");
    const red = ["EB05-009", "EB01-009", "EB02-007"].map((c) => south.findInZone("hand", c));
    expect(reveal.candidates.map((c) => c.ref.id)).toEqual(red);
    south.choose("effectCostRevealFromHand", red.slice(0, 2));
    expect(south.view().players.south.leader.attachedDon).toBe(1);
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.view().players.south.handCount).toBe(5);
    const pick = south.pendingDecision("effectTargetSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected rested target");
    expect(pick.candidates.filter((c) => c.legal)).toHaveLength(1);
    south.chooseTargets("EB05-026");
    expect(south.view().players.north.characters[0]?.power).toBe(1000);
    south.endTurn();
    expect(south.view().players.north.characters[0]?.power).toBe(8000);
  });

  test("declining the extra cost keeps the active DON!!", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["EB05-008", "EB05-009", "EB01-009"], activeDon: 2 },
      { character: [{ cardId: "EB05-026", rested: true }] },
    ).asSouth();
    south.play("EB05-008");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.leader.attachedDon).toBe(0);
    expect(south.view().players.north.characters[0]?.power).toBe(8000);
  });

  test("FAQ — Counter works with no Characters and expires after this battle", () => {
    const engine = OnePieceTestEngine.create({}, { activeDon: 1, hand: ["EB05-008", "EB05-003"] });
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-008");
    north.chooseTargets(north.leader());
    expect(north.view().players.north.leader.power).toBe(9000);
    north.chooseCounter();
    expect(north.view().players.north.leader.power).toBe(5000);
  });

  test("Counter can defend a cost 4 Character", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-015"] },
      {
        activeDon: 1,
        hand: ["EB05-008", "EB05-003"],
        character: [{ cardId: "EB05-032", rested: true }],
      },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-015", "EB05-032");
    north.chooseCounter("EB05-008");
    north.chooseTargets("EB05-032");
    expect(north.view().players.north.characters[0]?.power).toBe(10000);
    north.chooseCounter();
    expect(north.view().players.north.characters[0]?.power).toBe(6000);
  });

  test("a cost 5 Character prevents the Counter bonus", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { activeDon: 1, hand: ["EB05-008", "EB05-003"], character: ["EB05-015"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    south.attack(south.leader(), north.leader());
    north.chooseCounter("EB05-008");
    expect(north.view().players.north.leader.power).toBe(5000);
    north.chooseCounter();
    expect(north.view().players.north.lifeCount).toBe(3);
  });

  test("cannot partially pay by giving DON!! if only one red Event is left to reveal", () => {
    const south = OnePieceTestEngine.create(
      { activeDon: 2, hand: ["EB05-008", "EB05-009", "EB05-029", "EB05-003"] },
      { character: [{ cardId: "EB05-026", rested: true }] },
    ).asSouth();
    south.play("EB05-008");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.activeDon).toBe(1);
    expect(south.view().players.south.leader.attachedDon).toBe(0);
    expect(south.view().players.north.characters[0]?.power).toBe(8000);
  });
});
