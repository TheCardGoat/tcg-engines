import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "../../../../testing/index.ts";
import { bravo, dash, nimblismBlue } from "../../../fixtures.ts";
import { highOctaneRed } from "../../../../../../cards/src/cards/actions/high-octane.ts";
import { gasGuzzlerRed } from "../../../../../../cards/src/cards/actions/gas-guzzler.ts";
import { hyperDriverRed } from "../../../../../../cards/src/cards/actions/hyper-driver.ts";

describe("trigger: boost", () => {
  it.each([true, false])(
    "High Octane grants 1 AP for a boost even if the banished card is generic (boost=$0)",
    (boost) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          arena: [{ card: hyperDriverRed, state: { namedCounters: { steam: 3 } } }],
          hand: [highOctaneRed, gasGuzzlerRed],
          deckTop: [nimblismBlue, nimblismBlue],
          resourcePoints: 4,
          actionPoints: 1,
          deck: 4,
        },
        { hero: bravo, hand: [], deck: 4 },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      Dash.play(highOctaneRed);
      game.helpers.resolveUntilIdle();
      expectFabCard(Dash, highOctaneRed).toBeIn("graveyard");
      Dash.play(gasGuzzlerRed, { boost, target: game.as(bravo).id });
      game.helpers.resolveUntilIdle({ ordering: "listed", optionalBoolean: true });
      expectFabPlayer(Dash).toHaveAP(boost ? 1 : 0);
      expectFabCard(Dash, hyperDriverRed).toBeIn("arena");
      expectFabCard(Dash, hyperDriverRed).toHaveCounters(boost ? 2 : 3, "steam");
    },
  );
});
