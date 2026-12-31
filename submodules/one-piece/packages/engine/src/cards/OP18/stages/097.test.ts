import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-097 Abyss Pentagram", () => {
  test("draws the top card, trashes the next two, then discounts both printed traits on successive plays", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      hand: ["OP18-097", "OP18-083", "OP13-089", "OP18-085", "OP18-073"],
      activeDon: 8,
      deck: ["OP18-062", "OP18-067", "OP18-090", "OP18-073"],
    }).asSouth();
    south.play("OP18-097");
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-062");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-067", "OP18-090"]);
    expect(south.view().players.south.deckCount).toBe(1);
    south.play("OP18-083");
    expect(south.view().players.south.activeDon).toBe(3);
    expect(south.view().players.south.characters[0]?.cost).toBe(5);
    south.play("OP13-089");
    expect(south.view().players.south.activeDon).toBe(0);
    expect(south.view().players.south.characters[1]?.cost).toBe(4);
    south.expectFailure({ type: "playCard", instanceId: south.findInZone("hand", "OP18-085") });
  });
  test("a cost-six Holy Knight still exceeds the cost-five limit for playing by effect", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      stage: "OP18-097",
      hand: ["OP13-031", "OP18-083", "OP18-088"],
      activeDon: 6,
    }).asSouth();
    const killingham = south.findInZone("hand", "OP18-083");
    const sommers = south.findInZone("hand", "OP18-088");
    south.play("OP13-031");
    south.acceptOptional();
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Law's cost-five choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([killingham]);
    south.choosePlay(killingham);
    expect(south.findOnField("OP18-083")).toBe(killingham);
    expect(south.findInZone("hand", "OP18-088")).toBe(sommers);
  });
  test("neither an unrelated Character nor an Event gets the payment discount", () => {
    const south = OnePieceTestEngine.create({
      leaderCardId: "OP18-060",
      stage: "OP18-097",
      hand: ["OP18-073", "OP18-096"],
      activeDon: 4,
    }).asSouth();
    south.expectFailure({ type: "playCard", instanceId: south.findInZone("hand", "OP18-073") });
    south.play("OP18-096");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(3);
  });
  test("requires a Celestial Dragons Leader", () => {
    const south = OnePieceTestEngine.create({
      stage: "OP18-097",
      hand: ["OP18-083"],
      activeDon: 4,
    }).asSouth();
    south.expectFailure({ type: "playCard", instanceId: south.findInZone("hand", "OP18-083") });
    expect(south.view().players.south.activeDon).toBe(4);
  });
});
