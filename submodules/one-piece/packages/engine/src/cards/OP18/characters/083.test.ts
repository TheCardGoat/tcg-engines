import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-083 Saint Killingham", () => {
  test("plays only Sleeptids from trash on the controller's turn", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-083"],
      activeDon: 5,
      trash: ["OP18-093", "OP18-092"],
    }).asSouth();
    const sleeptids = south.findInZone("trash", "OP18-093");
    south.play("OP18-083");
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Sleeptids choice");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([sleeptids]);
    south.choosePlay(sleeptids);
    expect(south.findOnField("OP18-093")).toBe(sleeptids);
  });
  test("trashes two to replay itself on the opponent's turn without playing Sleeptids", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-073", "OP18-062"], character: ["OP18-083"], trash: ["OP18-093"] },
      { hand: ["OP18-115"], activeDon: 4 },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const killingham = south.findOnField("OP18-083");
    north.play("OP18-115");
    north.chooseTargets(killingham);
    south.acceptOptional();
    expect(south.findOnField("OP18-083")).toBe(killingham);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual([
      "OP18-093",
      "OP18-073",
      "OP18-062",
    ]);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("declining the battle K.O. payment keeps both cards in hand", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-065", "OP18-119"], character: [{ cardId: "OP18-083", rested: true }] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-073", "OP18-083");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(2);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-083"]);
  });
});
