import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-071 Trebol", () => {
  test("protects Trebol from an opposing return and cannot pay again for another removal this turn", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-071"], activeDon: 2 },
      { leaderCardId: "OP03-040", hand: ["OP03-048", "OP18-115"], activeDon: 6 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const trebol = south.findOnField("OP18-071");
    north.play("OP03-048");
    north.chooseTargets(trebol);
    south.chooseOption("effectRemovalReplacement", "yes");
    south.choose("effectReturnDon", ["active-don:0"]);
    expect(south.findOnField("OP18-071")).toBe(trebol);
    expect(south.view().players.south.activeDon).toBe(1);
    north.play("OP18-115");
    north.chooseTargets(trebol);
    expect(south.findInZone("trash", "OP18-071")).toBe(trebol);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining a removal preserves the replacement for another Donquixote Pirates Character", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-071", "OP18-073", "OP10-004"], activeDon: 1 },
      { hand: ["OP18-115", "OP18-115"], activeDon: 8 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();

    north.play("OP18-115");
    north.chooseTargets("OP10-004");
    south.declineKoReplacement();
    expect(south.view().players.south.activeDon).toBe(1);
    north.play("OP18-115");
    north.chooseTargets("OP18-071");
    south.acceptKoReplacement();
    expect(south.view().players.south.characters[0]?.cardId).toBe("OP18-071");
    expect(south.view().players.south.activeDon).toBe(0);
  });
  test("Sugar gives Blocker and 2000 power only on the opposing turn", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP10-003", character: ["OP18-071"], life: 3 },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack("OP18-073", south.leader());
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    south.chooseBlocker("OP18-071");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    north.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
  });
  test("without Sugar there is no block and the replacement cannot prevent a battle K.O.", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: ["OP18-071", { cardId: "OP10-004", rested: true }],
        activeDon: 1,
        life: ["OP18-090", "OP18-062"],
      },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    expect(south.view().players.south.lifeCount).toBe(1);
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    north.attack("OP18-073", "OP10-004");
    south.chooseCounter();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP10-004"]);
    expect(south.view().players.south.activeDon).toBe(1);
  });
  test("cannot protect a Character without Donquixote Pirates", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-071", "OP18-073"], activeDon: 1 },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("OP18-073");
    expect(north.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(north.view().players.south.activeDon).toBe(1);
  });
});
