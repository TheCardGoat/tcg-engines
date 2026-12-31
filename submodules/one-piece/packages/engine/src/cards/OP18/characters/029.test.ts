import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-029 Tony Tony.Chopper", () => {
  test("Rush gives the Leader three rested DON!! and enables one more attack before missing Refresh", () => {
    const engine = OnePieceTestEngine.create({ hand: ["OP18-029"], activeDon: 10 });
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-029");
    south.attack("OP18-029", north.leader());
    south.chooseAmount(3);
    expect(south.view().players.south).toMatchObject({
      restedDon: 6,
      activeDon: 1,
      leader: { attachedDon: 3 },
    });
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    south.attack("OP18-029", north.leader());
    expect(north.view().players.north.lifeCount).toBe(2);
    expect(south.view().players.south.leader.attachedDon).toBe(3);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
  });
  test("choosing zero still sets Chopper active and leaves it active through Refresh", () => {
    const engine = OnePieceTestEngine.create({ hand: ["OP18-029"], activeDon: 9 });
    const south = engine.asSouth();
    south.play("OP18-029");
    south.attack("OP18-029", south.opponentLeader());
    south.chooseAmount(0);
    expect(south.view().players.south.leader.attachedDon).toBe(0);
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.characters[0]?.rested).toBe(false);
  });
});
