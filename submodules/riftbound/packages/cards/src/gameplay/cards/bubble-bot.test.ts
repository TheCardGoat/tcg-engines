import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, tags } from "../../../../engine/src/index.ts";

import { fields, plate, resources, settle, play, equip, detach } from "../testing/mech-tags.ts";

describe("Bubble Bot", () => {
  it("Bubble Bot readies a Hexplate bearer and rejects itself and unmodified non-Mechs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-062-221"],
          board: [
            ...resources(),
            { cardId: plate },
            { cardId: "ogn-219-298", ready: false },
            { cardId: "ogn-096-298", ready: false },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      bot = game.id("p1", "sfd-062-221"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    play(game, "sfd-062-221");
    for (const invalid of [bot, game.id("p1", "ogn-096-298")])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[invalid]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    game.playerOne.chooseTargets([[unit]]);
    settle(game);
    expect(game.state.cards[unit].ready).toBe(true);
    expect(game.state.cards[bot].ready).toBe(false);
  });
  it("Bubble Bot's target becomes invalid when Hexplate detaches in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-062-221", "sfd-011-221"],
          board: [...resources(), { cardId: plate }, { cardId: "ogn-219-298", ready: false }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", plate);
    equip(game, gear, unit);
    play(game, "sfd-062-221");
    game.playerOne.chooseTargets([[unit]]);
    detach(game, gear, unit);
    expect(game.state.cards[unit].ready).toBe(false);
    expect(tags(game.state, game.state.cards[unit])).not.toContain("Mech");
  });
});
