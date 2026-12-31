import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-082 Catarina Devon", () => {
  test("copies the opposing Leader's current power as base without losing the attached DON!! bonus", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-082"] },
      { hand: ["OP15-019"], activeDon: 3, deck: ["OP18-065", "OP18-090"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP15-019");
    north.endTurn();
    expect(north.view().players.north.leader.power).toBe(6000);
    south.attachDon("OP18-082", 1);
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
    south.attack("OP18-082", north.leader());
    expect(south.view().players.south.characters[0]?.power).toBe(7000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(3000);
  });
  test("trashing one card under Blackbeard Pirates replays that copy rested", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP09-081", hand: ["OP18-090"], character: ["OP18-082"] },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const devon = south.findOnField("OP18-082");
    north.play("OP18-115");
    north.chooseTargets(devon);
    south.acceptOptional();
    expect(south.view().players.south.characters[0]).toMatchObject({
      instanceId: devon,
      rested: true,
    });
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-090"]);
  });
  test("the Leader condition applies after payment", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-090"], character: ["OP18-082"] },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.play("OP18-115");
    north.chooseTargets("OP18-082");
    south.acceptOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-082", "OP18-090"]);
    expect(south.view().players.south.characters[0]).toBeNull();
  });
  test("declining after battle K.O. keeps the payment card and leaves Devon in trash", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP09-081",
        hand: ["OP18-065"],
        character: [{ cardId: "OP18-082", rested: true }],
      },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), "OP18-082");
    south.declineOptional();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-065"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-082"]);
  });
});
