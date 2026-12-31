import { STATIC_AUTOMATED_ACTION_STRATEGY_METADATA, isGreedyWeights } from "./strategy-metadata.ts";
export { isGreedyWeights } from "./strategy-metadata.ts";
import {
  attackUnitOnlyStrategy,
  attackRivalOnlyStrategy,
  callLegendOnlyStrategy,
  defaultStrategy,
  createGreedyStrategy,
  firstLegalStrategy,
  greedyStrategy,
  passOnlyStrategy,
  randomStrategy,
} from "./strategies/index.ts";
import { abilityAwareTacticalStrategy, tacticalStrategy } from "./search/tactical.ts";
import {
  choombattlerDeepV2OracleStrategy,
  choombattlerDeepOracleStrategy,
  choombattlerFastOracleStrategy,
  choombattlerTunedOracleStrategy,
  expertOracleStrategy,
} from "./search/expert-oracle.ts";
import type { AIStrategy } from "./types.ts";
import type { BotInformationPolicy, BotStrategyDescriptorV1 } from "@tcg/bot-core";
import currentPromotion from "./promotions/current.json" with { type: "json" };

/** Bump whenever shipped decision behavior changes in a promotion-relevant way. */
export const CYBERPUNK_AUTOMATION_REVISION = "cyberpunk-automation-v16";

export interface AutomatedActionStrategyOption extends Omit<
  BotStrategyDescriptorV1,
  "schemaVersion" | "game" | "strategyVersion" | "cardProfileVersion" | "productionEligible"
> {
  id: string;
  label: string;
  description: string;
  strategy: AIStrategy;
  informationPolicy: BotInformationPolicy;
  testOnly?: boolean;
}

interface AutomatedActionPromotion {
  readonly promotedStrategyId: string;
  readonly informationPolicy: BotInformationPolicy;
  readonly strategyConfig?: Readonly<Record<string, unknown>>;
}

const staticStrategies: Record<string, AIStrategy> = {
  default: defaultStrategy,
  greedy: greedyStrategy,
  tactical: tacticalStrategy,
  "tactical-ability-aware": abilityAwareTacticalStrategy,
  "expert-oracle": expertOracleStrategy,
  "expert-oracle-choombattler": choombattlerTunedOracleStrategy,
  "oracle-fast": choombattlerFastOracleStrategy,
  "expert-oracle-choombattler-deep": choombattlerDeepOracleStrategy,
  "expert-oracle-choombattler-deep-v2": choombattlerDeepV2OracleStrategy,
  "first-legal": firstLegalStrategy,
  random: randomStrategy,
  "attack-rival-only": attackRivalOnlyStrategy,
  "attack-unit-only": attackUnitOnlyStrategy,
  "call-legend-only": callLegendOnlyStrategy,
  "pass-only": passOnlyStrategy,
};
const STATIC_AUTOMATED_ACTION_STRATEGIES: readonly AutomatedActionStrategyOption[] =
  STATIC_AUTOMATED_ACTION_STRATEGY_METADATA.map((metadata) => {
    const strategy = staticStrategies[metadata.id];
    if (!strategy) throw new Error(`Missing strategy: ${metadata.id}`);
    return { ...metadata, strategy };
  });

export function buildAutomatedActionStrategyOptions(
  promotion: AutomatedActionPromotion,
): readonly AutomatedActionStrategyOption[] {
  if (
    STATIC_AUTOMATED_ACTION_STRATEGIES.some((option) => option.id === promotion.promotedStrategyId)
  ) {
    return STATIC_AUTOMATED_ACTION_STRATEGIES;
  }

  const weights = promotion.strategyConfig?.greedyWeights;
  if (!isGreedyWeights(weights)) {
    return STATIC_AUTOMATED_ACTION_STRATEGIES;
  }

  return [
    {
      id: promotion.promotedStrategyId,
      label: `${promotion.promotedStrategyId} (promoted)`,
      description: "Promoted greedy strategy reconstructed from its audited bot-lab weights.",
      strategy: createGreedyStrategy(weights, promotion.promotedStrategyId),
      informationPolicy: promotion.informationPolicy,
    },
    ...STATIC_AUTOMATED_ACTION_STRATEGIES,
  ];
}

export const AUTOMATED_ACTION_STRATEGIES = buildAutomatedActionStrategyOptions(
  currentPromotion as AutomatedActionPromotion,
);

// Bot games explicitly permit hidden information. Keep this choice separate
// from currentPromotion, which records the older public-information lab audit.
export const DEFAULT_AUTOMATED_ACTION_STRATEGY_ID = "expert-oracle";

export function getAutomatedActionStrategyOption(
  strategyId: string,
): AutomatedActionStrategyOption | undefined {
  return AUTOMATED_ACTION_STRATEGIES.find((option) => option.id === strategyId);
}

export function getSafeAutomatedActionStrategyOption(
  strategyId?: string | null,
): AutomatedActionStrategyOption {
  const requestedId =
    !strategyId || strategyId === "default" ? DEFAULT_AUTOMATED_ACTION_STRATEGY_ID : strategyId;
  const requestedOption = getAutomatedActionStrategyOption(requestedId);
  if (requestedOption) return requestedOption;

  const defaultOption =
    getAutomatedActionStrategyOption(DEFAULT_AUTOMATED_ACTION_STRATEGY_ID) ??
    AUTOMATED_ACTION_STRATEGIES[0];
  if (defaultOption) return defaultOption;

  throw new Error("No Cyberpunk automated action strategies are registered.");
}
