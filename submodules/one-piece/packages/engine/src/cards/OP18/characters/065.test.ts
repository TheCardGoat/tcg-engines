import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-065 Saint Gunko", () => {
  test("plays a Celestial Dragons Character with at most 6000 power from trash", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-065"],
      activeDon: 10,
      trash: ["OP18-083", "OP18-119", "OP18-067", "OP18-097"],
    }).asSouth();
    const card = south.findInZone("trash", "OP18-083");
    south.play("OP18-065");
    south.acceptOptional();
    expect(south.view().players.south.restedDon).toBe(9);
    const step = south.pendingDecision("effectPlaySelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected Character play");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([card]);
    south.choosePlay(card);
    expect(south.findOnField("OP18-083")).toBe(card);
    expect(south.view().players.south.trash).toHaveLength(3);
  });
  test("declining keeps DON!! and the eligible card in trash", () => {
    const south = OnePieceTestEngine.create({
      hand: ["OP18-065"],
      activeDon: 10,
      trash: ["OP18-083"],
    }).asSouth();
    south.play("OP18-065");
    south.declineOptional();
    expect(south.view().players.south.restedDon).toBe(10);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-083"]);
  });
  test("blocks a Leader attack and survives at 11000 power", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-065"], life: 3 },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth();
    engine.asNorth().attack("OP18-062", south.leader());
    south.chooseBlocker("OP18-065");
    expect(south.view().players.south.lifeCount).toBe(3);
    expect(south.view().players.south.characters[0]?.rested).toBe(true);
  });
});
