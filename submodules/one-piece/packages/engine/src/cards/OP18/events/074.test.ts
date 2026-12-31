import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-074 Can You Please Sail on the Ship I Made?!", () => {
  test("a cost-five Stage enables the Counter for one battle", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-074", "OP18-073"], activeDon: 1, stage: "OP18-075", life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-074");
    south.chooseTargets(south.leader());
    expect(south.view().players.south.leader.power).toBe(9000);
    south.chooseCounter();
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.leader.power).toBe(5000);
  });
  test("a cheaper Stage does not give the Counter bonus", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-074"], activeDon: 1, stage: "OP18-097", life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", south.leader());
    south.chooseCounter("OP18-074");
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-074"]);
  });
  test("the Life Trigger returns a DON!! and recovers up to two Stages", () => {
    const engine = OnePieceTestEngine.create(
      {
        life: ["OP18-074", "OP18-062"],
        restedDon: 1,
        trash: ["OP18-075", "OP18-076", "OP18-077", "OP18-073"],
      },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.chooseTargets("OP18-075", "OP18-077");
    expect(south.view().players.south.restedDon).toBe(0);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-075", "OP18-077"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual([
      "OP18-076",
      "OP18-073",
      "OP18-074",
    ]);
  });
  test("declining the Trigger payment keeps DON!! and the Stage in trash", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-074", "OP18-062"], restedDon: 1, trash: ["OP18-075"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(1);
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-075", "OP18-074"]);
  });
});
