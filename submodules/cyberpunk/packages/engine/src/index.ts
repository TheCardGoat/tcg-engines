export * from "./types/index.ts";
export {
  createMatchState,
  createInitialGameState,
  createEmptyPlayerState,
  populatePlayerBoard,
  chooseFirstPlayer,
  applyOpeningHand,
  isOpeningHandPlaceholderIdentity,
  getOpponentId,
} from "./state/initial-state.ts";
export type { CreateMatchStateOptions } from "./state/initial-state.ts";
export { SeededRNG, seedFromString, nextRandom, createRandomAPI } from "./state/rng.ts";
export {
  setCardRegistry,
  clearCardRegistry,
  getCardRegistry,
  getDefinition,
  tryGetDefinition,
  overrideDefinition,
  clearDefinitionOverride,
  getInstance,
  tryGetInstance,
  getDefinitionFor,
  defOf,
  tryDefOf,
  getEffectiveActivePlayerId,
  isOpeningHandDecisionWindow,
} from "./state/index.ts";
export type { PriorityView } from "./state/turn-info.ts";
export {
  processCommand,
  validateCommand,
  enumerateMoves,
  registerMove,
  registerMoves,
  getMoveRegistry,
} from "./command/index.ts";
export {
  allMoves,
  MOVE_IDS,
  MANUAL_MOVE_IDS,
  manualMoves,
  type MoveId,
  type ManualMoveId,
} from "./moves/index.ts";
export { getProjectedDirectAttackGigStealCount } from "./moves/index.ts";
export { bothFixerAreasEmpty, turnsUntilOvertime } from "./moves/overtime.ts";
export { callLegendEddieCost, CALL_LEGEND_COST } from "./moves/call-legend.ts";
export {
  abilityEddieCost,
  availableEddies,
  legendCanPayEddie,
  reservedLegendIdsForAbilityCosts,
  spendReadyLegendsForEddies,
} from "./moves/eddie-resources.ts";
export { goSoloCost } from "./moves/go-solo.ts";
export {
  computeEffectiveCost,
  computeEffectiveCostDetails,
  type EffectiveCostDetails,
  type EffectiveCostModifierDetail,
} from "./moves/compute-effective-cost.ts";
export { createOperations } from "./operations/index.ts";
export type {
  Operations,
  ZoneOperations,
  CardOperations,
  GameOperations,
  GigOperations,
  EventOperations,
  LogOperations,
} from "./operations/index.ts";
export {
  resolveTarget,
  evaluateCondition,
  resolveNumericValue,
  hasValidGigCopyPair,
  isValidGigCopyPair,
  validateGigCopyPair,
  type ResolutionContext,
  type GigCopyPairInvalidReason,
  type GigCopyPairValidation,
} from "./effects/index.ts";
export {
  resolveEffect,
  effectHandlers,
  type EffectHandlerResult,
} from "./effects/handlers/index.ts";
export {
  filterMatchView,
  type FilteredMatchView,
  type FilteredCardView,
  type FilteredEffectView,
  type FilteredPlayerView,
} from "./view/filter.ts";
export type {
  AbilityConditionThresholdHint,
  AbilityRequirementHint,
  AbilityRoleHint,
  AbilityTimingHint,
  FilteredAbilityHint,
} from "./view/ability-hints.ts";
export {
  buildPlayerPrompt,
  type PlayerPrompt,
  type PlayerPromptStatus,
  type AvailableMove,
  type MoveInputSpec,
  type ChoicePrompt,
} from "./view/player-prompt.ts";
export { startTurn, checkWinConditions } from "./flow/index.ts";
export {
  getEffectivePower,
  getEffectivePower as computeEffectivePower,
  getEffectivePowerFromCatalog,
  getEffectiveKeywords,
  getEffectiveRules,
  isReadyFieldBlocker,
  getStreetCredForPlayer,
  getGigCount,
  recomputeActiveEffects,
} from "./active-effects/index.ts";
export { matchTriggers, type TriggerMatch } from "./triggers/index.ts";
export { LocalEngine } from "./transport/local-engine.ts";
export type {
  LocalEngineContinuationSnapshot,
  LocalEngineUndoEntry,
  TurnStartCheckpoint,
} from "./transport/local-engine.ts";

