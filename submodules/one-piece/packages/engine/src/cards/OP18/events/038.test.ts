import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-038 Shoot Down That Flag.", () => {
  test("looks at five privately, reveals Sogeking and orders the other cards at the bottom", () => {
    const engine = OnePieceTestEngine.create({
      hand: ["OP18-038"],
      activeDon: 1,
      deck: ["EB02-024", "OP18-039", "OP18-035", "OP18-003", "OP18-010", "OP18-016"],
    });
    const south = engine.asSouth(),
      north = engine.asNorth();
    const sogeking = south.findInZone("deck", "EB02-024");
    const sixth = south.findInZone("deck", "OP18-016");
    const order = ["OP18-010", "OP18-003", "OP18-035", "OP18-039"].map((id) =>
      south.findInZone("deck", id),
    );
    south.play("OP18-038");
    const step = south.pendingDecision("effectSearchSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Missing five-card search");
    expect(step.candidates.filter((c) => c.legal).map((c) => c.ref.id)).toEqual([
      sogeking,
      order[3],
      order[0],
    ]);
    expect(step.candidates.map((c) => c.ref.id)).not.toContain(sixth);
    expect(north.view().logs.some((l) => l.message.includes("Sogeking"))).toBe(false);
    south.chooseSearch(sogeking);
    south.orderCards("effectSearchRemainderOrder", order);
    expect(south.view().players.south.hand[0]?.instanceId).toBe(sogeking);
    expect(north.view().logs.some((l) => l.message.includes("reveals Sogeking"))).toBe(true);
    // Deck order is private. Check the physical cards in the saved match.
    expect(engine.getState().players.south.deck).toEqual([sixth, ...order]);
  });
  test("the Life Trigger draws without searching", () => {
    const engine = OnePieceTestEngine.create({}, { life: ["OP18-038"] });
    const north = engine.asNorth();
    engine.asSouth().attack(engine.asSouth().leader(), north.leader());
    north.activateLifeTrigger();
    expect(north.view().players.north.deckCount).toBe(9);
    expect(north.view().players.north.handCount).toBe(1);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-038");
  });
});
