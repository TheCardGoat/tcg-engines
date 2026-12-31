import { declaredMemoryObjects } from "../procedures/activation/memory-payment.ts";
import type { GrandArchiveObjectId } from "../game/identity.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import type { GrandArchivePrintedMemoryPaymentInspector } from "../procedures/activation/activation.ts";
import type { GrandArchiveCostPreviewStep } from "../procedures/activation/costs.ts";
import {
  matchesGrandArchiveCardFilter,
  GrandArchiveUnsupportedRuleError,
} from "../procedures/effects/evaluation.ts";
import { GrandArchivePaymentPreviewStop } from "./contribution-payment-preview.ts";

/** Canonical validation reached a payable random cost. No outcome was sampled. */
export class GrandArchiveMemoryPreviewReady extends Error {}

export function createGrandArchiveMemoryPaymentPreview(
  command: Extract<GrandArchiveCommand, { move: "materialize" | "activate-card" }>,
  visibleIds: ReadonlySet<GrandArchiveObjectId>,
  steps: GrandArchiveCostPreviewStep[],
  confirmedMemoryAmount: number | undefined,
  completion: "terminal" | "continue-deterministic" = "terminal",
): GrandArchivePrintedMemoryPaymentInspector {
  return {
    sources: (amount, _evaluation, eligible, minimum) => {
      const eligibleIds = declaredMemoryObjects(eligible);
      if (eligibleIds.some((id) => !visibleIds.has(id)))
        throw new GrandArchiveUnsupportedRuleError(
          "Memory payment requires a private selection context",
        );
      if (minimum > eligibleIds.length)
        throw new GrandArchivePaymentPreviewStop({
          status: "unavailable",
          steps,
          message: eligible.activeMemoryObjectIds.length
            ? "Insufficient eligible Active Memory to pay this cost"
            : "Insufficient eligible Floating Memory to pay this cost",
        });
      const selected =
        command.floatingMemoryCardIds === undefined && command.activeMemoryObjectIds === undefined
          ? undefined
          : declaredMemoryObjects(command);
      if ((!eligibleIds.length || amount === 0) && selected === undefined) return;
      const missing = selected === undefined || selected.length < minimum;
      const invalid =
        selected !== undefined &&
        (new Set(selected).size !== selected.length ||
          selected.length > amount ||
          command.activeMemoryObjectIds?.some(
            (id) => !eligible.activeMemoryObjectIds.includes(id),
          ) ||
          command.floatingMemoryCardIds?.some(
            (id) => !eligible.floatingMemoryCardIds.includes(id),
          ));
      const active = eligible.activeMemoryObjectIds.length > 0;
      steps.push({
        id: active ? "payment:memory-sources" : "payment:floating-memory",
        kind: active ? "memory-source-payment" : "floating-memory-payment",
        candidateIds: eligibleIds,
        ...(active ? { activeCandidateIds: eligible.activeMemoryObjectIds } : {}),
        minimum,
        maximum: Math.min(amount, eligibleIds.length),
        status: invalid ? "invalid" : missing ? "missing" : "complete",
      });
      if (missing || invalid)
        throw new GrandArchivePaymentPreviewStop({
          status: invalid ? "invalid" : "incomplete",
          steps,
          ...(invalid
            ? { message: "Choose distinct eligible memory sources within the memory cost" }
            : {}),
        });
    },
    beforeRandom: (amount, evaluation, requirements, additionalCost) => {
      // Card activation must also validate changes caused by paying its cost.
      // Continue canonical preparation only when no random outcome is needed.
      if (completion === "continue-deterministic") {
        if (amount > 0) {
          const index = steps.findIndex(
            (step) =>
              step.kind === "floating-memory-payment" || step.kind === "memory-source-payment",
          );
          const floating = steps[index];
          const required = declaredMemoryObjects(command).length + amount;
          if (
            (floating?.kind === "floating-memory-payment" ||
              floating?.kind === "memory-source-payment") &&
            required <= floating.maximum
          ) {
            // A draft is previewed after each click. Retain the picker while the
            // player is still selecting enough visible cards to finish payment.
            steps[index] = { ...floating, minimum: required, status: "missing" };
            throw new GrandArchivePaymentPreviewStop({
              status: "incomplete",
              steps,
              message:
                "Complete the memory cost with Active Memory, Floating Memory or payment contributions.",
            });
          }
          throw new GrandArchiveUnsupportedRuleError(
            "This activation cannot preview a random memory payment. Pay the full memory cost with Active Memory, Floating Memory or contributions.",
          );
        }
        return;
      }
      // A later interactive cost can depend on which cards were banished. Never
      // compute that form from a tentative random outcome and expose it to the player.
      if (amount > 0 && additionalCost)
        throw new GrandArchiveUnsupportedRuleError(
          "Additional costs after random memory payment require a committed payment continuation",
        );
      if (amount > 0) {
        for (const rule of requirements) {
          const filter = rule.effect.paymentSourceFilter;
          if (
            filter &&
            evaluation.state.zones[evaluation.controllerId].memory.some((id) => {
              const object = evaluation.state.objects[id];
              return (
                !object ||
                !matchesGrandArchiveCardFilter(object, filter, {
                  ...rule.evaluation,
                  state: evaluation.state,
                  candidateId: id,
                })
              );
            })
          )
            throw new GrandArchiveUnsupportedRuleError(
              "Restricted random memory payment requires a committed payment continuation",
            );
        }
        steps.push({
          id: "payment:memory",
          kind: "memory-payment",
          amount,
          status:
            confirmedMemoryAmount === undefined
              ? "missing"
              : confirmedMemoryAmount === amount
                ? "complete"
                : "invalid",
        });
        if (confirmedMemoryAmount !== amount)
          throw new GrandArchivePaymentPreviewStop({
            status: confirmedMemoryAmount === undefined ? "incomplete" : "invalid",
            steps,
            ...(confirmedMemoryAmount !== undefined
              ? { message: "The random memory amount changed; confirm the current amount" }
              : {}),
          });
      }
      if (additionalCost) return;
      // The payment traversal has already validated additional declarations,
      // including costs paid before the random memory step.
      throw new GrandArchiveMemoryPreviewReady();
    },
  };
}
