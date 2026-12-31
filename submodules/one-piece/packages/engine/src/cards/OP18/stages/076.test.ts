import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-076 Shark Submerge 3", () => {
  test("draws before adding a rested DON!! from the DON!! deck", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-076"],
      activeDon: 5,
      donDeckCount: 5,
      deck: ["OP18-090", "OP18-073"],
    }).asSouth();
    south.play("OP18-076");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-090"]);
    south.chooseAddDon(1);
    expect(south.view().players.south.restedDon).toBe(6);
  });
  test("rests on attack to protect the Leader and two Characters for the rest of the turn", () => {
    const engine = OnePieceTestEngine.create(
      { stage: "OP18-076", character: ["OP18-073", "OP18-062", "OP18-090"], life: 3 },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.acceptOptional();
    expect(south.view().players.south.leader.power).toBe(6000);
    south.chooseTargets("OP18-073", "OP18-090");
    expect(south.view().players.south.stage?.rested).toBe(true);
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(
      south
        .view()
        .players.south.characters.slice(0, 3)
        .map((c) => c?.power),
    ).toEqual([8000, 10000, 10000]);
    north.endTurn();
    expect(south.view().players.south.leader.power).toBe(5000);
    expect(south.view().players.south.characters[0]?.power).toBe(7000);
  });
  test("a 6000 Leader reduced to 5000 qualifies for the attack reaction", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP02-001", stage: "OP18-076", life: 3 },
      { hand: ["P-141"], activeDon: 7 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("P-141");
    north.chooseTargets(south.leader());
    expect(south.view().players.south.leader.power).toBe(5000);
    north.attack(north.leader(), south.leader());
    south.acceptOptional();
    expect(south.view().players.south.stage?.rested).toBe(true);
    expect(south.view().players.south.leader.power).toBe(6000);
    expect(south.view().players.south.lifeCount).toBe(3);
  });
  test("a Leader above 5000 receives no bonus while a Character can still receive one", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP02-001", stage: "OP18-076", character: ["OP18-073"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.chooseTargets("OP18-073");
    expect(south.view().players.south.leader.power).toBe(6000);
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
  });
  test("declining the attack reaction leaves the Stage active and lets damage through", () => {
    const engine = OnePieceTestEngine.create(
      { stage: "OP18-076", life: 3 },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.declineOptional();
    expect(south.view().players.south.stage?.rested).toBe(false);
    expect(south.view().players.south.lifeCount).toBe(2);
  });
});
