import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-037 Black Maria", () => {
  test("searches only the top three for an Animal Kingdom Pirates card and orders the rest at the bottom", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-037"],
      activeDon: 1,
      deck: ["EB01-018", "EB01-025", "EB05-041", "EB05-032"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const order = ["EB05-041", "EB01-018"].map((c) => south.findInZone("deck", c));
    south.play("EB05-037");
    const pick = south.pendingDecision("effectSearchSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Animal Kingdom Pirates search");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "EB01-025",
    ]);
    south.chooseSearch("EB01-025");
    south.orderCards("effectSearchRemainderOrder", order);
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB01-025");
    expect(north.view().logs.some((l) => l.message.includes("reveals Fourtricks"))).toBe(true);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[1]?.cardId).toBe("EB05-032");
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[2]?.instanceId).toBe(order[0]);
  });

  test("can order all three without revealing any", () => {
    const deck = ["EB05-032", "EB05-003", "EB05-041"];
    const south = OnePieceTestEngine.create({ activeDon: 1, hand: ["EB05-037"], deck }).asSouth();
    south.play("EB05-037");
    south.chooseNoSearch();
    south.orderCards(
      "effectSearchRemainderOrder",
      deck.map((c) => south.findInZone("deck", c)).reverse(),
    );
    expect(south.view().players.south.deckCount).toBe(3);
    expect(south.view().players.south.handCount).toBe(0);
  });
});
