import { following } from "../testing/movement-origins.ts";
import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import { play, settle } from "../testing/movement-origins.ts";

describe("Stealthy Pursuer", () => {
  it.each([false, true])(
    "Stealthy Pursuer follows without changing its readiness (ready: %s)",
    (ready) => {
      const { game, pursuer, mover } = following(ready);
      game.playerOne.move([mover], "battlefield:0");
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        trigger: {
          source: { id: pursuer },
          movement: { origin: "p1:base", destination: "battlefield:0" },
        },
      });
      const action = { type: "chooseTargets" as const, targets: [] };
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining(action),
      );
      const saved = JSON.parse(JSON.stringify(game.state));
      const result = applyAction(saved, "p1", action);
      game.act("p1", action);
      expect(result.state).toEqual(game.state);
      settle(game);
      expect(game.state.cards[pursuer]).toMatchObject({
        location: "battlefield:0",
        ready,
        movesThisTurn: 1,
      });
      expect(game.state.cards[mover].ready).toBe(false);
    },
  );
  it("Stealthy Pursuer may decline, and needs no Ganking to follow between battlefields", () => {
    const { game, pursuer, mover } = following(false, "battlefield:0");
    game.playerOne.move([mover], "battlefield:1");
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.cards[pursuer].location).toBe("battlefield:1");
    while (game.state.showdown) game.pass();
    play(game, "ogs-011-024", [[mover]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: pursuer } },
    });
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[pursuer].location).toBe("battlefield:1");
  });
});
