import { describe, expect, it } from "vitest";

import {
  applyAction,
  suggestedActions,
  projectGame,
  hasSuggestedAction,
} from "../../../../engine/src/index.ts";

import {
  unit,
  runes,
  setup,
  fund,
  cast,
  guardian,
  wallop,
} from "../testing/unleashed-entry-movement.ts";

describe("does not permit payment before a", () => {
  it("does not permit payment before a spell, but still allows ordinary exhausted entry", () => {
    const game = setup({ hand: [guardian] });
    fund(game, guardian);
    game.power("p1", runes.chaos, 1);
    const card = game.id("p1", guardian, "hand");
    game.playerOne.expectFailure({ type: "play", card, payAdditional: true });
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (a) => a.type === "play" && a.card === card && a.payAdditional,
      ),
    ).toBe(false);
    game.playerOne.play(card);
    expect(game.state.cards[card].ready).toBe(false);
  });
  for (const paid of [false, true])
    it(`enters ${paid ? "ready" : "exhausted"} after a spell with payment ${paid}`, () => {
      const game = setup({ hand: [guardian, wallop], board: [{ cardId: unit }] });
      cast(game, wallop, [[game.id("p1", unit, "board")]]);
      fund(game, guardian);
      game.power("p1", runes.chaos, 1);
      const card = game.id("p1", guardian, "hand");
      const action = { type: "play" as const, card, payAdditional: paid };
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining(action),
      );
      game.act("p1", action);
      expect(game.state.cards[card].ready).toBe(paid);
      expect(game.state.players.p1.power.chaos).toBe(paid ? 0 : 1);
      expect(game.state.events.filter((e) => e.type === "readied" && e.card === card)).toHaveLength(
        0,
      );
      expect(projectGame(game.state, "p1").players.p1.finalizedKinds).toContain("spell");
    });
});
