import { createRiftboundExpert, RIFTBOUND_EXPERT, type GameState } from "@tcg/riftbound-engine";

/** Fixed work limits keep the review policy deterministic across machines. */
export const REVIEW_SEARCH = {
  maxNodes: 768,
  depth: 6,
  beamWidth: 3,
  candidatesPerNode: 24,
  reviewSafety: true,
  equipmentDevelopment: true,
};
export const REVIEW_POLICY = "expert-review-v56" as const;
export function createReviewBot(options: { groupPayments?: boolean } = {}) {
  const decide = createRiftboundExpert({ ...REVIEW_SEARCH, groupPayments: options.groupPayments });
  return (state: GameState) => {
    const started = performance.now();
    const result = decide(state);
    const { action, actions, ...search } = result;
    return {
      action,
      ...(actions ? { actions } : {}),
      decision: {
        ...search,
        enginePolicy: RIFTBOUND_EXPERT.id,
        profile: REVIEW_POLICY,
        limits: { ...(search.effectiveLimits ?? REVIEW_SEARCH) },
        durationMs: performance.now() - started,
      },
    };
  };
}
export const decideReviewBot = createReviewBot();
export type ReviewDecision = ReturnType<typeof decideReviewBot>;
