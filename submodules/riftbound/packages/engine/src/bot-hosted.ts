import { decideRiftboundExpert, type ExpertOptions } from "./bot.ts";
import { suggestedActions } from "./actions.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

/**
 * Hosted-match automation entrypoint. Server engines compose these exports so
 * a hosted bot turn commits through the same dispatch path as player commands
 * instead of duplicating decision-to-command translation in the adapter.
 * Decisions stay full-information: only the authoritative reducer state is read.
 */

/** The selected hosted default. Unknown requested ids resolve here. */
export const RIFTBOUND_HOSTED_STRATEGY_ID = "expert";

/** A named hosted strategy: the selected expert with a bounded search budget. */
export interface RiftboundHostedStrategyOption {
  readonly id: string;
  readonly options: ExpertOptions;
}

/**
 * Hosted strategy registry. `expert` is the selected default (see
 * docs/hosted-bot-policy-2026-12-23.md for the measured trade-off and the
 * selection rule); `expert-full` keeps the unbounded tournament budget and
 * `expert-fast` the conservative review probes, both by explicit id.
 */
export const RIFTBOUND_HOSTED_STRATEGIES: Readonly<Record<string, RiftboundHostedStrategyOption>> =
  {
    expert: { id: "expert", options: { maxNodes: 128 } },
    "expert-full": { id: "expert-full", options: {} },
    "expert-fast": { id: "expert-fast", options: { reviewSafety: true } },
  };

export function resolveRiftboundHostedStrategy(
  strategyId?: string | null,
): RiftboundHostedStrategyOption {
  // hasOwn keeps inherited keys ("constructor", "toString") from resolving:
  // they would bypass the budget with undefined options and report no
  // strategyId. Known ids resolve themselves; everything else falls back to
  // the selected default, mirroring the other engines' hosted resolvers.
  const known =
    strategyId && Object.hasOwn(RIFTBOUND_HOSTED_STRATEGIES, strategyId)
      ? RIFTBOUND_HOSTED_STRATEGIES[strategyId]
      : undefined;
  return known ?? RIFTBOUND_HOSTED_STRATEGIES[RIFTBOUND_HOSTED_STRATEGY_ID]!;
}

/** One atomic hosted command: a single action or a validated rune-payment
 * prefix that funds the play or activation it precedes. */
export interface RiftboundHostedCommand {
  readonly actions: readonly Action[];
  /** Telemetry family naming the command: the sole action type or execute_plan. */
  readonly family: string;
}

function hostedCommand(actions: readonly Action[]): RiftboundHostedCommand {
  return {
    actions,
    family: actions.length === 1 ? actions[0]!.type : "execute_plan",
  };
}

/** Group the searched rune payments with the play or activation they fund so a
 * hosted dispatch commits the complete purchase atomically. `options` selects
 * the decision budget; adapters pass the resolved strategy's options. */
export function chooseRiftboundHostedCommand(
  state: GameState,
  options: ExpertOptions,
): RiftboundHostedCommand | undefined {
  if (state.winner) return undefined;
  const decision = decideRiftboundExpert(state, options);
  const paidIndex = decision.paymentPlan?.findIndex((step) => step.action.type !== "rune") ?? -1;
  const paid = decision.paymentPlan?.[paidIndex]?.action;
  if (paidIndex > 0 && (paid?.type === "play" || paid?.type === "activate"))
    return hostedCommand(decision.paymentPlan!.slice(0, paidIndex + 1).map((step) => step.action));
  return hostedCommand([decision.action]);
}

/** Safe recovery probe: the first legal action that is neither a concession nor
 * a board correction. Requires a live prompt window to exist at all. */
export function firstLegalRiftboundHostedFallback(
  state: GameState,
  player: PlayerId = state.prompt?.player ?? state.priority,
): RiftboundHostedCommand | undefined {
  if (state.winner) return undefined;
  for (const action of suggestedActions(state, player))
    if (action.type !== "concede" && action.type !== "manualCorrection")
      return hostedCommand([action]);
  return undefined;
}
