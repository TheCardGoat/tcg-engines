import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-041 Ms. All Sunday", () => {
  test("a Former Baroque Works Character at 3000 base power triggers a mandatory draw and opponent's discard", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-003", "OP18-035"] },
      { leaderCardId: "OP18-041", character: [{ cardId: "OP18-047", rested: true }] },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), "OP18-047");
    expect(north.view().players.north.handCount).toBe(1);
    expect(north.view().players.north.trash[0]?.cardId).toBe("OP18-047");
    const discard = south.pendingDecision("effectTrashFromHandSelection").steps[0];
    if (discard?.kind !== "selectEntity") throw new Error("Missing opponent discard");
    expect(discard.candidates.map((c) => c.ref.id)).toEqual(
      south.view().players.south.hand.map((c) => c.instanceId),
    );
    south.trashFromHand("OP18-035");
    expect(south.view().players.south.trash[0]?.cardId).toBe("OP18-035");
    expect(south.view().players.south.hand[0]?.cardId).toBe("OP18-003");
  });
  test("an effect K.O. draws even with an empty opposing hand and the next K.O. can draw again", () => {
    const engine = OnePieceTestEngine.create(
      { hand: ["OP18-040"], activeDon: 4 },
      {
        leaderCardId: "OP18-041",
        character: [
          { cardId: "OP18-044", rested: true },
          { cardId: "OP18-051", rested: true },
        ],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.play("OP18-040");
    south.chooseTargets("OP18-044");
    expect(north.view().players.north.handCount).toBe(1);
    south.attack(south.leader(), "OP18-051");
    expect(north.view().players.north.handCount).toBe(2);
    expect(south.view().players.south.handCount).toBe(0);
  });
  test("a 2000-base-power Baroque Works Character and a different type do not qualify", () => {
    const engine = OnePieceTestEngine.create(
      { character: ["OP18-003"] },
      {
        leaderCardId: "OP18-041",
        character: [
          { cardId: "OP04-066", rested: true },
          { cardId: "OP18-035", rested: true },
        ],
      },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    south.attack(south.leader(), "OP04-066");
    south.attack("OP18-003", "OP18-035");
    expect(north.view().players.north.trash).toHaveLength(2);
    expect(north.view().players.north.handCount).toBe(0);
  });
});
