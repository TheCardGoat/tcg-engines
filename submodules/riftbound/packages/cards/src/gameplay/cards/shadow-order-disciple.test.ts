import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const disciple = "ven-095-166",
  unit = "ogn-219-298",
  flash = "ogs-011-024",
  rune = "ogn-166-298";
function setup(deck = [unit, unit]) {
  return new RiftboundTestEngine(
    {
      p1: {
        deck,
        hand: [flash],
        board: [{ cardId: disciple }, { cardId: rune }, { cardId: rune }],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function move(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", disciple, "board")], "battlefield:0");
  g.settle({ showdown: true });
  expect(g.state.prompt?.type).toBe("targets");
}
const pay = { type: "chooseTargets" as const, targets: [], payCost: true, costs: [[]] };
describe("Shadow Order Disciple", () => {
  it("burns the top card on payment before the Might bonus resolves", () => {
    const g = setup(),
      id = g.id("p1", disciple, "board"),
      top = g.playerOne.state.deck[0];
    move(g);
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", costs: [[]] }),
    );
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", pay).ok).toBe(true);
    g.act("p1", pay);
    expect(g.card(top).zone).toBe("trash");
    expect(g.might(id)).toBe(2);
    expect(g.state.events.some((e) => e.type === "discarded")).toBe(false);
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(3);
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(2);
  });
  it("may decline without burning or gaining Might", () => {
    const g = setup();
    move(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ showdown: true });
    expect(g.playerOne.state.deck).toHaveLength(2);
    expect(g.might(g.id("p1", disciple, "board"))).toBe(2);
  });
  it("burns out during a Burn cost when the deck and trash are empty", () => {
    const g = setup([]);
    move(g);
    g.act("p1", pay);
    expect(g.state.events.some((event) => event.type === "burnout")).toBe(true);
    expect(g.state.winner).toBe("p2");
  });

  it("does not let the player select a different deck card as the payment", () => {
    const g = setup();
    move(g);
    g.playerOne.expectFailure({ ...pay, costs: [[g.playerOne.state.deck[1]]] });
    expect(g.playerOne.state.deck).toHaveLength(2);
  });
  it("can pay again when moved back to base and stacks the bonuses", () => {
    const g = setup(),
      id = g.id("p1", disciple, "board");
    move(g);
    g.act("p1", pay);
    g.settle({ showdown: true });
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    g.settle({ showdown: true });
    g.act("p1", pay);
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("p1:base");
    expect(g.playerOne.state.deck).toHaveLength(0);
    expect(g.might(id)).toBe(4);
  });
});
