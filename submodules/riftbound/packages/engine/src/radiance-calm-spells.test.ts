import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const consult = "rad-025-167",
  burst = "rad-028-167",
  life = "rad-029-167",
  unit = "ogn-219-298",
  rune = "ogn-042-298",
  gear = "ogn-090-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [consult, burst, life],
        board: [
          { cardId: unit },
          { cardId: unit, ready: false },
          { cardId: gear },
          { cardId: rune },
        ],
        runeDeck: [rune, rune],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Radiance Calm spells", () => {
  it.each([false, true])("grants temporary Shield then predicts, recycling=%s", (recycle) => {
    const g = setup(),
      target = g.id("p2", unit, "board"),
      top = g.playerOne.state.deck[0];
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", consult, "hand"), { targets: [[target]] });
    g.settle();
    expect(keyword(g.state, g.card(target), "shield")).toBe(2);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    const action = { type: "chooseCards" as const, cards: recycle ? [top] : [] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.players.p1.deck[0] === top).toBe(!recycle);
    g.act("p1", { type: "endTurn" });
    expect(keyword(g.state, g.state.cards[target], "shield")).toBe(0);
  });
  it.each(["p1", "p2"] as const)(
    "Ki Burst exhausts a friendly unit to stun a %s unit",
    (player) => {
      const g = setup(),
        paid = g.id("p1", unit, "board"),
        target = g.id(player, unit, "board");
      g.energy("p1", 1);
      g.act("p1", {
        type: "play",
        card: g.id("p1", burst, "hand"),
        costs: [[paid]],
        targets: [[target]],
      });
      expect(g.state.cards[paid].ready).toBe(false);
      g.settle({ triggerOrder: "listed" });
      expect(g.state.cards[target].stunned).toBe(true);
    },
  );
  it("Life from Stone draws and channels exhausted after paying the exhaust cost", () => {
    const g = setup(),
      paid = g.id("p1", unit, "board"),
      top = g.playerOne.state.deck[0],
      channel = g.playerOne.state.runeDeck[0];
    g.playerOne.energy(1);
    const action = { type: "play" as const, card: g.id("p1", life, "hand"), costs: [[paid]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(paid).ready).toBe(false);
    expect(g.card(top).zone).toBe("hand");
    expect(g.card(channel)).toMatchObject({ zone: "board", ready: false });
  });
  it.each([burst, life])("%s rejects absent, exhausted, enemy, and gear payments", (card) => {
    const g = setup();
    g.playerOne.energy(1);
    for (const costs of [
      [],
      [[g.ids("p1", unit, "board")[1]]],
      [[g.id("p2", unit, "board")]],
      [[g.id("p1", gear, "board")]],
    ]) {
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", card, "hand"),
        costs,
        ...(card === burst ? { targets: [[g.id("p2", unit, "board")]] } : {}),
      });
    }
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.card(g.id("p1", unit, "board")).ready).toBe(true);
  });
});
