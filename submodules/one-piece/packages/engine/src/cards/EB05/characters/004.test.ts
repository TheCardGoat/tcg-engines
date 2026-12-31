import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-004 Baby 5", () => {
  test("reveals two selected Events without losing them, then draws two", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-004", "EB05-008", "EB05-009", "EB05-029", "EB05-003"],
      activeDon: 4,
    });
    const south = engine.asSouth();
    south.play("EB05-004");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostRevealFromHand").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected Event reveal");
    const events = ["EB05-008", "EB05-009", "EB05-029"].map((c) => south.findInZone("hand", c));
    expect(pick.candidates.map((c) => c.ref.id)).toEqual(events);
    south.choose("effectCostRevealFromHand", events.slice(1));
    const reveal = engine
      .asNorth()
      .view()
      .logs.find((l) => l.message.includes("from hand.") && l.message.includes("reveals"));
    expect(reveal?.message).toContain("Fight and Die with Me");
    expect(reveal?.message).toContain("Kimono Sleeve Cage");
    expect(reveal?.message).not.toContain("Now's Your Chance");
    expect(south.view().players.south.hand.map((c) => c.instanceId)).toEqual(
      expect.arrayContaining(events),
    );
    expect(south.view().players.south.handCount).toBe(6);
    expect(south.view().players.south.deckCount).toBe(8);
  });

  test("declining the reveal leaves both Events in hand and the deck intact", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-004", "EB05-008", "EB05-009"],
      activeDon: 4,
    }).asSouth();
    south.play("EB05-004");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("cannot pay with only one Event", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-004", "EB05-009", "EB05-003"],
      activeDon: 4,
    }).asSouth();
    south.play("EB05-004");
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.deckCount).toBe(10);
  });

  test("a battle K.O. plays a Character of up to 6000 power rested", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["EB05-026"] },
      { character: [{ cardId: "EB05-004", rested: true }], hand: ["EB05-032", "EB05-015"] },
    );
    const north = engine.asNorth();
    engine.asSouth().attack("EB05-026", "EB05-004");
    north.chooseCounter();
    const play = north.pendingDecision("effectPlaySelection").steps[0];
    if (play?.kind !== "selectEntity") throw new Error("Expected K.O. play");
    expect(play.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      north.findInZone("hand", "EB05-032"),
    ]);
    north.choosePlay("EB05-032");
    expect(north.view().players.north.characters[0]).toMatchObject({
      cardId: "EB05-032",
      rested: true,
    });
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-004");
  });
});
