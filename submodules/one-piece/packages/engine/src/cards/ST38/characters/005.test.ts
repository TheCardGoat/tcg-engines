import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-005 Miss Doublefinger(Zala)", () => {
  test("orders the top three together, then draws and discards on play", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["ST38-005", "ST38-002"],
      activeDon: 4,
      deck: ["ST38-003", "ST38-004", "ST38-006", "ST38-014"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const top = ["ST38-003", "ST38-004", "ST38-006"].map((c) => south.findInZone("deck", c));
    south.play("ST38-005");
    const step = south.pendingDecision("effectRearrangeDeckOrder").steps[0];
    if (step?.kind !== "orderItems") throw new Error("Expected top-three order");
    expect(step.candidates.map((c) => c.ref.id)).toEqual(top);
    expect(north.view().decisions).toEqual([]);
    south.orderCards("effectRearrangeDeckOrder", top.reverse());
    const position = south.pendingDecision("effectRearrangeDeckPosition").steps[0];
    if (position?.kind !== "chooseOption")
      throw new Error("Expected a single top or bottom decision");
    expect(position.options.map((o) => o.id)).toEqual(["top", "bottom"]);
    south.chooseOption("effectRearrangeDeckPosition", "top");
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-002", "ST38-006"]);
    south.trashFromHand("ST38-002");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-002"]);
  });
  test("blocking a stronger attack triggers a bottom order on K.O. before drawing and discarding", () => {
    const engine = OnePieceTestEngine.create(
      {
        character: ["ST38-005"],
        life: 3,
        hand: ["OP18-065"],
        deck: ["ST38-003", "ST38-004", "ST38-006", "ST38-014"],
      },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack("OP18-073", south.leader());
    south.chooseBlocker("ST38-005");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-005"]);
    south.orderCards(
      "effectRearrangeDeckOrder",
      ["ST38-006", "ST38-003", "ST38-004"].map((c) => south.findInZone("deck", c)),
    );
    south.chooseOption("effectRearrangeDeckPosition", "bottom");
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("ST38-014");
    south.trashFromHand("OP18-065");
    north.endTurn();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-014", "ST38-006"]);
  });
});
