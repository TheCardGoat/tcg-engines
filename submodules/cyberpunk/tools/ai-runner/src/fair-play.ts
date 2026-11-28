/**
 * CardQuest fair-play policy for the ai-runner.
 *
 * Every bot used for deck results must see only what a real player sees.
 * Bots that see hidden information (the rival's hand, deck order, face-down
 * Legends) are "learn mode" bots: useful for studying what perfect
 * information would do, never for deck rankings. They only run when the
 * caller passes `--learn`, and learn-mode output is stamped so it cannot be
 * mixed into ranking data.
 *
 * Learn-only strategies:
 * - expert-oracle: reads the full-information oracle view by design.
 * - monte-carlo*, mcts*: their rollouts run on `engine.fork()`, which is a
 *   structuredClone of the true match state (LocalEngine.fork), so each
 *   rollout draws from the real deck order and plays against the real hand.
 *
 * `default` maps to greedy here (upstream's engine default is the oracle).
 */
export const FAIR_DEFAULT_STRATEGY = "greedy";

export const LEARN_ONLY_STRATEGIES: ReadonlySet<string> = new Set([
  "expert-oracle",
  "monte-carlo",
  "monte-carlo-greedy",
  "mcts",
  "mcts-greedy",
]);

export function isLearnOnlyStrategy(name: string): boolean {
  return LEARN_ONLY_STRATEGIES.has(name);
}

/** Throws when a learn-only strategy is requested without learn mode. */
export function assertFairStrategies(names: readonly (string | undefined)[], learn: boolean): void {
  if (learn) return;
  const blocked = [...new Set(names.filter((n): n is string => !!n && isLearnOnlyStrategy(n)))];
  if (blocked.length === 0) return;
  throw new Error(
    `${blocked.join(", ")} can see hidden information (the rival's hand or deck order). ` +
      `Re-run with --learn to use it in learn mode; learn-mode results are stamped and ` +
      `must not be used for deck rankings. Fair strategies: greedy, heuristic, tactical, random, ` +
      `first-legal, attack-rival-only.`,
  );
}

/** Drops learn-only strategies from a default list unless learn mode is on. */
export function fairStrategyList(names: readonly string[], learn: boolean): string[] {
  return learn ? [...names] : names.filter((n) => !isLearnOnlyStrategy(n));
}

export const LEARN_MODE_BANNER =
  "LEARN MODE: hidden-information bots allowed. These results are not fair-play and must not be used for deck rankings.";
