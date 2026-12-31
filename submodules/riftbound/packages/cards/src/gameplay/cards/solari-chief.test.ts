import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/conditional-units.ts";

describe("Solari Chief", () => {
  it("prevents the stunned enemy from dealing combat damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-225-298"], board: [...resources(), { cardId: "ogn-271-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-271-298"),
      enemy = game.id("p2", "ogn-219-298");
    play(game, "ogn-225-298");
    game.playerOne.chooseTargets([[enemy]]);
    settle(game);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([enemy]);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
  it.each([false, true])(
    "Solari Chief kills a stunned enemy and otherwise stuns it (%s)",
    (alreadyStunned) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-225-298", "ogn-050-298"], board: resources() },
          p2: { board: [{ cardId: "ogn-219-298" }] },
        },
        fields,
      );
      const enemy = game.id("p2", "ogn-219-298", "board");
      if (alreadyStunned) {
        play(game, "ogn-050-298", [[enemy]]);
        settle(game);
      }
      play(game, "ogn-225-298");
      game.playerOne.chooseTargets([[enemy]]);
      settle(game);
      expect(game.state.cards[enemy].zone).toBe(alreadyStunned ? "trash" : "board");
      if (!alreadyStunned) expect(game.state.cards[enemy].stunned).toBe(true);
    },
  );
});
