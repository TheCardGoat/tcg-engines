import {
  attackOnlyStrategy,
  firstLegalStrategy,
  heuristicStrategy,
  passOnlyStrategy,
  randomStrategy,
  type FabBotStrategy,
} from "./bot-strategies.ts";
import {
  defendOnlyStrategy,
  neverDefendStrategy,
  valueExtractStrategy,
} from "./heuristic/goldfish.ts";
import { FAB_HERO_PROFILE_BINDINGS, heroProfileStrategy } from "./heuristic/profiles/index.ts";

import {
  FAB_AUTOMATED_ACTION_STRATEGY_METADATA,
  DEFAULT_FAB_AUTOMATED_ACTION_STRATEGY_ID,
  type FabAutomatedActionStrategyMetadata,
} from "./strategy-metadata.ts";
export { DEFAULT_FAB_AUTOMATED_ACTION_STRATEGY_ID } from "./strategy-metadata.ts";
export type { FabStrategyScope } from "./strategy-metadata.ts";
export interface FabAutomatedActionStrategyOption extends FabAutomatedActionStrategyMetadata {
  readonly strategy: FabBotStrategy;
}
const genericStrategies: Record<string, FabBotStrategy> = {
  "hero-profile": heroProfileStrategy,
  "value-extract": valueExtractStrategy,
  "defend-only": defendOnlyStrategy,
  "never-defend": neverDefendStrategy,
  heuristic: heuristicStrategy,
  "attack-only": attackOnlyStrategy,
  "first-legal": firstLegalStrategy,
  random: randomStrategy,
  "pass-only": passOnlyStrategy,
};
export const FAB_AUTOMATED_ACTION_STRATEGIES: readonly FabAutomatedActionStrategyOption[] =
  FAB_AUTOMATED_ACTION_STRATEGY_METADATA.map((metadata) => {
    const strategy =
      genericStrategies[metadata.id] ??
      FAB_HERO_PROFILE_BINDINGS.find((binding) => binding.id === metadata.id)?.strategy;
    if (!strategy) throw new Error(`Missing FAB strategy: ${metadata.id}`);
    return { ...metadata, strategy };
  });

export function getFabAutomatedActionStrategyOption(
  strategyId: string,
): FabAutomatedActionStrategyOption | undefined {
  return FAB_AUTOMATED_ACTION_STRATEGIES.find((option) => option.id === strategyId);
}

export function resolveFabAutomatedActionStrategyOption(
  strategyId: string | null | undefined,
  defaultStrategyId: string = DEFAULT_FAB_AUTOMATED_ACTION_STRATEGY_ID,
): FabAutomatedActionStrategyOption {
  return (
    (strategyId ? getFabAutomatedActionStrategyOption(strategyId) : undefined) ??
    getFabAutomatedActionStrategyOption(defaultStrategyId) ??
    FAB_AUTOMATED_ACTION_STRATEGIES[0]!
  );
}

export function getSafeFabAutomatedActionStrategyOption(
  strategyId?: string | null,
): FabAutomatedActionStrategyOption {
  return resolveFabAutomatedActionStrategyOption(
    strategyId,
    DEFAULT_FAB_AUTOMATED_ACTION_STRATEGY_ID,
  );
}
