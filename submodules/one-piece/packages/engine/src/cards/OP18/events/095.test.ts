import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-095 I'm Late, I'm Very Late!!", () => {
  test("a Celestial Dragons Leader can search for either Sleeptids or Holy Knights of God", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["OP18-095"],
      activeDon: 1,
      deck: ["OP18-093", "OP18-089", "OP18-088", "OP18-096", "OP18-073", "OP18-084"],
    }).asSouth();
    south.play("OP18-095");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Sleeptids or Holy Knights");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "OP18-093",
      "OP18-088",
      "OP18-096",
    ]);
    south.chooseSearch("OP18-093");
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-073", "OP18-096", "OP18-088", "OP18-089"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-093"]);
    expect(south.view().players.south.deckCount).toBe(5);
  });
  test("the Life Trigger runs Main without spending DON!!", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-060",
        life: ["OP18-095", "OP18-062"],
        deck: ["OP18-093", "OP18-089", "OP18-088", "OP18-096", "OP18-073", "OP18-084"],
      },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.chooseSearch("OP18-088");
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-089", "OP18-096", "OP18-073", "OP18-093"].map((c) => south.findInZone("deck", c)),
    );
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-088"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-095"]);
  });
  test("the wrong Leader cannot search even with an eligible card", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-095"],
      activeDon: 1,
      deck: ["OP18-088", "OP18-073"],
    }).asSouth();
    south.play("OP18-095");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.deckCount).toBe(2);
    expect(south.view().players.south.handCount).toBe(0);
  });
});
