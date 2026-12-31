import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-012 Pincers", () => {
  test("attacking can only boost a friendly Character with both types until turn end", () => {
    const south = OnePieceTestEngine.create(
      { character: ["OP18-012", "OP18-003", "OP18-025", "OP18-006"] },
      { character: ["OP18-010"] },
    ).asSouth();
    south.attack("OP18-012", south.opponentLeader());
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing power targets");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      south.findOnField("OP18-012"),
      south.findOnField("OP18-003"),
    ]);
    south.chooseTargets("OP18-003");
    expect(south.view().players.south.characters[1]?.power).toBe(7000);
    expect(south.view().players.south.characters[0]?.power).toBe(0);
    south.endTurn();
    expect(south.view().players.south.characters[1]?.power).toBe(6000);
  });
  test("Pincers can decline the bonus even when it could boost itself", () => {
    const south = OnePieceTestEngine.create({ character: ["OP18-012"] }).asSouth();
    south.attack("OP18-012", south.opponentLeader());
    south.chooseNoTargets();
    expect(south.view().players.south.characters[0]).toMatchObject({ power: 0, rested: true });
  });
});
