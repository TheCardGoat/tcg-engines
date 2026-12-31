import { fieldBoard } from "../testing/hidden-options.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, fund, settle } from "../testing/hidden-options.ts";

describe("Guerilla Warfare", () => {
  it("Guerilla Warfare recovers both Hidden spells and units from its caster's trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-264-298"],
          trash: ["ogn-083-298", "ogn-197-298", "ogn-049-298"],
          board: fieldBoard(),
        },
        p2: { trash: ["ogn-083-298"] },
      },
      fields,
    );
    fund(game, "ogn-264-298");
    const spell = game.id("p1", "ogn-264-298", "hand");
    const before = game.state;
    for (const id of [
      game.id("p1", "ogn-049-298", "trash"),
      game.id("p2", "ogn-083-298", "trash"),
    ]) {
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[id]] });
      expect(game.state).toEqual(before);
    }
    const recovered = [
      game.id("p1", "ogn-083-298", "trash"),
      game.id("p1", "ogn-197-298", "trash"),
    ];
    game.playerOne.play(spell, { targets: [recovered] });
    expect(game.state.players.p1.freeHide).toBeUndefined();
    settle(game);
    expect(recovered.map((id) => game.state.cards[id].zone)).toEqual(["hand", "hand"]);
    expect(projectGame(game.state, "p2").players.p1.freeHide).toBe(true);
    game.playerOne.hide(recovered[0], "battlefield:0");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
