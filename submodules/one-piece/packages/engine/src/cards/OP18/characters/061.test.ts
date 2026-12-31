import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-061 Iceburg", () => {
  test("takes a Stage and Water Seven from the top five, then orders the other three below the untouched card", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-061"],
      activeDon: 2,
      deck: ["OP18-075", "OP18-073", "OP18-062", "OP18-074", "OP18-090", "OP18-076"],
    });
    const south = engine.asSouth();
    south.play("OP18-061");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Iceburg search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual(
      ["OP18-075", "OP18-073", "OP18-074"].map((c) => south.findInZone("deck", c)),
    );
    expect(step).toMatchObject({ min: 0, max: 2 });
    south.chooseSearch("OP18-075", "OP18-073");
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-090", "OP18-074", "OP18-062"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-075", "OP18-073"]);
    expect(south.view().players.south.deckCount).toBe(4);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("Thousand Sunny")),
    ).toBe(true);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-076");
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-090");
  });
});
