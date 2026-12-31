import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-049 Mr.2.Bon.Kurei(Bentham)", () => {
  test("searches five, reveals a Former Baroque Works card and orders the rest before giving DON!!", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-049"],
      deck: ["OP18-047", "OP18-057", "OP18-035", "OP18-003", "OP18-044", "OP18-046"],
      activeDon: 5,
    });
    const south = engine.asSouth();
    const selected = south.findInZone("deck", "OP18-047"),
      sixth = south.findInZone("deck", "OP18-046");
    const order = ["OP18-044", "OP18-003", "OP18-035", "OP18-057"].map((id) =>
      south.findInZone("deck", id),
    );
    south.play("OP18-049");
    const choice = south.pendingDecision("effectSearchSelection").steps[0];
    if (choice?.kind !== "selectEntity") throw new Error("Missing five-card search");
    expect(choice.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      selected,
      order[3],
      order[0],
    ]);
    expect(choice.candidates.map((c) => c.ref.id)).not.toContain(sixth);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("Mr.1(Daz.Bonez)")),
    ).toBe(false);
    south.chooseSearch(selected);
    south.orderCards("effectSearchRemainderOrder", order);
    expect(south.view().players.south.hand[0]?.instanceId).toBe(selected);
    expect(
      engine
        .asNorth()
        .view()
        .logs.some((l) => l.message.includes("reveals Mr.1(Daz.Bonez)")),
    ).toBe(true);
    // Deck order is private. Check the physical cards in the saved match.
    expect(engine.getState().players.south.deck).toEqual([sixth, ...order]);
    south.chooseAmount(1);
    const recipients = south.pendingDecision("effectTargetSelection").steps[0];
    if (recipients?.kind !== "selectEntity") throw new Error("Missing DON!! recipients");
    expect(recipients.candidates.map((c) => c.ref.id)).toEqual([
      south.leader(),
      south.findOnField("OP18-049"),
    ]);
    south.chooseTargets("OP18-049");
    expect(south.view().players.south.characters[0]?.attachedDon).toBe(1);
    expect(south.view().players.south.restedDon).toBe(4);
  });
  test("declining the search still allows a rested DON!! to go to the Leader", () => {
    const deck = ["OP18-047", "OP18-057", "OP18-035", "OP18-003", "OP18-044"];
    const south = OnePieceTestEngine.create({
      hand: ["OP18-049"],
      deck: [...deck, "OP18-046"],
      activeDon: 5,
    }).asSouth();
    south.play("OP18-049");
    south.chooseNoSearch();
    south.orderCards(
      "effectSearchRemainderOrder",
      deck.map((id) => south.findInZone("deck", id)),
    );
    south.chooseAmount(1);
    south.chooseTargets(south.leader());
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.south.leader.attachedDon).toBe(1);
  });
});
