import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { briar } from "../heroes/briar.ts";
import { healingBalmRed } from "./healing-balm.ts";
import { snatchRed } from "./snatch.ts";
import { channelThunderSteppeYellow } from "./channel-thunder-steppe.ts";

/**
 * Channel Thunder Steppe Yellow (ELE175) — Lightning Action Aura. Go again.
 *
 * Printed: Whenever you play an action card, you may pay {r}. If you do,
 * it gains go again.
 */

describe("Channel Thunder Steppe (ELE175) AAA", () => {
  it("paying for Snatch grants go again at combat resolution", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [channelThunderSteppeYellow, snatchRed],
        resourcePoints: 3, // 1 aura + 1 channel pay + spare
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    game.as(dash);

    Briar.play(channelThunderSteppeYellow);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, ordering: "listed" });
    game.helpers.untilIdle({ ordering: "listed" });
    expectFabCard(Briar, channelThunderSteppeYellow).toBeIn("arena");

    expectFabPlayer(Briar).toHaveResourceCount(2);
    Briar.play(snatchRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: true, ordering: "listed" }); // pay {r}
    expectFabPlayer(Briar).toHaveResourceCount(1);
    expectFabPlayer(Briar).toHaveAP(1);
    expectFabPlayer(game.as(dash)).toHaveLife(16);
  });

  it("boundary: declining leaves the action without go again", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [channelThunderSteppeYellow, snatchRed],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(channelThunderSteppeYellow);
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    Briar.play(snatchRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, ordering: "listed" });
    expectFabPlayer(Briar).toHaveResourceCount(2);
    expectFabPlayer(Briar).toHaveAP(0);
  });

  it("the grant on a non-attack action leaves the next action unchanged", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        arena: [channelThunderSteppeYellow],
        hand: [healingBalmRed, snatchRed],
        resourcePoints: 2,
        actionPoints: 1,
        life: 15,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    Briar.play(healingBalmRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: true, ordering: "listed" });
    expectFabPlayer(Briar).toHaveLife(18);
    expectFabPlayer(Briar).toHaveResourceCount(1);
    expectFabPlayer(Briar).toHaveAP(1);
    Briar.play(snatchRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, ordering: "listed" });
    expectFabPlayer(Briar).toHaveAP(0);
  });
});
