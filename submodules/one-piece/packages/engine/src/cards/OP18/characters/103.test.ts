import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-103 Jabra", () => {
  test("On K.O. adds the top deck card to Life before trashing the opponent's top Life", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: [{ cardId: "OP18-103", rested: true }],
        life: 2,
        deck: ["OP18-090", "OP18-073", "OP18-062"],
      },
      { character: ["OP18-062"], life: ["OP18-094", "OP18-067"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const added = south.findInZone("deck", "OP18-090");
    north.attack("OP18-062", "OP18-103");
    south.chooseAmount(1, "effectAddToLifeFromDeck");
    expect(south.findInZone("life", "OP18-090")).toBe(added);
    expect(north.view().players.north.lifeCount).toBe(2);
    south.chooseAmount(1, "effectRemoveFromLifeCount");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-094"]);
    north.attack(north.leader(), south.leader());
    expect(south.findInZone("hand", "OP18-090")).toBe(added);
  });
  test("the opposing Life loss can still happen after choosing zero for the first action", () => {
    const engine = OnePieceTestEngine.create(
      { character: [{ cardId: "OP18-103", rested: true }], life: 2 },
      { character: ["OP18-062"], life: 3 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-062", "OP18-103");
    south.chooseAmount(0, "effectAddToLifeFromDeck");
    south.chooseAmount(1, "effectRemoveFromLifeCount");
    expect(south.view().players.south.lifeCount).toBe(2);
    expect(south.view().players.north.lifeCount).toBe(2);
  });
  test("a CP Leader draws and can put its own cost-eight Character under its deck", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-103", "OP18-090"],
        character: ["OP18-062"],
        deck: ["OP18-067", "OP18-073", "OP18-065"],
      },
      { character: ["OP18-090", "OP18-081"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const own = south.findOnField("OP18-062");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected both owners");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([own, north.findOnField("OP18-090")]),
    );
    south.chooseTargets(own);
    expect(south.findInZone("deck", "OP18-062")).toBe(own);
    north.endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-073");
  });
  test("without CP the Trigger neither draws nor returns a Character", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-103", "OP18-090"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(0);
    expect(north.view().players.north.characters[0]?.cardId).toBe("OP18-062");
  });
});
