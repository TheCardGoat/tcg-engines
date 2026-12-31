import { describe, expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { STORM_DECK, card, spec } from "../testing/index.ts";

/**
 * Specification tests for resources, costs, the Portal, and play restrictions
 * (rules 202, 115, 410, 503). All moves are real player commands.
 */
describe("Alpha Clash spec - resources, Portal, and play restrictions (rules 115, 202, 410, 503)", () => {
  it("115.2/115.3/202 a cost must be payable in full, with the right pip colors, and paying engages exactly the costed resources", () => {
    const game = spec({
      p1: {
        hand: [
          card.detroit,
          card.zhaoLi,
          card.detroit,
          card.overseer,
          card.webberBrave,
          card.conquest,
        ],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.detroit);
    expect(p1.playFail(card.conquest)).toContain("ready resources");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.zhaoLi);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn(card.detroit);
    expect(p1.playFail(card.webberBrave)).toContain("ready resources");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();

    p1.turn(card.overseer);
    const webber = p1.play(card.webberBrave);
    for (const resource of [card.detroit, card.zhaoLi, card.overseer]) {
      expect(p1.ready(p1.at(resource, "resource"))).toBe(false);
    }
    expect(game.zone(webber)).toBe("standby");
    p2.passRound();
    expect(game.zone(webber)).toBe("clash");
    expect(game.ready(webber)).toBe(true);
  });

  it("410 activates the Portal for two resources only in the Primary Phase and only on your own turn", () => {
    const game = spec({ p1: { hand: [card.riggins, card.krung, card.overseer] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;

    p1.turn(card.riggins);
    p1.endTurn();
    p2.turn("skip");
    expect(p1.portalFail()).toContain("not your turn");
    p2.endTurn();

    p1.turn(card.krung);
    const riggins = p1.at(card.riggins, "resource");
    const krung = p1.at(card.krung, "resource");
    p1.activatePortal();
    expect(game.state.portalOpen).toBe(true);
    expect(game.ready(riggins)).toBe(false);
    expect(game.ready(krung)).toBe(false);
    expect(p1.portalFail()).toContain("Not enough ready resources");
    p1.endTurn();

    p2.turn("skip");
    p2.endTurn();
    expect(p1.portalFail()).toContain("Primary Phase");
    p1.deploy(card.overseer);
    p1.activatePortal();
    expect(game.state.portalOpen).toBe(false);
    expect(game.ready(riggins)).toBe(false);
    expect(game.ready(krung)).toBe(false);
  });

  it("503.1 only Traps and Ambush Clash cards may be set", () => {
    const game = spec({ p1: { hand: [card.riggins, card.krung] } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.turn(card.krung);

    expect(p1.setFail(card.riggins)).toContain("Only Traps and");
    const riggins = p1.play(card.riggins);
    expect(game.zone(riggins)).toBe("standby");
    p2.passRound();
    expect(game.zone(riggins)).toBe("clash");
  });

  it("704.25d a card with Rivaled can't be deployed as a resource (rulebook v8.0)", () => {
    const armor = getCard("ac-tp1-031");
    const game = spec({
      // Storm-side deck (no Unrivaled cards) with a full playset of the
      // Rivaled accessory; two copies stacked into the opening hand.
      p1: {
        deck: [...STORM_DECK.slice(4), armor, armor, armor, armor],
        hand: [armor, card.flare],
      },
    });
    const p1 = game.playerOne;

    expect(p1.deployFail(armor)).toContain("Rivaled");
    // The rejected command mutates nothing: the Resource Step still accepts a
    // legal card and the turn continues.
    p1.turn(card.flare);
  });
});