// Fixture-driven engine — exported so prototype apps (e.g. the simulator)
// can bootstrap a real MatchState using the same idioms as engine tests.
// Production game sessions should use LocalEngine + a server transport.
// `registerMatchers` lives in the testing/ subdir and is not re-exported
// here — vitest matchers are test-only.
export {
  CyberpunkTestEngine,
  P1,
  P2,
  PlayerHandle,
  ServerView,
  MoveFailedError,
  type CardRef,
} from "./testing/test-engine.ts";
export { createTestMatchState } from "./testing/test-state.ts";
export { fullGigArea } from "./testing/test-fixtures.ts";
export {
  createMockUnit,
  createMockProgram,
  createMockGear,
  createMockLegend,
} from "./testing/card-mocks.ts";
export type {
  PlayerFixture,
  FixtureCardEntry,
  FixtureCardState,
  GigFixtureEntry,
  TestEngineOptions,
} from "./testing/test-fixtures.ts";
export type { Transport, TransportMessage } from "./transport/types.ts";
export { InMemoryTransport } from "./transport/in-memory-transport.ts";
export {
  ReplayBuilder,
  ReplayEngine,
  ReplayExporter,
  UnifiedReplayBuilder,
  UnifiedReplayEngine,
  UnifiedReplayExporter,
} from "./replay/index.ts";
export type {
  MatchReplayData,
  CommandLogEntry,
  UnifiedReplayCommand,
  UnifiedReplaySnapshot,
  UnifiedReplayData,
  UnifiedReplayEngineOptions,
  UnifiedCreateRuntimeFn,
} from "./replay/index.ts";
export { buildAnimationScript, ANIMATION_DURATIONS_MS } from "./animation/index.ts";
export type {
  AnimationScript,
  AnimationStep,
  AnimationStepKind,
  CardAttachStep,
  CardEnterStep,
  CardExitReason,
  CardExitStep,
  CardLandStep,
  CardMoveStep,
  CardRevealStep,
  CombatRedirectStep,
  CombatStep,
  EntityStateChangeStep,
  EffectTargetSpec,
  EffectTargetStep,
  GameResultStep,
  GigMoveStep,
  LegendRevealStep,
  PhaseChangeStep,
  RandomizationStep,
  ResourceFloatStep,
  ResourceKind,
} from "./animation/index.ts";
export type { GameLogEntry } from "./logging/index.ts";
export {
  type PrivateField,
  privateField,
  stripPrivateFields,
  type MoveLog,
  type MoveLogBase,
  type MoveLogType,
  type PlayCardLog,
  type SellCardLog,
  type CallLegendLog,
  type AttackUnitLog,
  type AttackRivalLog,
  type UseBlockerLog,
  type ReactPassLog,
  type PassPhaseLog,
  type GainGigLog,
  type MulliganLog,
  type KeepHandLog,
  type ResolveCardToPlayLog,
  type ResolveCardToMoveLog,
  type ResolveDiscardFromHandLog,
  type ResolveStealGigsLog,
  type StolenGigLogEntry,
  type ConcedeLog,
  type ActivateAbilityLog,
  type SearchDeckLog,
  type ResolveSearchDeckLog,
  type ResolveRevealDestinationLog,
  type TurnStartedLog,
  type TurnEndedLog,
  type GameEndedLog,
  type GenericActionLog,
} from "./logging/index.ts";
export { formatActionLog, formatStolenGigSummary, enMessages } from "./logging/index.ts";
export {
  CYBERPUNK_ENGINE_RUNTIME,
  type CyberpunkEngineRuntimeFingerprint,
} from "./runtime-fingerprint.ts";

