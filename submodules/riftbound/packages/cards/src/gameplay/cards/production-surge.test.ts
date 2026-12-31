import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import {
  fields,
  mech,
  runes,
  resources,
  settle,
  play,
  expectTokens,
} from "../testing/rule-tokens.ts";

describe("Production Surge", () => {
  it.each(["none", "enemy", "friendly", "hexplate"] as const)(
    "Production Surge's discount with %s Mech support",
    (support) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-076-221"],
            board: [
              ...resources(),
              { cardId: "sfd-073-221" },
              { cardId: "ogn-219-298" },
              ...(support === "friendly" ? [{ cardId: mech }] : []),
            ],
          },
          p2: { board: support === "enemy" ? [{ cardId: mech }] : [] },
        },
        fields,
      );
      if (support === "hexplate") {
        game.power("p1", runes.mind);
        game.playerOne.activate(game.id("p1", "sfd-073-221"), 0, {
          targets: [[game.id("p1", "ogn-219-298", "board")]],
        });
        settle(game);
      }
      const discounted = support === "friendly" || support === "hexplate";
      game.energy("p1", 2);
      game.power("p1", runes.mind);
      const action = { type: "play" as const, card: game.id("p1", "sfd-076-221") };
      if (!discounted) {
        expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
        game.energy("p1", 2);
      }
      game.act("p1", action);
      settle(game);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.hand).toHaveLength(1);
      expect(game.ids("p1", mech, "board")).toHaveLength(support === "friendly" ? 2 : 1);
    },
  );
  it("Production Surge's draw finishes before the new Mech's granted Vision trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-076-221"], board: [...resources(), { cardId: "sfd-065-221" }] } },
      fields,
    );
    const [top, second] = game.state.players.p1.deck;
    play(game, "sfd-076-221");
    expect(game.state.players.p1.hand).toContain(top);
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      options: [second],
    });
    game.playerOne.chooseCards([second]);
    settle(game);
    expect(game.state.players.p1.deck.at(-1)).toBe(second);
    expectTokens(game, mech, 1);
  });
});
