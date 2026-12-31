import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const spell = "rad-032-167",
  gear = "ogn-090-298",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, gear],
        board: [{ cardId: unit }, { cardId: "unl-t05" }, { cardId: rune }, { cardId: rune }],
      },
      p2: { board: [{ cardId: rune, ready: false }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Battle Preparations", () => {
  it("without Show Off grants only temporary Might", () => {
    const g = setup(),
      target = g.id("p1", unit, "board");
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[target], []] });
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[target])).toBe(6);
    expect(g.ids("p1", rune, "board").every((id) => !g.state.cards[id].ready)).toBe(true);
    g.playerOne.endTurn();
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
  it.each([0, 1, 2])("shows hand gear to ready up to two runes: %i", (count) => {
    const g = setup(),
      target = g.id("p1", unit, "board"),
      shown = g.id("p1", gear, "hand");
    g.playerOne.energy(2);
    const runes = g.ids("p1", rune, "board"),
      action = {
        type: "play" as const,
        card: g.id("p1", spell, "hand"),
        showOff: [[shown]],
        targets: [[target], runes.slice(0, count)],
      };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(runes.filter((id) => g.card(id).ready)).toHaveLength(count);
    expect(g.card(shown).zone).toBe("hand");
    expect(g.state.events).toContainEqual(
      expect.objectContaining({ type: "revealed", card: shown }),
    );
  });
  it("retains Show Off after the selected gear sacrifices itself in response", () => {
    const g = setup(),
      gold = g.id("p1", "unl-t05", "board"),
      target = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    const runes = g.ids("p1", rune, "board");
    g.playerOne.play(g.id("p1", spell, "hand"), { showOff: [[gold]], targets: [[target], runes] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.activate(gold, 0, { costs: [[gold]], costOrder: ["exhaust", 0] });
    g.settle();
    expect(g.card(gold).zone).not.toBe("board");
    expect(runes.every((id) => g.card(id).ready)).toBe(true);
  });
  it("enumerates the Show Off target variants and rejects extra targets without showing off", () => {
    const g = setup(),
      card = g.id("p1", spell, "hand"),
      shown = g.id("p1", gear, "hand"),
      target = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    const runes = g.ids("p1", rune, "board");
    g.playerOne.expectFailure({ type: "play", card, targets: [[target], runes] });
    const actions = [...suggestedActions(g.state, "p1")].filter(
      (a) => a.type === "play" && a.card === card,
    );
    expect(actions).toContainEqual(
      expect.objectContaining({
        type: "play",
        card,
        showOff: [[shown]],
        targets: [[target], runes],
      }),
    );
    g.playerOne.expectFailure({
      type: "play",
      card,
      showOff: [[target]],
      targets: [[target], runes],
    });
    g.playerOne.expectFailure({
      type: "play",
      card,
      showOff: [[shown]],
      targets: [[target], [...runes, g.id("p2", rune, "board")]],
    });
  });
});
