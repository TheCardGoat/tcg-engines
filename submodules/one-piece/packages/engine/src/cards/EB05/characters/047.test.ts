import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-047 Ripley", () => {
  test("pays four DON!!, gains twelve cost on the field and can play the card just discarded", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-047", "EB05-041"],
      activeDon: 4,
      trash: ["EB05-003", "EB01-025", "EB05-009"],
    }).asSouth();
    const koala = south.findInZone("hand", "EB05-041");
    south.play("EB05-047");
    expect(south.view().players.south.restedDon).toBe(4);
    expect(south.view().players.south.characters[0]?.cost).toBe(16);
    south.acceptOptional();
    const pick = south.pendingDecision("effectPlaySelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected low-cost Characters in trash");
    expect(
      pick.candidates
        .filter((c) => c.legal)
        .map((c) => c.ref.id)
        .sort(),
    ).toEqual([koala, south.findInZone("trash", "EB05-003")].sort());
    south.choosePlay(koala);
    expect(south.view().players.south.characters[1]?.instanceId).toBe(koala);
    expect(south.view().players.south.trash).toHaveLength(3);
  });

  test("declining the discard leaves the trash untouched but still gains cost", () => {
    const south = OnePieceTestEngine.create({
      hand: ["EB05-047", "EB05-041"],
      activeDon: 4,
      trash: ["EB05-003"],
    }).asSouth();
    south.play("EB05-047");
    south.declineOptional();
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.trash[0]?.cardId).toBe("EB05-003");
    expect(south.view().players.south.characters[0]?.cost).toBe(16);
  });
});
