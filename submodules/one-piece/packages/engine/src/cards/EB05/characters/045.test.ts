import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-045 Ms. Monday", () => {
  test("FAQ — can K.O. herself and reveal a Former Baroque Works card while trashing the other two", () => {
    const south = OnePieceTestEngine.create({
      activeDon: 2,
      hand: ["EB05-045"],
      character: ["OP09-056", "EB05-041"],
      deck: ["EB05-044", "EB05-032", "ST25-003", "EB05-048"],
    }).asSouth();
    south.play("EB05-045");
    const ko = south.pendingDecision("effectTargetSelection").steps[0];
    if (ko?.kind !== "selectEntity") throw new Error("Expected Baroque Works K.O.");
    expect(ko.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      south.findOnField("OP09-056"),
      south.findOnField("EB05-045"),
    ]);
    south.chooseTargets("EB05-045");
    const search = south.pendingDecision("effectSearchSelection").steps[0];
    if (search?.kind !== "selectEntity") throw new Error("Expected Baroque Works search");
    expect(search.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "EB05-044",
      "ST25-003",
    ]);
    south.chooseSearch("ST25-003");
    expect(south.view().players.south.hand[0]?.cardId).toBe("ST25-003");
    expect(new Set(south.view().players.south.trash.map((c) => c.cardId))).toEqual(
      new Set(["EB05-032", "EB05-044", "EB05-045"]),
    );
    expect(south.view().players.south.deckCount).toBe(1);
  });

  test("FAQ — choosing no K.O. leaves Ms. Monday in play and skips the search", () => {
    const south = OnePieceTestEngine.create({ activeDon: 2, hand: ["EB05-045"] }).asSouth();
    south.play("EB05-045");
    south.chooseNoTargets();
    expect(south.view().players.south.characters[0]?.cardId).toBe("EB05-045");
    expect(south.view().players.south.deckCount).toBe(10);
    expect(south.hasPendingChoice()).toBe(false);
  });
});
