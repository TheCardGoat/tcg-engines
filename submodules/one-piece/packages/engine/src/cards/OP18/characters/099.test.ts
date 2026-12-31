import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-099 Kaku", () => {
  test.each(["top", "bottom"] as const)(
    "places a CP card face-up at the %s of Life",
    (position) => {
      const engine = OnePieceTestEngine.create({
        hand: ["OP18-099", "OP18-102", "OP18-115", "OP18-073"],
        life: 2,
        activeDon: 7,
      });
      const south = engine.asSouth();
      const jerry = south.findInZone("hand", "OP18-102");
      south.play("OP18-099");
      const step = south.pendingDecision("effectTargetSelection").steps[0];
      if (step?.kind !== "selectEntity") throw new Error("Expected CP hand selection");
      expect(step.candidates.map((c) => c.ref.id)).toEqual([
        jerry,
        south.findInZone("hand", "OP18-115"),
      ]);
      south.chooseTargets(jerry);
      south.chooseOption("effectLifePosition", position);
      expect(south.view().players.south.handCount).toBe(2);
      expect(engine.asNorth().view().players.south.life[position === "top" ? 0 : 2]).toMatchObject({
        instanceId: jerry,
        cardId: "OP18-102",
        hidden: false,
      });
    },
  );
  test("the Life Trigger draws before choosing a cost-eight or cheaper Character from either side", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-099", "OP18-073"],
        character: ["OP18-102"],
        deck: ["OP18-067", "OP18-065", "OP18-090"],
      },
      { character: ["OP18-062", "OP18-081"], deck: ["OP18-073", "OP18-090"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const opponent = north.findOnField("OP18-062");
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-067"]);
    const step = south.pendingDecision("effectTargetSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected opposing or friendly Character");
    expect(new Set(step.candidates.map((c) => c.ref.id))).toEqual(
      new Set([opponent, south.findOnField("OP18-102")]),
    );
    south.chooseTargets(opponent);
    expect(north.findInZone("deck", "OP18-062")).toBe(opponent);
    north.endTurn();
    south.endTurn();
    expect(north.view().players.north.hand.at(-1)?.cardId).toBe("OP18-073");
  });
  test("a Leader without CP gets neither the draw nor the return", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-099", "OP18-073"] },
      { character: ["OP18-062"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.view().players.south.handCount).toBe(0);
    expect(south.view().players.north.characters[0]?.cardId).toBe("OP18-062");
    expect(south.hasPendingChoice()).toBe(false);
  });
});
