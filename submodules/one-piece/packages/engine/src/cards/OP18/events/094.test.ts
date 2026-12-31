import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-094 Hee Hee Hee!! I Smell Adventure!!", () => {
  test("looks at five, reveals one Elbaph card, and puts the remainder below the untouched deck", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-094"],
      activeDon: 1,
      deck: ["OP18-089", "OP18-073", "OP18-090", "OP18-092", "OP18-062", "OP18-087"],
    });
    const south = engine.asSouth();
    south.play("OP18-094");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Elbaph search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "OP18-089",
      "OP18-092",
    ]);
    south.chooseSearch("OP18-089");
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-092", "OP18-062", "OP18-090", "OP18-073"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-089"]);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("reveals Dorry")),
    ).toBe(true);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-087");
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-092");
  });
  test("the Life Trigger draws one card without searching", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-094", "OP18-073"], deck: ["OP18-062", "OP18-067", "OP18-090"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-062"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-094"]);
  });
});
