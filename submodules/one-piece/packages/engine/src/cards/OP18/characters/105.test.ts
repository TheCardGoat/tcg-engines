import { describe, expect, test } from "vite-plus/test";
import { OnePieceTestEngine } from "../../../index.ts";

describe("OP18-105 Spandam", () => {
  test("activates only the revealed CP card's Trigger, returns it to hand, and trashes Spandam", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-105", "OP18-073"],
        hand: ["OP18-115", "OP18-110", "OP03-086", "OP18-073"],
        deck: ["OP18-090", "OP18-067"],
      },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    const event = south.findInZone("hand", "OP18-115");
    const spandam = south.findInZone("life", "OP18-105");
    const target = north.findOnField("OP18-073");
    north.attack(north.leader(), south.leader());
    south.chooseCounter();
    south.activateLifeTrigger();
    const step = south.pendingDecision("effectRevealFromHandSelection").steps[0];
    if (step?.kind !== "selectEntity") throw new Error("Expected CP reveal");
    expect(step.candidates.map((c) => c.ref.id)).toEqual([
      event,
      south.findInZone("hand", "OP18-110"),
    ]);
    south.choose("effectRevealFromHandSelection", [event]);
    expect(south.view().players.south.hand.at(-1)?.cardId).toBe("OP18-090");
    south.chooseTargets(target);
    expect(north.findInZone("deck", "OP18-073")).toBe(target);
    expect(south.findInZone("hand", "OP18-115")).toBe(event);
    expect(south.findInZone("trash", "OP18-105")).toBe(spandam);
    expect(north.view().logs.some((l) => l.message.includes("Ten Finger Pistol"))).toBe(true);
    expect(north.view().players.south.hand.every((c) => c.hidden)).toBe(true);
  });
  test("one eligible reveal activates automatically without a second hand choice", () => {
    const engine = OnePieceTestEngine.create(
      {
        leaderCardId: "OP18-079",
        life: ["OP18-105", "OP18-073"],
        hand: ["OP18-115"],
        deck: ["OP18-090", "OP18-067"],
      },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.choose("effectRevealFromHandSelection", ["OP18-115"]);
    expect(south.view().players.south.hand.map((c) => c.cardId)).toEqual(["OP18-115", "OP18-090"]);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-105"]);
    expect(south.hasPendingChoice()).toBe(false);
  });
  test("revealing zero keeps the eligible card hidden and activates no effect", () => {
    const engine = OnePieceTestEngine.create(
      { leaderCardId: "OP18-079", life: ["OP18-105", "OP18-073"], hand: ["OP18-115"] },
      { character: ["OP18-073"] },
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    south.choose("effectRevealFromHandSelection", []);
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.hasPendingChoice()).toBe(false);
    expect(north.view().logs.some((l) => l.message.includes("Ten Finger Pistol"))).toBe(false);
  });
  test("a non-CP Leader cannot reveal a card", () => {
    const engine = OnePieceTestEngine.create(
      { life: ["OP18-105", "OP18-073"], hand: ["OP18-115"] },
      {},
      { activeSeat: "north" },
    );
    const south = engine.asSouth(),
      north = engine.asNorth();
    north.attack(north.leader(), south.leader());
    south.activateLifeTrigger();
    expect(south.hasPendingChoice()).toBe(false);
    expect(south.view().players.south.handCount).toBe(1);
    expect(south.view().players.south.trash.map((c) => c.cardId)).toEqual(["OP18-105"]);
  });
});
