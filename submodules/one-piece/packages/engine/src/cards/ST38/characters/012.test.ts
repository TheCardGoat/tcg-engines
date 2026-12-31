import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("ST38-012 Mr.4(Babe)", () => {
  test("orders two Baroque Works cards under the deck and keeps the power increase through the opposing turn", () => {
    const engine = OnePieceTestEngine.create({
      character: ["ST38-012"],
      trash: ["ST38-015", "OP02-064", "ST38-002", "ST38-014", "OP18-073"],
      deck: ["ST38-013"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const ordered = [south.findInZone("trash", "OP02-064"), south.findInZone("trash", "ST38-015")];
    south.activateMain("ST38-012");
    south.acceptOptional();
    const step = south.pendingDecision("effectCostReturnTrashToDeck").steps[0];
    if (step?.kind !== "payCost") throw new Error("Expected ordered Baroque Works payment");
    expect(step.candidates.map((c) => c.ref.id)).toEqual(
      ["ST38-015", "OP02-064", "ST38-002", "ST38-014"].map((c) => south.findInZone("trash", c)),
    );
    south.orderCards("effectCostReturnTrashToDeck", ordered);
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual([
      "ST38-002",
      "ST38-014",
      "OP18-073",
    ]);
    south.expectFailure({
      type: "activateEffect",
      sourceInstanceId: south.findOnField("ST38-012"),
      trigger: "activateMain",
    });
    south.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(8000);
    north.endTurn();
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["ST38-013"]);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand.at(-1)?.instanceId).toBe(ordered[0]);
    expect(south.findInZone("deck", "ST38-015")).toBe(ordered[1]);
  });
  test("declining retains both eligible cards and the printed power", () => {
    const south = OnePieceTestEngine.create({
      character: ["ST38-012"],
      trash: ["ST38-002", "ST38-014"],
    }).asSouth();
    south.activateMain("ST38-012");
    south.declineOptional();
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["ST38-002", "ST38-014"]);
    expect(south.view().players.south.characters[0]?.power).toBe(6000);
  });
});
