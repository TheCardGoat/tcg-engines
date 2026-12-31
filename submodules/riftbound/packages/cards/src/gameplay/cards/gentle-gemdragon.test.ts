import { describe, expect, it } from "vitest";

import { definition } from "../../../../engine/src/index.ts";

import { dragon, runes, setup, cast, choose } from "../testing/token-tribe-auras.ts";

describe("triggers on another friendly", () => {
  it("triggers on another friendly Dragon, and can choose enemy runes", () => {
    const game = setup(
      { hand: ["sfd-006-221"], board: [{ cardId: dragon }] },
      { board: [{ cardId: runes.fury, ready: false }] },
    );
    cast(game, "sfd-006-221");
    const enemy = Object.values(game.state.cards).find(
      (c) => c.controller === "p2" && c.cardId === runes.fury && !c.ready,
    )!;
    choose(game, [[enemy.id]]);
    expect(game.state.cards[enemy.id].ready).toBe(true);
  });
  for (const count of [0, 1, 2])
    it(`chooses ${count} rune targets on its own play`, () => {
      const game = setup({ hand: [dragon] });
      cast(game, dragon);
      const targets = Object.values(game.state.cards)
        .filter(
          (c) =>
            c.controller === "p1" &&
            c.zone === "board" &&
            definition(c).kind === "rune" &&
            !c.ready,
        )
        .slice(0, count)
        .map((c) => c.id);
      expect(targets).toHaveLength(count);
      choose(game, [targets]);
      for (const id of targets) expect(game.state.cards[id].ready).toBe(true);
      expect(game.state.chain).toHaveLength(0);
    });
});
