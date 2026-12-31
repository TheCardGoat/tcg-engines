export type {
  AIStrategy,
  ChoiceResolver,
  ChoiceResolverMap,
  DecisionContext,
  DecisionDiagnostics,
  MoveDecision,
  StepResult,
  StepResultActed,
  StepResultIdle,
  StepResultStuck,
  StepResultIllegal,
  TurnResult,
} from "./types.ts";

export { AIPlayer, type AIPlayerOptions, type AIPlayerDecision } from "./ai-player.ts";
export { buildDecisionContext } from "./decision-context.ts";
export {
  createExpertOracleStrategy,
  choombattlerTunedOracleStrategy,
  expertOracleStrategy,
  type ExpertOracleOptions,
} from "./search/expert-oracle.ts";
export {
  runAutoMatch,
  type RunAutoMatchOptions,
  type AutoMatchResult,
  type AutoMatchLogEntry,
} from "./run-auto-match.ts";

export {
  buildCoachDump,
  type CoachDumpMeta,
  type CoachDumpStep,
  type CoachDumpMoveLog,
  type CoachDumpGameEvent,
  type CoachMatchDump,
} from "./coach-dump.ts";

export {
  defaultChoiceResolvers,
  scryResolver,
  revealDestinationResolver,
  chooseTargetResolver,
  chooseEffectResolver,
  chooseGigsToStealResolver,
  chooseCardToPlayResolver,
  chooseCardToMoveResolver,
} from "./resolvers/index.ts";

export {
  defaultStrategy,
  firstLegalStrategy,
  randomStrategy,
  passOnlyStrategy,
  attackUnitOnlyStrategy,
  attackRivalOnlyStrategy,
  callLegendOnlyStrategy,
  greedyStrategy,
  createGreedyStrategy,
  DEFAULT_GREEDY_WEIGHTS,
  decisionFromMove,
  isGreedyAIStrategy,
  type ArgPicker,
  type GreedyWeights,
  type GreedyAIStrategy,
} from "./strategies/index.ts";

export { withDeckProfile, boundDeckProfile, isTacticalAIStrategy } from "./bind-profile.ts";

// The observation and action encoding a learned policy is trained on, shared
// with the OpenSpiel bridge so inference and training cannot drift apart.
export {
  OBSERVATION_LAYOUT,
  OBSERVATION_SHAPE,
  OBSERVATION_SIZE,
  LEGACY_OBSERVATION_PREFIX_SIZE,
  isOrdinaryActionObservation,
  encodeObservation,
  encodeObservationString,
} from "./learned/observation.ts";
export { ACTION_SPACE_SIZE, type ActionEncodingVersion } from "./learned/action-space.ts";
export {
  fnv1a,
  canonicalSlot,
  assignSlots,
  cardIdent,
  gigIdent,
  canonicalAction,
  describeAction,
  type SlotAssignment,
} from "./learned/canonical-action.ts";
export {
  policyExponentials,
  policyTemperature,
  validateOrdinaryActionTemperature,
} from "./learned/policy-temperature.ts";
export type { TacticalAIStrategy } from "./bind-profile.ts";

export type {
  DeckStrategyProfile,
  DeckMulliganTuning,
  GearHostPreferType,
  GearHostMatch,
} from "./deck-profile.ts";

export {
  AUTOMATED_ACTION_STRATEGIES,
  CYBERPUNK_AUTOMATION_REVISION,
  DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
  buildAutomatedActionStrategyOptions,
  getAutomatedActionStrategyOption,
  getSafeAutomatedActionStrategyOption,
  isGreedyWeights,
  type AutomatedActionStrategyOption,
} from "./strategy-registry.ts";

export {
  monteCarloStrategy,
  monteCarloGreedyStrategy,
  createMonteCarloStrategy,
  type MonteCarloOptions,
} from "./search/monte-carlo.ts";

export {
  mctsStrategy,
  mctsGreedyStrategy,
  createMctsStrategy,
  type MctsOptions,
} from "./search/mcts.ts";

export {
  abilityAwareTacticalStrategy,
  tacticalStrategy,
  createTacticalStrategy,
  type TacticalStrategyOptions,
} from "./search/tactical.ts";

export {
  evaluateBoard,
  extractBoardFeatures,
  DEFAULT_BOARD_EVALUATION_WEIGHTS,
  type BoardEvaluationWeights,
  type BoardFeatures,
} from "./search/evaluate-board.ts";

export { assertNever } from "./util/assert-never.ts";
