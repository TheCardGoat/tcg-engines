import { afterEach, describe, expect, it } from "bun:test";
import {
  createPlayerId,
  DECK_AWARE_LORE_RACE_STRATEGY_ID,
  DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
} from "@tcg/lorcana-engine";
import { steelSapphireMidrange } from "@tcg/lorcana-cards/practice-decks";
import { AutomatedMatchPlaybackController } from "./playback-controller";
const PLAYER_ONE_ID = createPlayerId("player_one");
const PLAYER_TWO_ID = createPlayerId("player_two");
describe("AutomatedMatchPlaybackController strategy loading", () => {
  let controller: AutomatedMatchPlaybackController | null = null;

  afterEach(() => {
    controller?.dispose();
    controller = null;
  });

  it("upgrades supported deck colors to the matching deck-aware strategy at game start", async () => {
    controller = await AutomatedMatchPlaybackController.create({
      playerOneDeckText: steelSapphireMidrange.cards,
      playerTwoDeckText: steelSapphireMidrange.cards,
      playerOneStrategyId: DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
      playerTwoStrategyId: DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
      seed: "playback-controller:deck-aware-loader-supported",
    });

    expect(controller.config.playerOneStrategyId).toBe(DEFAULT_AUTOMATED_ACTION_STRATEGY_ID);
    expect(controller.config.playerTwoStrategyId).toBe(DEFAULT_AUTOMATED_ACTION_STRATEGY_ID);
    expect(controller.getResolvedStrategyOption(PLAYER_ONE_ID)?.id).toBe(
      DECK_AWARE_LORE_RACE_STRATEGY_ID,
    );
    expect(controller.getResolvedStrategyOption(PLAYER_TWO_ID)?.id).toBe(
      DECK_AWARE_LORE_RACE_STRATEGY_ID,
    );
  });
});

it("replays the same decisions and winner from a saved setup", async () => {
  const config = {
    playerOneDeckText: steelSapphireMidrange.cards,
    playerTwoDeckText: steelSapphireMidrange.cards,
    playerOneStrategyId: DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
    playerTwoStrategyId: DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
    seed: "bot-lab:reload",
  };
  async function run() {
    const controller = await AutomatedMatchPlaybackController.create(config);
    try {
      const decisions = [];
      while (decisions.length < 400 && controller.getPlaybackState().mode === "idle") {
        controller.step();
        decisions.push(controller.getPlaybackState().lastTrace?.selectedCandidate?.stableKey);
      }
      expect(controller.getPlaybackState().mode).toBe("complete");
      expect(decisions.some((key) => typeof key === "string")).toBe(true);
      return { decisions, winner: controller.getStatusSnapshot().winner };
    } finally {
      controller.dispose();
    }
  }
  expect(await run()).toEqual(await run());
}, 30000);
