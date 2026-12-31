import { describe, expect, it } from "vitest";

import {
  disposal,
  boon,
  unit,
  hourglass,
  setup,
  settle,
  play,
  draws,
} from "../testing/unleashed-draw-recovery.ts";

describe("Disposal Order", () => {
  for (const amount of [0, 1, 3])
    it(`recycles ${amount} chosen opponent cards and attributes recycling to that opponent`, () => {
      const game = setup({ hand: [disposal] }, { trash: [unit, hourglass, boon] });
      const selected = game.state.players.p2.trash.slice(0, amount);
      play(game, disposal, { modes: [0], targets: [selected] });
      for (const id of selected) expect(game.state.cards[id].zone).toBe("deck");
      const events = game.state.events.filter(
        (e) => e.type === "recycled" && selected.includes(e.card ?? ""),
      );
      expect(events).toHaveLength(amount);
      for (const e of events) expect(e.player).toBe("p2");
      expect(draws(game)).toBe(0);
    });
  it("rejects four cards and your own trash, but offers the independent draw mode", () => {
    const game = setup({ hand: [disposal], trash: [unit] }, { trash: [unit, unit, unit, unit] });
    game.energy("p1", 2);
    const spell = game.id("p1", disposal, "hand");
    for (const targets of [[game.id("p1", unit, "trash")], game.state.players.p2.trash])
      game.playerOne.expectFailure({ type: "play", card: spell, modes: [0], targets: [targets] });
    game.playerOne.play(spell, { modes: [1] });
    settle(game);
    expect(draws(game)).toBe(1);
  });
});
