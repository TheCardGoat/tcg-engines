/**
 * Inference for OpenSpiel-trained Cyberpunk policies (see docs/
 * cyberpunk-learned-policy-inference.md). Driver/adapter-facing: unlike the
 * automation/ strategies these modules read the authoritative state through
 * `validateCommand` and `LocalEngine`, exactly like the training bridge.
 */
export {
  enumerateScryActions,
  isAtomicAdjustGigChoice,
  enumerateCandidateDecisions,
  materializeLegalActions,
  type LegalAction,
  type LegalActionSource,
} from "./legal-actions.ts";
export {
  chooseLearnedPolicyCommand,
  decodeLearnedPolicy,
  encodeLearnedPolicyWeights,
  isLearnedPolicySpec,
  learnedPolicyExponentials,
  learnedPolicyScores,
  quantizedObservation,
  type LearnedPolicy,
  type LearnedPolicyChoice,
  type LearnedPolicySpec,
} from "./policy.ts";
export { createLearnedPolicyStrategy, type LearnedPolicyStrategyOptions } from "./strategy.ts";
