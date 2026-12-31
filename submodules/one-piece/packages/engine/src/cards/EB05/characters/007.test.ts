import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-007 Monet", () => {
  test("counts Events and Punk Hazard cards together and reveals only the three selected cards", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-007", "EB05-009", "EB05-029", "EB05-004", "OP01-065", "EB05-003"],
      activeDon: 2,
    });
    const south = engine.asSouth();
    south.play("EB05-007");
    south.acceptOptional();
    const pick = south.pendingDecision("effectCostRevealFromHand").steps[0];
    if (pick?.kind !== "payCost") throw new Error("Expected Monet's reveal");
    const allowed = ["EB05-009", "EB05-029", "EB05-004", "OP01-065"].map((c) =>
      south.findInZone("hand", c),
    );
    expect(pick.candidates.map((c) => c.ref.id)).toEqual(allowed);
    south.choose("effectCostRevealFromHand", allowed.slice(0, 3));
    const reveal = engine
      .asNorth()
      .view()
      .logs.find((l) => l.message.includes("from hand.") && l.message.includes("reveals"));
    expect(reveal?.message).toContain("Baby 5");
    expect(reveal?.message).toContain("Kimono Sleeve Cage");
    expect(reveal?.message).not.toContain("Vergo");
    expect(south.view().players.south.handCount).toBe(6);
    expect(south.view().players.south.deckCount).toBe(9);
  });

  test("declining the draw still gives Monet +5000 only through the opponent's next End Phase", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["EB05-007", "EB05-009", "EB05-029", "EB05-004"],
      activeDon: 2,
    });
    const south = engine.asSouth();
    south.play("EB05-007");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(3);
    expect(south.view().players.south.characters[0]?.power).toBe(1000);
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    engine.asNorth().endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(1000);
  });
});
