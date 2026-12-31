import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-118 Monkey.D.Luffy", () => {
  test("readies three DON!! and prevents one opponent from resting until the next opposing End Phase", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-118"], activeDon: 9 },
      { character: ["OP18-073"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-118");
    south.chooseSetActiveDon(3);
    expect(south.view().players.south).toMatchObject({ activeDon: 3, restedDon: 6 });
    south.chooseTargets("OP18-073");
    south.endTurn();
    south.chooseNoTargets();
    north.expectFailure({
      type: "declareAttack",
      attackerId: north.findOnField("OP18-073"),
      targetId: south.leader(),
    });
    expect(north.view().players.north.characters[0]?.rested).toBe(false);
    north.endTurn();
    south.endTurn();
    south.chooseNoTargets();
    north.attack("OP18-073", south.leader());
    expect(north.view().players.north.characters[0]?.rested).toBe(true);
  });
  test("the end-of-turn choice includes Water Seven Leader, Character and Stage cards only", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP03-058",
      character: [
        "OP18-118",
        { cardId: "OP18-073", rested: true },
        { cardId: "OP18-090", rested: true },
      ],
      stage: { cardId: "OP03-075", rested: true },
      restedDon: 3,
    }).asSouth();
    south.endTurn();
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Water Seven choice");
    const stage = south.findInZone("stage", "OP03-075");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([
        south.leader(),
        south.findOnField("OP18-118"),
        south.findOnField("OP18-073"),
        stage,
      ]),
    );
    south.chooseTargets(stage);
    expect(south.view().players.south.stage?.rested).toBe(false);
    expect(south.view().players.south.characters[1]?.rested).toBe(true);
    expect(south.view().players.south.restedDon).toBe(3);
  });
});
