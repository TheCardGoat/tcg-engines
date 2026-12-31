import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-050 Atlas", () => {
  test("reveals a Wisdom card from the top four and orders the others under the fifth card", () => {
    const engine = OnePieceTestEngine.create({
      activeDon: 1,
      hand: ["EB05-050"],
      deck: ["EB05-003", "EB05-015", "EB05-041", "EB05-009", "EB01-041"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const bottom = ["EB05-009", "EB05-041", "EB05-015"].map((c) => south.findInZone("deck", c));
    south.play("EB05-050");
    const pick = south.pendingDecision("effectSearchSelection").steps[0];
    if (pick?.kind !== "selectEntity") throw new Error("Expected Wisdom search");
    expect(pick.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "EB05-003",
    ]);
    south.chooseSearch("EB05-003");
    south.orderCards("effectSearchRemainderOrder", bottom);
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-003");
    expect(north.view().logs.some((l) => l.message.includes("reveals Pasia"))).toBe(true);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[1]?.cardId).toBe("EB01-041");
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[2]?.instanceId).toBe(bottom[0]);
  });

  test("Life Trigger performs the Wisdom search without playing Atlas", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-050"], deck: ["EB05-015", "EB05-041", "EB05-009", "EB05-003", "EB01-041"] },
    );
    const south = engine.asSouth();
    const north = engine.asNorth();
    const bottom = ["EB05-041", "EB05-009", "EB05-015"].map((c) => north.findInZone("deck", c));
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.chooseSearch("EB05-003");
    north.orderCards("effectSearchRemainderOrder", bottom);
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-003");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-050");
    expect(north.view().players.north.characters.filter(Boolean)).toHaveLength(0);
  });
});
