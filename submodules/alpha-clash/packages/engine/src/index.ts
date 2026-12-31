export { playPermission } from "./play-permissions.ts";
export {
  applyCommand,
  previewResourceCost,
  optionalSelfCostReductionCountLimit,
  activationSendCostCandidates,
} from "./commands.ts";
export {
  AC_JUDGE_MOVE_IDS,
  AC_JUDGE_COUNTERS,
  AC_JUDGE_ZONES,
  isAcJudgeMove,
  parseAcJudgeCommand,
  applyAcJudgeCommand,
  type AcJudgeCommand,
} from "./judge.ts";
export {
  checkClashIntegrity,
  declareObstructors,
  endClash,
  initiateClash,
  resolveClashDamage,
} from "./combat.ts";
export {
  applyDamage,
  attachmentPrices,
  checkStateBasedActions,
  executeEffects,
  fireTriggers,
  payTriggerCost,
  resolveEffectTargets,
  optionalSendPartnerIds,
} from "./effects.ts";
export { projectState } from "./projection.ts";
export type { ProjectedCard, ProjectedState } from "./projection.ts";
export {
  canPayCost,
  payAttachCost,
  payCost,
  resourceColors,
  PORTAL_ACTIVATION_COST,
} from "./resources.ts";
export {
  abilitiesOf,
  abilitiesForActivation,
  canEnterResource,
  conditionMet,
  createInitialState,
  validateDeck,
  voidReplayPermission,
  drawCards,
  actionModeCount,
  effectiveAttack,
  effectiveDefense,
  effectiveKeywords,
  initialAttack,
  initialDefense,
  getContender,
  getDefinition,
  hasKeyword,
  isInPlayZone,
  keywordValue,
  logMove,
  normalizeNamedCounters,
  loseGame,
  moveCardToZone,
  random,
  shuffleInPlace,
} from "./state.ts";
export type { CreateMatchOptions, DeckConfig } from "./state.ts";
export { opponentOf } from "./types.ts";
export type {
  AcCommand,
  AcResourcePayment,
  AcPhase,
  AcWinReason,
  ClashState,
  CommandResult,
  EffectContext,
  MatchState,
  MoveLogEntry,
  PendingChoice,
  PlayerId,
  RuntimeCard,
  RuntimePlayer,
  StandbyItem,
  TempMod,
  TriggerEvent,
} from "./types.ts";

export { deckOrderOptions } from "./deck-order-choice.ts";

export { collectChosenSelectorEntries, activationSelectorEntries } from "./target-declarations.ts";

export { createAlphaClashExpert } from "./automation/expert-oracle.ts";
export {
  manifestOptions,
  manifestCandidates,
  manifestPaymentSize,
  manifestError,
} from "./manifest.ts";
export { alphaClashExpertCandidates, manifestPayments } from "./automation/candidates.ts";
export { evaluateAlphaClash } from "./automation/evaluate.ts";
export { alphaClashSearchActor, forkAlphaClashState } from "./automation/search-state.ts";

export { activationRequiresX } from "./activation-declarations.ts";
export { canActivateSetCard } from "./commands.ts";

export { offersZeroCost } from "./next-cost-reductions.ts";
