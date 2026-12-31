import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import {
  fields,
  runes,
  resources,
  settle,
  play,
  choose,
  turnCycle,
} from "../testing/quick-draw-hidden.ts";

describe("Spinning Axe", () => {
  it("Spinning Axe's Temporary text stays inactive while attached, then kills it at the next own Beginning after detachment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-186-221", "sfd-011-221"],
          board: [...resources(), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      axe = game.id("p1", "sfd-186-221");
    play(game, "sfd-186-221");
    choose(game, unit);
    turnCycle(game);
    expect(game.state.cards[axe].zone).toBe("board");
    play(game, "sfd-011-221", [[unit], [axe]]);
    settle(game);
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.cards[axe].attachedTo).toBeUndefined();
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.cards[axe].zone).toBe("board");
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.cards[axe].zone).toBe("trash");
  });
  it("Spinning Axe's unrestricted Equip cost accepts any domain", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: "sfd-186-221" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      axe = game.id("p1", "sfd-186-221");
    game.power("p1", runes.order);
    game.playerOne.activate(axe, 0, { targets: [[unit]] });
    settle(game);
    expect(game.state.cards[axe].attachedTo?.id).toBe(unit);
    expect(game.state.players.p1.power.order).toBe(0);
  });
});
