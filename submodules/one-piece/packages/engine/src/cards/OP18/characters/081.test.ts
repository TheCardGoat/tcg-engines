import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-081 Oars", () => {
  test("Gecko Moria as a Character enables Double Attack", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-081", "OP06-086"] },
      { life: 3 },
    ).asSouth();
    south.attack("OP18-081", south.opponentLeader());
    expect(south.view().players.north.lifeCount).toBe(1);
    expect(south.view().players.north.handCount).toBe(2);
  });
  test("Gecko Moria as a Leader alone gives neither keyword", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP06-080", character: ["OP18-081"], life: 3 },
      { life: 3 },
      { activeSeat: "north" },
    );
    const north = engine.asNorth(),
      south = engine.asSouth();
    north.attack(north.leader(), south.leader());
    expect(south.view().players.south.lifeCount).toBe(2);
    north.endTurn();
    south.attack("OP18-081", north.leader());
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("with Moria on the field Oars can block an attack", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-081", "OP06-086"], life: 3 },
      {},
      { activeSeat: "north" },
    );
    const north = engine.asNorth(),
      south = engine.asSouth();
    north.attack(north.leader(), south.leader());
    south.chooseBlocker("OP18-081");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
  test("its Life Trigger plays a cost-four Thriller Bark Pirates Character rested from trash", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-081", "OP18-090"], trash: ["OP06-083", "OP06-086", "OP18-102"] },
      {},
      { activeSeat: "north" },
    );
    const north = engine.asNorth(),
      south = engine.asSouth();
    const card = south.findInZone("trash", "OP06-083");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Thriller Bark Pirates choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([card]);
    south.choosePlay(card);
    expect(south.view().players.south.characters[0]).toMatchObject({
      instanceId: card,
      rested: true,
    });
    expect(south.view().players.south.trash.at(-1)?.cardId).toBe("OP18-081");
  });
});
