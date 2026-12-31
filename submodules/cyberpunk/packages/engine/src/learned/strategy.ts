/**
 * `AIStrategy` wrapper around a learned policy so the automation harness
 * (`runAutoMatch`, bot-lab) can drive a full game with real inference. Every
 * decision — actions and every pending-choice variant — goes through
 * `chooseLearnedPolicyCommand`, so a mounted checkpoint plays exactly as it did
 * in training. Like the rest of `learned/`, this reads the authoritative state
 * through `LocalEngine` and is deliberately unregistered: mounting a trained
 * policy in production stays a separate product decision, so callers construct
 * the strategy explicitly instead of resolving it from the registry.
 */
import type {
  AIStrategy,
  ChoiceResolver,
  DecisionContext,
  MoveDecision,
} from "../automation/types.ts";
import { LocalEngine } from "../transport/local-engine.ts";
import type { ChoicePrompt } from "../view/player-prompt.ts";
import type { PendingChoiceType } from "../types/match-state.ts";
import {
  chooseLearnedPolicyCommand,
  type ChooseLearnedPolicyOptions,
  type LearnedPolicy,
} from "./policy.ts";

export interface LearnedPolicyStrategyOptions extends ChooseLearnedPolicyOptions {
  /** Strategy name for logs and command ids. Defaults to "learned-policy". */
  name?: string;
}

function decideWithPolicy(
  ctx: DecisionContext,
  policy: LearnedPolicy,
  options: ChooseLearnedPolicyOptions,
): MoveDecision {
  // The chooser materializes legal actions from the authoritative state,
  // exactly like the training bridge; a search fork or mock handle cannot
  // provide that, and pretending otherwise would hide the mismatch.
  if (!(ctx.engine instanceof LocalEngine)) {
    return { kind: "stuck", reason: "learned policy needs the authoritative LocalEngine" };
  }
  const choice = chooseLearnedPolicyCommand(ctx.engine, ctx.playerId, policy, ctx.rng, options);
  // Concede is offered only when ordinary legal-action enumeration failed.
  // Hand it back as stuck so the harness records an automation concession; as
  // a command it would pass for a concession the policy chose.
  if (!choice || choice.entry.harnessConcession) {
    return {
      kind: "stuck",
      reason: "learned policy found no legal action; the harness concedes as in training",
    };
  }
  return { kind: "command", move: choice.command.move, args: choice.command.args };
}

/**
 * One per-variant resolver so `ChoiceResolverMap` fails to compile if a
 * pending-choice variant is added without a matching entry below. The choice
 * argument is intentionally unused: the chooser re-derives the prompt from the
 * engine so the policy sees the same materialization training saw.
 */
function learnedChoiceResolver<K extends PendingChoiceType>(
  policy: LearnedPolicy,
  options: ChooseLearnedPolicyOptions,
): ChoiceResolver<Extract<ChoicePrompt, { type: K }>> {
  return (_choice, ctx) => decideWithPolicy(ctx, policy, options);
}

export function createLearnedPolicyStrategy(
  policy: LearnedPolicy,
  options: LearnedPolicyStrategyOptions = {},
): AIStrategy {
  return {
    name: options.name ?? "learned-policy",
    decideAction: (ctx) => decideWithPolicy(ctx, policy, options),
    decideChoice: {
      scry: learnedChoiceResolver(policy, options),
      revealDestination: learnedChoiceResolver(policy, options),
      chooseTarget: learnedChoiceResolver(policy, options),
      chooseEffect: learnedChoiceResolver(policy, options),
      chooseTrigger: learnedChoiceResolver(policy, options),
      chooseGigsToSteal: learnedChoiceResolver(policy, options),
      preventGigSteal: learnedChoiceResolver(policy, options),
      chooseCardToPlay: learnedChoiceResolver(policy, options),
      chooseCardToMove: learnedChoiceResolver(policy, options),
      chooseCardType: learnedChoiceResolver(policy, options),
      gainGig: learnedChoiceResolver(policy, options),
      redirectDefeat: learnedChoiceResolver(policy, options),
      chooseSacrificialGear: learnedChoiceResolver(policy, options),
      chooseFirstPlayer: learnedChoiceResolver(policy, options),
    },
  };
}