// AI automation (player-boundary safe).
export {
  AIPlayer,
  type AIPlayerOptions,
  type AIPlayerDecision,
  type AIStrategy,
  type ChoiceResolver,
  type ChoiceResolverMap,
  type DecisionContext,
  type DecisionDiagnostics,
  type MoveDecision,
  type StepResult,
  type StepResultActed,
  type StepResultIdle,
  type StepResultStuck,
  type StepResultIllegal,
  type TurnResult,
  buildDecisionContext,
  createExpertOracleStrategy,
  choombattlerTunedOracleStrategy,
  expertOracleStrategy,
  type ExpertOracleOptions,
  defaultChoiceResolvers,
  scryResolver,
  chooseTargetResolver,
  chooseEffectResolver,
  chooseGigsToStealResolver,
  chooseCardToPlayResolver,
  chooseCardToMoveResolver,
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
  isGreedyAIStrategy,
  isTacticalAIStrategy,
  withDeckProfile,
  boundDeckProfile,
  type GreedyWeights,
  type GreedyAIStrategy,
  type TacticalAIStrategy,
  type DeckStrategyProfile,
  type DeckMulliganTuning,
  AUTOMATED_ACTION_STRATEGIES,
  CYBERPUNK_AUTOMATION_REVISION,
  DEFAULT_AUTOMATED_ACTION_STRATEGY_ID,
  buildAutomatedActionStrategyOptions,
  getAutomatedActionStrategyOption,
  getSafeAutomatedActionStrategyOption,
  isGreedyWeights,
  type AutomatedActionStrategyOption,
  monteCarloStrategy,
  monteCarloGreedyStrategy,
  createMonteCarloStrategy,
  type MonteCarloOptions,
  mctsStrategy,
  mctsGreedyStrategy,
  createMctsStrategy,
  type MctsOptions,
  abilityAwareTacticalStrategy,
  tacticalStrategy,
  createTacticalStrategy,
  type TacticalStrategyOptions,
  evaluateBoard,
  extractBoardFeatures,
  DEFAULT_BOARD_EVALUATION_WEIGHTS,
  type BoardEvaluationWeights,
  type BoardFeatures,
  buildCoachDump,
  type CoachDumpMeta,
  type CoachDumpStep,
  type CoachDumpMoveLog,
  type CoachDumpGameEvent,
  type CoachMatchDump,
  decisionFromMove,
  type ArgPicker,
  runAutoMatch,
  type RunAutoMatchOptions,
  type AutoMatchResult,
  type AutoMatchLogEntry,
  assertNever,
  ACTION_SPACE_SIZE,
  type ActionEncodingVersion,
  OBSERVATION_LAYOUT,
  OBSERVATION_SHAPE,
  OBSERVATION_SIZE,
  LEGACY_OBSERVATION_PREFIX_SIZE,
  isOrdinaryActionObservation,
  encodeObservation,
  encodeObservationString,
  fnv1a,
  canonicalSlot,
  assignSlots,
  cardIdent,
  gigIdent,
  canonicalAction,
  describeAction,
  type SlotAssignment,
  policyExponentials,
  policyTemperature,
  validateOrdinaryActionTemperature,
} from "./automation/index.ts";
export {
  chooseLearnedPolicyCommand,
  createLearnedPolicyStrategy,
  decodeLearnedPolicy,
  encodeLearnedPolicyWeights,
  isLearnedPolicySpec,
  learnedPolicyExponentials,
  learnedPolicyScores,
  quantizedObservation,
  enumerateScryActions,
  isAtomicAdjustGigChoice,
  enumerateCandidateDecisions,
  materializeLegalActions,
  type LegalAction,
  type LegalActionSource,
  type LearnedPolicy,
  type LearnedPolicyChoice,
  type LearnedPolicySpec,
  type LearnedPolicyStrategyOptions,
} from "./learned/index.ts";

export { COMBAT_STATE_VERSION, restoreCombatState } from "./state/combat-state-version.ts";
export {
  CYBERPUNK_SNAPSHOT_SCHEMA_VERSION,
  migrateCyberpunkSnapshotState,
} from "./state/snapshot-migration.ts";
