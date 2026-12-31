import { describe, expect, it } from "vite-plus/test";
import {
  prm01DavidMartinezBuiltDifferent as david,
  prm01RebeccaHavingAMoment as rebecca,
} from "@tcg/cyberpunk-cards";
import { CyberpunkTestEngine, P1, P2 } from "../../testing/index.ts";

function fixture(eddies = 1) {
  const engine = CyberpunkTestEngine.createWithFixture({
    legendArea: [
      { card: david, faceDown: true },
      { card: rebecca, faceDown: true },
    ],
    eddies,
  });
  engine.spendAllLegends();
  return engine;
}

describe("David Martinez — Built Different (CR 11.14)", () => {
  it("uses the publisher's textless PRM01 printing with no numeric attributes", () => {
    expect(david).toMatchObject({
      name: "David Martinez",
      type: "legend",
      color: "blue",
      ram: null,
      cost: null,
      power: null,
      printNumber: "003",
      abilities: [],
      classifications: [],
      hasSellTag: false,
    });
    expect(david.rulesText).toBeUndefined();
  });

  it("keeps the identity hidden from the Rival before the Call", () => {
    const engine = fixture();
    const id = engine.getCard(david, "legendArea", P1).instanceId;
    expect(engine.getFilteredView(P2).players[P1]?.zones.legendArea).toContainEqual(
      expect.objectContaining({ instanceId: id, faceDown: true, cardName: null }),
    );
  });

  it("can be Called for one Eddie and shows its identity to the Rival", () => {
    const engine = fixture();
    engine.callLegend(david);
    expect(engine.getEddies(P1)).toBe(0);
    expect(engine.getFilteredView(P2).players[P1]?.zones.legendArea).toContainEqual(
      expect.objectContaining({ definitionId: david.id, faceDown: false }),
    );
    expect(engine.getCard(rebecca, "legendArea", P1).meta.faceDown).toBe(true);
  });

  it("preserves the spent orientation through a Call (11.14.1.3)", () => {
    const engine = fixture();
    engine.callLegend(david);
    expect(engine.getCard(david, "legendArea", P1).meta).toMatchObject({
      spent: true,
      faceDown: false,
    });
  });

  it("logs the public Call without a card-specific trigger or choice", () => {
    const engine = fixture();
    engine.callLegend(david);
    expect(engine.getLastActionLog()).toMatchObject({
      messageKey: "move.callLegend",
      params: { legendName: david.displayName },
      playerId: P1,
    });
    expect(engine.getState().G.turnMetadata.pendingChoice).toBeUndefined();
  });

  it("cannot use a second Main Phase Call on a different Legend", () => {
    const engine = fixture(2);
    engine.callLegend(david);
    expect(engine.expectFailure(() => engine.callLegend(rebecca)).errorCode).toBe("ALREADY_CALLED");
    expect(engine.getEddies(P1)).toBe(1);
  });

  it("rejects a Call without a payment source and keeps David hidden", () => {
    const engine = fixture(0);
    expect(engine.expectFailure(() => engine.callLegend(david)).errorCode).toBe(
      "INSUFFICIENT_EDDIES",
    );
    expect(engine.getCard(david, "legendArea", P1).meta.faceDown).toBe(true);
  });

  it("does not grant a Go Solo action to a textless Legend", () => {
    const engine = fixture(10);
    engine.callLegend(david);
    expect(engine.getPrompt(P1).availableMoves.map((m) => m.moveId)).not.toContain("goSolo");
  });
});
