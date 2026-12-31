import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import {
  stuff,
  unit,
  rune,
  resources,
  settle,
} from "../testing/radiance-innovator-good-stuff-stranger.ts";

describe("The Good Stuff", () => {
  it("Deploys, discards before drawing three, and returns on its controller's hold", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [stuff, unit],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stuff, "hand"),
      discard = g.id("p1", unit, "hand"),
      tops = g.state.players.p1.deck.slice(0, 3);
    g.energy("p1", 3);
    g.power("p1", rune, 1);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    g.playerOne.play(card, { location: "battlefield:0" });
    settle(g);
    expect(g.state.players.p1.hand).toEqual([discard]);
    expect(g.state.players.p1.deck.slice(0, 3)).toEqual(tops);
    g.playerOne.chooseCards([discard]);
    settle(g);
    expect(g.state.cards[discard].zone).toBe("trash");
    expect(g.state.players.p1.hand).toEqual(tops);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.cards[card].zone).toBe("hand");
  });
  it("still draws three when there is no card to discard", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [stuff], board: resources() } });
    g.energy("p1", 3);
    g.power("p1", rune, 1);
    g.playerOne.play(g.id("p1", stuff, "hand"), { location: "battlefield:0" });
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(3);
    expect(g.state.prompt).toBeUndefined();
  });
  it("dies to Deploy when the opponent holds its battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: stuff, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stuff, "board");
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[card].zone).toBe("trash");
  });
});
