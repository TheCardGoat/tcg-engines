import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("P-160 Nefeltari Vivi", () => {
  test("finds only Wisdom in the first five and lets the player discard the revealed card", () => {
    const engine = OnePieceTestEngine.create({
      activeDon: 3,
      hand: ["P-160", "OP18-073"],
      deck: ["OP18-003", "OP18-005", "OP18-062", "OP18-067", "OP18-090", "OP18-011"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const cat = south.findInZone("deck", "OP18-003");
    south.play("P-160");
    const selection = south.pendingDecision("effectSearchSelection").steps[0];
    if (selection?.kind !== "selectEntity") throw new Error("Missing Wisdom search");
    expect(
      selection.candidates.filter((card) => card.legal).map((card) => card.publicInfo?.cardId),
    ).toEqual(["OP18-003"]);
    expect(north.view().logs.some((entry) => entry.message.includes("Sea Cat"))).toBe(false);
    south.chooseSearch(cat);
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-090", "OP18-067", "OP18-005", "OP18-062"].map((id) => south.findInZone("deck", id)),
    );
    expect(north.view().logs.some((entry) => entry.message.includes("reveals Sea Cat"))).toBe(true);
    south.trashFromHand(cat);
    expect(south.findInZone("trash", "OP18-003")).toBe(cat);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-073"]);
    for (const next of ["OP18-011", "OP18-090"]) {
      south.endTurn();
      north.endTurn();
      expect(south.view().players.south.hand.at(-1)?.cardId).toBe(next);
    }
  });

  test("choosing no Wisdom card still requires a discard", () => {
    const south = OnePieceTestEngine.create({
      hand: ["P-160", "OP18-073", "OP18-067"],
      deck: ["OP18-090", "OP18-003"],
      activeDon: 3,
    }).asSouth();
    south.play("P-160");
    south.chooseNoSearch();
    south.orderCards(
      "effectSearchRemainderOrder",
      ["OP18-003", "OP18-090"].map((id) => south.findInZone("deck", id)),
    );
    south.trashFromHand("OP18-073");
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-073"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
  });

  test.each([2, 3])("the Life trigger uses the %i remaining cards after damage", (remaining) => {
    const engine = OnePieceTestEngine.create(
      {},
      {
        life: ["P-160", ...Array<string>(remaining).fill("OP18-073")],
        hand: ["OP18-090", "OP18-067"],
        deck: ["OP18-003", "OP18-002"],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const vivi = north.findInZone("life", "P-160");
    south.attack(south.leader(), north.leader());
    north.chooseCounter();
    north.activateLifeTrigger();
    expect(north.view().players.north.lifeCount).toBe(remaining);
    expect(north.view().players.north.characters.some((c) => c?.instanceId === vivi)).toBe(
      remaining === 2,
    );
    if (remaining === 2) {
      north.chooseSearch("OP18-003");
      north.trashFromHand("OP18-090");
      expect(north.view().players.north.hand.map((c) => c.cardId)).toEqual([
        "OP18-067",
        "OP18-003",
      ]);
    } else {
      expect(north.view().players.north.trash.some((c) => c.instanceId === vivi)).toBe(true);
    }
    expect(north.hasPendingChoice()).toBe(false);
  });
});
