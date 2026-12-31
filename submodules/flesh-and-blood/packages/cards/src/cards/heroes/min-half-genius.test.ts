import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { minHalfGenius } from "./min-half-genius.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";
import { PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID } from "../../runtime-registry.ts";
const physical = PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID.get(minHalfGenius.canonicalId)!;
describe("Min, Half-Genius (OBK007) AAA", () => {
  it("adds Mechanologist to owned cards, including the top of the deck", () => {
    const game = FabTestEngine.start(
      {
        hero: physical,
        hand: [zeroToSixtyRed, prowlRed],
        deck: 6,
        deckTop: [snatchRed],
        actionPoints: 1,
      },
      { hero: dash, hand: [prowlRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Min = game.as(physical);
    expectFabCard(Min, prowlRed).toHaveSupertype("Mechanologist").toHaveSupertype("Assassin");
    expectFabCard(game.as(dash), prowlRed).notToHaveSupertype("Mechanologist");
    Min.playAttack(zeroToSixtyRed, { boost: true });
    game.closeCombat();
    expectFabPlayer(Min).toHaveAP(1);
    expectFabCard(Min, snatchRed).toBeIn("banished").toHaveSupertype("Mechanologist");
  });
  it("changes the active face only at the end of Min's turn without resetting life", () => {
    const game = FabTestEngine.start(
      { hero: physical, hand: [], deck: 6, life: 12, intellect: 0 },
      { hero: dash, hand: [], deck: 6, intellect: 0 },
      FAB_MANUAL_HARNESS,
    );
    const Min = game.as(physical);
    expectFabCard(Min, physical).toHaveName("Min, Half-Genius");
    Min.endTurn();
    game.untilIdle();
    expectFabCard(Min, physical).toHaveName("Min, Half-Mad");
    game.as(dash).endTurn();
    game.untilIdle();
    expectFabCard(Min, physical).toHaveName("Min, Half-Mad");
    Min.endTurn();
    game.untilIdle();
    expectFabCard(Min, physical).toHaveName("Min, Half-Genius");
    expectFabPlayer(Min).toHaveLife(12);
  });
});
