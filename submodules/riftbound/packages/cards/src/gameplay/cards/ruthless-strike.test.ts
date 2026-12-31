import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const strike = "ven-008-166",
  unit = "ogn-088-298",
  fodder = "ogn-219-298",
  rune = "ogn-007-298",
  wind = "ogn-064-298",
  calm = "ogn-042-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [strike, fodder],
        board: [
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [wind],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: fodder },
          ...Array.from({ length: 6 }, () => ({ cardId: calm })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

describe("Ruthless Strike", () => {
  it.each([false, true])("deals a single damage instance with optional payment=%s", (paid) => {
    const g = setup(),
      target = g.id("p2", unit, "board"),
      cost = g.id("p1", fodder, "hand");
    g.playerOne.energy(3);
    const action = {
      type: "play" as const,
      card: g.id("p1", strike, "hand"),
      targets: [[target]],
      costs: [paid ? [cost] : []],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(cost).zone).toBe(paid ? "trash" : "hand");
    expect(g.card(target).damage).toBe(0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).damage).toBe(paid ? 5 : 3);
    const events = g.state.events.filter((e) => e.type === "damage" && e.card === target);
    expect(events).toHaveLength(1);
  });
  it("can choose a friendly battlefield unit", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", strike, "hand"), { targets: [[id]], costs: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).damage).toBe(3);
  });
  it("rejects base targets and invalid discard payments atomically", () => {
    const g = setup();
    g.playerOne.energy(3);
    const card = g.id("p1", strike, "hand"),
      cost = g.id("p1", fodder, "hand"),
      target = g.id("p2", unit, "board");
    g.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[g.id("p2", fodder, "board")]],
      costs: [[cost]],
    });
    for (const costs of [[[card]], [[g.id("p2", wind, "hand")]], [[cost, cost]]])
      g.playerOne.expectFailure({ type: "play", card, targets: [[target]], costs });
    expect(g.card(cost).zone).toBe("hand");
    expect(g.playerOne.state.energy).toBe(3);
  });
  it("keeps the paid discard when the spell is countered", () => {
    const g = setup(),
      card = g.id("p1", strike, "hand"),
      cost = g.id("p1", fodder, "hand"),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(3);
    g.playerOne.play(card, { targets: [[target]], costs: [[cost]] });
    g.pass();
    g.playerTwo.energy(3);
    g.playerTwo.power(calm, 2);
    g.playerTwo.play(g.id("p2", wind, "hand"), { targets: [[card]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(cost).zone).toBe("trash");
    expect(g.card(target).damage).toBe(0);
  });
});
