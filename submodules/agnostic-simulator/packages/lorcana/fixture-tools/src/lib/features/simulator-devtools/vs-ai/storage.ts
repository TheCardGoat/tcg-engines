import { readPracticeDeckSettings } from "@tcg/simulator-runtime/practice-deck-settings";
import { createDefaultAutomatedMatchConfig } from "@tcg/lorcana-bot-lab";
import { getSafeAutomatedActionStrategyOption } from "@tcg/lorcana-engine";
import type { HumanVsAiMatchConfig } from "./types.js";

export type HumanVsAiStorage = Pick<Storage, "getItem" | "removeItem" | "setItem">;

export const HUMAN_VS_AI_STORAGE_KEY = "lorcana.simulator.vsAi.config";

function createDefaultHumanVsAiConfig(): HumanVsAiMatchConfig {
  const base = createDefaultAutomatedMatchConfig();
  return {
    playerOneDeckText: base.playerOneDeckText,
    playerTwoDeckText: base.playerTwoDeckText,
    playerOneFixtureId: base.playerOneFixtureId,
    playerTwoFixtureId: base.playerTwoFixtureId,
    strategyId: base.playerTwoStrategyId,
    seed: base.seed,
    opponentMode: "bot",
  };
}

function resolveStorage(storage?: HumanVsAiStorage): HumanVsAiStorage | null {
  if (storage) {
    return storage;
  }

  if (typeof localStorage === "undefined") {
    return null;
  }

  return localStorage;
}

export function readStoredHumanVsAiConfig(storage?: HumanVsAiStorage): HumanVsAiMatchConfig | null {
  const settings = readPracticeDeckSettings(HUMAN_VS_AI_STORAGE_KEY, storage);
  return settings
    ? { ...settings, strategyId: getSafeAutomatedActionStrategyOption(settings.strategyId).id }
    : null;
}

export function loadHumanVsAiConfig(storage?: HumanVsAiStorage): HumanVsAiMatchConfig {
  return readStoredHumanVsAiConfig(storage) ?? createDefaultHumanVsAiConfig();
}

export function saveHumanVsAiConfig(
  config: HumanVsAiMatchConfig,
  storage?: HumanVsAiStorage,
): void {
  const resolvedStorage = resolveStorage(storage);
  if (!resolvedStorage) {
    return;
  }

  resolvedStorage.setItem(HUMAN_VS_AI_STORAGE_KEY, JSON.stringify(config));
}
