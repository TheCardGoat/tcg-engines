import { describe, expect, it } from "vitest";

import {
  yeti,
  grounds,
  bird,
  gold,
  unit,
  setup,
  combat,
} from "../testing/beginning-death-excess.ts";

describe("Yeti Brawler", () => {
  for (const field of ["ogn-278-298", grounds])
    for (const marked of [0, 1])
      it(`Yeti and ${field} require at least three excess (marked=${marked})`, () => {
        const game = setup(
          { board: [{ cardId: yeti }] },
          { board: [{ cardId: unit, damage: marked, location: "battlefield:0" }] },
          field,
        );
        combat(game, [game.id("p1", yeti)]);
        expect(game.ids("p1", gold, "board")).toHaveLength(marked ? 2 : 0);
        expect(game.ids("p1", bird, "board")).toHaveLength(marked && field === grounds ? 1 : 0);
        for (const id of [...game.ids("p1", gold, "board"), ...game.ids("p1", bird, "board")])
          expect(game.state.cards[id]).toMatchObject({ ready: false, location: "p1:base" });
      });
});
