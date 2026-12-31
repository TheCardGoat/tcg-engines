import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-051 Mr.4 & Miss.MerryChristmas", () => {
  test("pays five DON!! and lets the owner order a cost-six and cost-five Character at deck bottom", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-051"], activeDon: 8 },
      { character: ["OP18-016", "OP18-003", "OP03-122"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-051");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(7);
    const six = north.findOnField("OP18-016"),
      five = north.findOnField("OP18-003"),
      source = south.findOnField("OP18-051");
    const first = south.pendingDecision("effectTargetSelection").steps[0];
    if (first?.kind !== "selectEntity") throw new Error("Missing first target");
    expect(first.candidates.map((c) => c.ref.id)).toEqual([source, six, five]);
    south.chooseTargets(six);
    expect(north.view().players.north.characters[0]?.instanceId).toBe(six);
    const second = south.pendingDecision("effectTargetSelection").steps[0];
    if (second?.kind !== "selectEntity") throw new Error("Missing second target");
    expect(second.candidates.map((c) => c.ref.id)).toEqual([source, five]);
    south.chooseTargets(five);
    north.orderCards("effectReturnToDeckOwnerOrder", [five, six]);
    // The order of these opposing cards is private after the move.
    expect(engine.getState().players.north.deck.slice(-2)).toEqual([five, six]);
    expect(north.view().players.north.characters[2]?.cardId).toBe("OP03-122");
    south.attachDon(source);
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
  });
  test("can return one Character to each owner's deck", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-051"], character: ["OP18-003"], activeDon: 7 },
      { character: ["OP18-016"] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-051");
    south.acceptOptional();
    south.chooseTargets("OP18-016");
    south.chooseTargets("OP18-003");
    expect(south.view().players.south.deckCount).toBe(11);
    expect(north.view().players.north.deckCount).toBe(11);
    expect(south.view().players.south.characters[0]).toBeNull();
    expect(north.view().players.north.characters[0]).toBeNull();
  });
  test("declining the payment spends only the printed cost and moves no Characters", () => {
    const south = OnePieceTestEngine.create(
      { hand: ["OP18-051"], activeDon: 7 },
      { character: ["OP18-003"] },
    ).asSouth();
    south.play("OP18-051");
    south.declineOptional();
    expect(south.view().players.south.activeDon).toBe(5);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-003");
  });
});
