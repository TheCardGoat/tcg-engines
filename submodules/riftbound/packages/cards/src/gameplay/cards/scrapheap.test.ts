import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Scrapheap", () => {
  it("draws when played", () => {
    const card = "ogn-182-298";
    const game = new RiftboundTestEngine({ p1: { hand: [card], board: resources() } }, fields);
    const top = game.state.players.p1.deck[0];
    play(game, card);
    settle(game);
    expect(game.state.players.p1.hand).toContain(top);
  });
  it("draws when discarded", () => {
    const card = "ogn-182-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-003-298", card], board: resources() } },
      fields,
    );
    const scrap = game.id("p1", card),
      top = game.state.players.p1.deck[0];
    play(game, "ogn-003-298");
    settle(game);
    game.playerOne.chooseCards([scrap]);
    settle(game);
    expect(game.state.cards[scrap].zone).toBe("trash");
    expect(game.state.players.p1.hand).toContain(top);
  });
  it("draws for its controller when killed", () => {
    const card = "ogn-182-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-224-298"], board: resources() }, p2: { board: [{ cardId: card }] } },
      fields,
    );
    const scrap = game.id("p2", card),
      top = game.state.players.p2.deck[0];
    play(game, "ogn-224-298", [[scrap]]);
    settle(game);
    expect(game.state.cards[scrap].zone).toBe("trash");
    expect(game.state.players.p2.hand).toContain(top);
  });
});
