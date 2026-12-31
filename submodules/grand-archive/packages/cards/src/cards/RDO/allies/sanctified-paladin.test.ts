import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { sanctifiedPaladin } from "./sanctified-paladin.ts";
import { it, expect } from "vitest";

/** @covers ioLmt0S7op-a2 */
/** @covers ioLmt0S7op-a3 */
it("gains both stats and Vigor, drawing two only the first time", () => {
  const { p, game, stat, object } = cardScenario(sanctifiedPaladin, {
    firstPlayer: "playerTwo",
    zones: { field: [sanctifiedPaladin], "main-deck": copies(8) },
    opponent: { "main-deck": copies(5) },
  });
  const ally = p.card(sanctifiedPaladin),
    top = p.zone("main-deck").slice(0, 2);
  const vigor = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
      (k) => k.name === "vigor",
    );
  expect([stat(ally, "power"), stat(ally, "life"), vigor()]).toEqual([0, 1, false]);
  for (const drawn of [2, 0]) {
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    const before = p.zone("hand").length;
    passEffectsStack(game);
    expect(p.zone("hand")).toHaveLength(before + drawn);
    expect(p.zone("hand")).toEqual(expect.arrayContaining(top));
    expect([stat(ally, "power"), stat(ally, "life"), vigor()]).toEqual([3, 4, true]);
  }
});
