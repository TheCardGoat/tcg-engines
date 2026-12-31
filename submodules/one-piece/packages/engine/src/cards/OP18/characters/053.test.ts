import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-053 Mr.7 & Miss.Father'sDay", () => {
  test.each(["top", "bottom"])("privately orders exactly three cards at the %s", (position) => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-053"],
      activeDon: 2,
      deck: ["OP18-003", "OP18-035", "OP18-006", "OP18-016"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const [first, second, third, fourth] = ["OP18-003", "OP18-035", "OP18-006", "OP18-016"].map(
      (id) => south.findInZone("deck", id),
    );
    south.play("OP18-053");
    const step = south.pendingDecision("effectRearrangeDeckOrder").steps[0];
    if (step?.kind !== "orderItems") throw new Error("Missing top-three order");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([first, second, third]);
    expect(north.view().decisions).toEqual([]);
    const order = [third!, first!, second!];
    south.orderCards("effectRearrangeDeckOrder", order);
    south.chooseOption("effectRearrangeDeckPosition", position);
    // The submitted deck order is not exposed by player projections.
    expect(engine.getState().players.south.deck).toEqual(
      position === "top" ? [...order, fourth] : [fourth, ...order],
    );
    expect(north.view().logs.some((l) => l.message.includes("Sea Cat"))).toBe(false);
  });
  test("one DON!! grants an extra 1000 power that remains through the opponent's turn", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-053"], activeDon: 1 }).asSouth();
    expect(south.view().players.south.characters[0]?.power).toBe(3000);
    south.attachDon("OP18-053");
    expect(south.view().players.south.characters[0]?.power).toBe(5000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(4000);
  });
});
