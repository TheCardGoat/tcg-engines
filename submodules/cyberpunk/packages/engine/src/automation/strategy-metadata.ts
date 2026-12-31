import type { GreedyWeights } from "./strategies/index.ts";
import type { BotInformationPolicy, BotStrategyDescriptorV1 } from "@tcg/bot-core";
import currentPromotion from "./promotions/current.json" with { type: "json" };
export interface AutomatedActionStrategyMetadata extends Omit<
  BotStrategyDescriptorV1,
  "schemaVersion" | "game" | "strategyVersion" | "cardProfileVersion" | "productionEligible"
> {
  id: string;
  label: string;
  description: string;
  informationPolicy: BotInformationPolicy;
  testOnly?: boolean;
}

export interface AutomatedActionPromotion {
  readonly promotedStrategyId: string;
  readonly informationPolicy: BotInformationPolicy;
  readonly strategyConfig?: Readonly<Record<string, unknown>>;
}

const STATIC_AUTOMATED_ACTION_STRATEGY_METADATA: readonly AutomatedActionStrategyMetadata[] = [
  {
    id: "default",
    label: "Recommended",
    description:
      "Runs Expert (full information). Plans action sequences and opponent replies. Sees both hands, both decks in order, and face-down Legends.",
    informationPolicy: "oracle",
  },
  {
    id: "greedy",
    label: "Greedy",
    description: "Priority-list heuristic exposed for direct simulator and comparison runs.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "tactical",
    label: "Sharp",
    description:
      "Looks ahead before committing: scores the board and plans around the replies the opponent is likely to have.",
    informationPolicy: "public",
  },
  {
    id: "tactical-ability-aware",
    label: "Masterful",
    description:
      "Uses public information to read card roles, timing windows, and visible board requirements when planning.",
    informationPolicy: "public",
  },
  {
    id: "expert-oracle",
    label: "Expert (full information)",
    description:
      "Plans action sequences and opponent replies. Sees both hands, both decks in order, and face-down Legends.",
    informationPolicy: "oracle",
  },
  {
    id: "expert-oracle-choombattler",
    label: "Expert (Choombattler-tuned)",
    description:
      "Expert planner with board weights informed by the decoded Choombattler Expert evaluation: hand tax, ready-power emphasis, deck-out cliff, higher unit material. Opt-in until it passes the paired gate.",
    informationPolicy: "oracle",
    testOnly: true,
  },
  {
    id: "oracle-fast",
    label: "Fast oracle (bounded)",
    description:
      "Choombattler-informed weights with a bounded search budget (beam 3, depth 6) for bulk training seats; sub-second per decision.",
    informationPolicy: "oracle",
    testOnly: true,
  },
  {
    id: "expert-oracle-choombattler-deep",
    label: "Expert (Choombattler-deep)",
    description:
      "Choombattler-tuned weights with a doubled search budget (beam 9, depth 20, 6 reply lines) and raised unit-development value. Reference-matches only; several minutes per decision.",
    informationPolicy: "oracle",
    testOnly: true,
  },
  {
    id: "expert-oracle-choombattler-deep-v2",
    label: "Expert (Choombattler-deep v2)",
    description:
      "Deep-search expert with defense-weighted board eval (blockers, deck-out cliff) tuned against the Choombattler Expert worker's aggro window. Reference-matches only.",
    informationPolicy: "oracle",
    testOnly: true,
  },
  {
    id: "first-legal",
    label: "First legal",
    description: "Test strategy that picks the first actionable move the engine offers.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "random",
    label: "Random",
    description: "Test strategy that samples legal moves and candidates uniformly.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "attack-rival-only",
    label: "Always attack",
    description:
      "A sparring partner that attacks the rival Gig area whenever it can and never fights Units.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "attack-unit-only",
    label: "Attack unit only",
    description: "Test strategy that forces the first available Unit fight, useful for combat QA.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "call-legend-only",
    label: "Call legend only",
    description: "Test strategy that calls a Legend when possible, then falls back to passing.",
    informationPolicy: "public",
    testOnly: true,
  },
  {
    id: "pass-only",
    label: "Only passes",
    description:
      "A practice dummy that never plays cards — it advances phases so you can develop freely.",
    informationPolicy: "public",
    testOnly: true,
  },
];
export function isGreedyWeights(value: unknown): value is GreedyWeights {
  if (!value || typeof value !== "object") return false;
  const weights = value as Partial<GreedyWeights>;
  return (
    typeof weights.ownNearWinThreshold === "number" &&
    typeof weights.rivalNearWinThreshold === "number" &&
    typeof weights.mulliganMinCheapCards === "number" &&
    typeof weights.mulliganCheapCostThreshold === "number" &&
    typeof weights.mulliganMinSellable === "number" &&
    typeof weights.fightMinMargin === "number" &&
    !!weights.defaultPriority &&
    typeof weights.defaultPriority === "object" &&
    !!weights.ownNearWinPriority &&
    typeof weights.ownNearWinPriority === "object" &&
    !!weights.rivalNearWinPriority &&
    typeof weights.rivalNearWinPriority === "object"
  );
}

export function buildAutomatedActionStrategyMetadata(
  promotion: AutomatedActionPromotion,
): readonly AutomatedActionStrategyMetadata[] {
  if (
    STATIC_AUTOMATED_ACTION_STRATEGY_METADATA.some(
      (option) => option.id === promotion.promotedStrategyId,
    ) ||
    !isGreedyWeights(promotion.strategyConfig?.greedyWeights)
  )
    return STATIC_AUTOMATED_ACTION_STRATEGY_METADATA;
  return [
    {
      id: promotion.promotedStrategyId,
      label: `${promotion.promotedStrategyId} (promoted)`,
      description: "Promoted greedy strategy reconstructed from its audited bot-lab weights.",
      informationPolicy: promotion.informationPolicy,
    },
    ...STATIC_AUTOMATED_ACTION_STRATEGY_METADATA,
  ];
}
export { STATIC_AUTOMATED_ACTION_STRATEGY_METADATA };
export const AUTOMATED_ACTION_STRATEGY_METADATA = buildAutomatedActionStrategyMetadata(
  currentPromotion as AutomatedActionPromotion,
);
