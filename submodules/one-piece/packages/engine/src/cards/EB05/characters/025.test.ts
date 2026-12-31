import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("EB05-025 Domino", () => {
  test("reveals one Impel Down card from the top three and puts the others at the bottom in order", () => {
    const engine = OnePieceTestEngine.create({
      activeDon: 2,
      hand: ["EB05-025"],
      deck: ["EB05-003", "EB05-024", "EB05-015", "EB05-028"],
    });
    const south = engine.asSouth();
    const north = engine.asNorth();
    const bottom = ["EB05-015", "EB05-003"].map((c) => south.findInZone("deck", c));
    south.play("EB05-025");
    const search = south.pendingDecision("effectSearchSelection").steps[0];
    if (search?.kind !== "selectEntity") throw new Error("Expected Impel Down search");
    expect(search.candidates.filter((c) => c.legal).map((c) => c.publicInfo?.cardId)).toEqual([
      "EB05-024",
    ]);
    south.chooseSearch("EB05-024");
    south.orderCards("effectSearchRemainderOrder", bottom);
    expect(south.view().players.south.hand[0]?.cardId).toBe("EB05-024");
    expect(north.view().logs.some((l) => l.message.includes("reveals Little Sadi"))).toBe(true);
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[1]?.cardId).toBe("EB05-028");
    south.endTurn();
    north.endTurn();
    expect(south.view().players.south.hand[2]?.instanceId).toBe(bottom[0]);
  });

  test("Life Trigger performs the same search without playing Domino", () => {
    const engine = OnePieceTestEngine.create(
      {},
      { life: ["EB05-025"], deck: ["EB05-015", "EB05-028", "EB05-003", "EB05-024"] },
    );
    const north = engine.asNorth();
    const south = engine.asSouth();
    const order = ["EB05-003", "EB05-015"].map((c) => north.findInZone("deck", c));
    south.attack(south.leader(), north.leader());
    north.activateLifeTrigger();
    north.chooseSearch("EB05-028");
    north.orderCards("effectSearchRemainderOrder", order);
    expect(north.view().players.north.hand[0]?.cardId).toBe("EB05-028");
    expect(north.view().players.north.trash[0]?.cardId).toBe("EB05-025");
    expect(north.view().players.north.characters.filter(Boolean)).toHaveLength(0);
  });
});
