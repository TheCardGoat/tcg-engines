import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-035 Speed", () => {
  test("returns DON!!, takes two SMILE cards from five and plays eligible cards from the entire hand", () => {
    const deck = ["EB01-025", "EB05-035", "EB05-003", "EB05-015", "EB05-032", "OP01-104"];
    const engine = OnePieceTestEngine.create({
      activeDon: 7,
      donDeckCount: 3,
      hand: ["EB05-035", "OP02-077", "EB05-041"],
      deck,
    });
    const south = engine.asSouth();
    const order = ["EB05-032", "EB05-003", "EB05-015"].map((c) => south.findInZone("deck", c));
    const first = south.findInZone("deck", "EB01-025");
    south.play("EB05-035");
    south.acceptOptional();
    south.choose("effectCostReturnDon", ["rested-don:0"]);
    expect(south.view().players.south.donDeckCount).toBe(4);
    const search = south.pendingDecision("effectSearchSelection").steps[0];
    if (search?.kind !== "selectEntity") throw new Error("Expected SMILE search");
    expect(search.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "EB01-025",
      "EB05-035",
    ]);
    south.chooseSearch(first, "EB05-035");
    south.orderCards("effectSearchRemainderOrder", order);
    const play = south.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected SMILE play");
    expect(play.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findInZone("hand", "OP02-077"),
      first,
    ]);
    south.choosePlay(first, "OP02-077");
    expect(south.view().players.south.characters[1]?.instanceId).toBe(first);
    expect(south.view().players.south.characters[2]?.cardId).toBe("OP02-077");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["EB05-041", "EB05-035"]);
    south.endTurn();
    engine.asNorth().endTurn();
    expect(south.view().players.south.hand[2]?.cardId).toBe("OP01-104");
  });

  test("declining prevents both search and play", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 6,
      hand: ["EB05-035", "EB01-025"],
      deck: ["EB01-025", "EB05-003", "EB05-041"],
    }).asSouth();
    south.play("EB05-035");
    south.declineOptional();
    expect(south.view().players.south.deckCount).toBe(3);
    expect(south.view().players.south.restedDon).toBe(6);
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
  });
});
