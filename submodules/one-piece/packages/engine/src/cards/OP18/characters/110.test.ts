import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-110 Blueno", () => {
  test("searches only the top four for a non-Blueno CP card and orders the rest at the bottom", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-110"],
      activeDon: 1,
      deck: ["OP03-090", "OP18-102", "OP18-115", "OP18-073", "OP18-099"],
    });
    const south = engine.asSouth();
    south.play("OP18-110");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected CP search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "OP18-102",
      "OP18-115",
    ]);
    south.chooseSearch("OP18-102");
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-073", "OP18-115", "OP03-090"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-102"]);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("reveals Jerry")),
    ).toBe(true);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-099");
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-073");
  });
  test("the Life Trigger draws and K.O.s only a cost-two or cheaper opposing Character", () => {
    const engine = OnePieceTestEngine.create(
      {
        life: ["OP18-110", "OP18-090"],
        deck: ["OP18-062", "OP18-090", "OP18-067"],
        character: ["OP18-067"],
      },
      { character: ["OP18-092", "OP18-063"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected cost-two opposing Character");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([north.findOnField("OP18-092")]);
    south.chooseTargets("OP18-092");
    expect(north.view().players.north.trash.map((c) => c.cardId)).toEqual(["OP18-092"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-110"]);
  });
});
