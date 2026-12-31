import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const roar = "rad-082-167",
  unit = "ogn-219-298",
  targetCard = "rad-067-167",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
function setup() {
  return new RiftboundTestEngine({
    p1: {
      hand: [roar, unit, "ogn-104-298", "rad-032-167"],
      board: [...resources(), { cardId: unit, buff: 1 }, { cardId: "ven-t04" }],
    },
    p2: { board: [{ cardId: targetCard }] },
  });
}

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(4);
  g.playerOne.power(rune, 2);
}
describe("Primordial Roar", () => {
  it("can be played without Show Off and no damage target", () => {
    const g = setup();
    fund(g);
    g.playerOne.play(g.id("p1", roar, "hand"), { targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[g.id("p2", targetCard, "board")].damage).toBe(0);
  });
  it.each(["hand", "board", "token"] as const)("uses the shown %s unit’s current Might", (zone) => {
    const g = setup(),
      shown = zone === "token" ? g.id("p1", "ven-t04", "board") : g.id("p1", unit, zone),
      target = g.id("p2", targetCard, "board");
    fund(g);
    const action = {
      type: "play" as const,
      card: g.id("p1", roar, "hand"),
      showOff: [[shown]],
      targets: [[target]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    expect([...suggestedActions(g.state, "p1")]).toEqual(
      expect.arrayContaining([expect.objectContaining(action)]),
    );
    g.act("p1", action);
    g.settle();
    expect(g.card(target).damage).toBe(zone === "hand" ? 4 : zone === "board" ? 5 : 1);
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === shown)).toBe(
      zone === "hand",
    );
  });
  it.each(["ogn-104-298", "rad-032-167"])(
    "retains the snapshot through a response: %s",
    (reaction) => {
      const g = setup(),
        shown = g.id("p1", unit, "board"),
        target = g.id("p2", targetCard, "board");
      fund(g);
      g.playerOne.play(g.id("p1", roar, "hand"), { showOff: [[shown]], targets: [[target]] });
      if (g.state.priority !== "p1") g.pass();
      g.energy("p1", reaction === "ogn-104-298" ? 1 : 2);
      g.playerOne.play(g.id("p1", reaction, "hand"), {
        targets: reaction === "rad-032-167" ? [[shown], []] : [[shown]],
      });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.cards[target].damage).toBe(5);
      if (reaction === "ogn-104-298") expect(g.state.cards[shown].zone).toBe("hand");
      else expect(might(g.state, g.state.cards[shown])).toBe(7);
    },
  );
  it("rejects enemy Show Off and a damage target when no unit was shown", () => {
    const g = setup(),
      card = g.id("p1", roar, "hand"),
      target = g.id("p2", targetCard, "board");
    fund(g);
    g.playerOne.expectFailure({ type: "play", card, showOff: [[target]], targets: [[target]] });
    g.playerOne.expectFailure({ type: "play", card, targets: [[target]] });
  });
});
