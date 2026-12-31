import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import {
  fields,
  resources,
  settle,
  fund,
  play,
  equip,
  shot,
} from "../testing/attachment-actions.ts";

describe("Angle Shot", () => {
  it("Angle Shot rejects different controllers and non-Equipment, but ownership does not restrict its pair", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "sfd-095-221", owner: "p2" },
            { cardId: "sfd-t03" },
          ],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    fund(game, "sfd-011-221");
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221"),
      spell = game.id("p1", "sfd-011-221");
    for (const invalid of [game.id("p2", "sfd-161-221"), game.id("p1", "sfd-t03")])
      expect(
        game.attempt("p1", { type: "play", card: spell, targets: [[unit], [invalid]] }),
      ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(spell, { targets: [[unit], [gear]] });
    settle(game);
    game.playerOne.chooseOption(0);
    settle(game);
    expect(game.state.cards[gear]).toMatchObject({
      controller: "p1",
      owner: "p2",
      attachedTo: { id: unit },
    });
  });
  it("Angle Shot detaches only from its chosen unit and draws even when that detach does nothing", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "sfd-011-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    equip(game, "sfd-095-221", unit);
    shot(game, other, gear, 1);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
    expect(game.state.players.p1.hand).toHaveLength(2);
    shot(game, unit, gear, 1);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(might(game.state, game.state.cards[unit])).toBe(4);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("Angle Shot still draws if a chosen unit leaves in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221");
    fund(game, "sfd-011-221");
    game.playerOne.play(game.id("p1", "sfd-011-221"), { targets: [[unit], [gear]] });
    play(game, "ogn-104-298", [[unit]]);
    expect(game.state.prompt?.type).toBe("choice");
    game.playerOne.chooseOption(0);
    settle(game);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
});
