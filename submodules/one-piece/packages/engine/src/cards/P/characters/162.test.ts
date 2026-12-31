import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("P-162 Mr.Prince", () => {
  test("reveals one Alabasta card from the top five, orders the rest, then discards from the new hand", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["P-162", "OP18-073"],
      activeDon: 1,
      deck: ["OP18-003", "OP18-062", "OP18-005", "OP18-090", "OP18-067", "OP18-002"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const seaCat = south.findInZone("deck", "OP18-003");
    south.play("P-162");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Alabasta search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "OP18-003",
      "OP18-005",
    ]);
    south.chooseSearch(seaCat);
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-090", "OP18-005", "OP18-062", "OP18-067"].map((c) => south.findInZone("deck", c)),
    );
    expect(north.view().logs.some((l) => l.message.includes("reveals Sea Cat"))).toBe(true);
    south.trashFromHand(seaCat);
    expect(south.findInZone("trash", "OP18-003")).toBe(seaCat);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-002");
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-090");
  });
  test("choosing no Alabasta card still requires the discard", () => {
    const south = OnePieceTestEngine.create({
      hand: ["P-162", "OP18-073", "OP18-067"],
      activeDon: 1,
      deck: ["OP18-003", "OP18-062", "OP18-090"],
    }).asSouth();
    south.play("P-162");
    south.chooseNoSearch();
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-090", "OP18-062", "OP18-003"].map((c) => south.findInZone("deck", c)),
    );
    south.trashFromHand("OP18-073");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
  });
  test("Pudding's Sanji search recognizes Mr.Prince under his alternate name", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP12-071"],
      activeDon: 1,
      deck: ["P-162", "OP18-003", "OP18-062", "OP18-090", "OP18-067"],
    });
    const south = engine.asSouth();
    const prince = south.findInZone("deck", "P-162");
    south.play("OP12-071");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Sanji search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([prince]);
    south.chooseSearch(prince);
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-003", "OP18-062", "OP18-090"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.findInZone("hand", "P-162")).toBe(prince);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("reveals Mr.Prince")),
    ).toBe(true);
  });
});
