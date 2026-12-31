import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-002 Doll", () => {
  test("takes two Navy cards of cost 2 or more, orders the others, then discards from the new hand", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-002"],
      activeDon: 1,
      deck: ["EB05-002", "OP02-107", "EB05-058", "EB05-015", "EB05-003", "EB05-032"],
    });
    const south = engine.asSouth();
    const order = ["EB05-003", "EB05-058", "EB05-002"].map((c) => south.findInZone("deck", c));
    south.play("EB05-002");
    const pick = south.pendingDecision("effectSearchSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Navy search");
    expect(pick).toMatchObject({ min: 0, max: 2 });
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("deck", "OP02-107"),
      south.findInZone("deck", "EB05-015"),
    ]);
    south.chooseSearch("OP02-107", "EB05-015");
    south.orderCards("effectSearchRemainderOrder", order);
    south.trashFromHand("EB05-015");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["EB05-015"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP02-107"]);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toContain("EB05-032");
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand.map((c) => c.instanceId)).toContain(order[0]);
  });

  test("choosing no cards still requires the discard", () => {
    const deck = ["EB05-032", "EB05-015", "EB05-003", "EB05-058", "EB05-041"];
    const south = OnePieceTestEngine.create({
      hand: ["EB05-002", "EB05-009"],
      deck,
      activeDon: 1,
    }).asSouth();
    south.play("EB05-002");
    south.chooseNoSearch();
    south.orderCards(
      "effectSearchRemainderOrder",
      deck.map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.deckCount).toBe(5);
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-009");
  });
});
