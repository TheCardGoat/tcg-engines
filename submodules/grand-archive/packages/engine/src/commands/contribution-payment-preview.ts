import type { GrandArchiveAbilityCost } from "@tcg/grand-archive-types";
import type { GrandArchiveObjectId } from "../game/identity.ts";
import type { GrandArchivePaymentContributionInspector } from "../procedures/activation/payment-contributions.ts";
import {
  previewGrandArchiveAbilityCost,
  type GrandArchiveCostPreview,
  type GrandArchiveCostPreviewStep,
} from "../procedures/activation/costs.ts";
import { GrandArchiveUnsupportedRuleError } from "../procedures/effects/evaluation.ts";

export class GrandArchivePaymentPreviewStop extends Error {
  constructor(readonly result: GrandArchiveCostPreview) {
    super(result.message);
  }
}

/** Namespaced contribution fields run through canonical rule discovery and payment state. */
export function createGrandArchiveContributionPreview(
  visibleIds: ReadonlySet<GrandArchiveObjectId>,
  steps: GrandArchiveCostPreviewStep[],
): GrandArchivePaymentContributionInspector {
  return {
    options: (rules, declarations) => {
      if (!rules.length) return;
      for (const rule of rules) {
        if (rule.evaluation.sourceId && !visibleIds.has(rule.evaluation.sourceId))
          throw new GrandArchiveUnsupportedRuleError(
            "A contribution needs a private source context",
          );
      }
      const selected = declarations?.map((declaration) => declaration.ruleId);
      const invalid =
        selected !== undefined &&
        (new Set(selected).size !== selected.length ||
          selected.some((id) => !rules.some((rule) => rule.id === id)));
      const step: GrandArchiveCostPreviewStep = {
        id: "payment:contributions",
        kind: "contribution-choice",
        options: rules.map((rule) => {
          const costKind = rule.effect.costKind;
          if (!costKind) throw new Error("Contribution has no payable cost kind");
          return {
            ruleId: rule.id,
            sourceId: rule.evaluation.sourceId,
            cost: rule.effect.cost,
            costKind,
          };
        }),
        status: selected === undefined ? "missing" : invalid ? "invalid" : "complete",
      };
      steps.push(step);
      if (step.status !== "complete")
        throw new GrandArchivePaymentPreviewStop({
          status: invalid ? "invalid" : "incomplete",
          steps,
          ...(invalid ? { message: "Choose each active contribution at most once" } : {}),
        });
    },
    payment: (rule, declaration) => {
      const prefix = `payment:contribution:${encodeURIComponent(rule.id)}:`;
      let cost = rule.effect.cost;
      let command = declaration;
      if (!cost) {
        const { fromZone, paymentOwner, paymentSourceFilter } = rule.effect;
        if (!fromZone || !paymentOwner || !paymentSourceFilter)
          throw new GrandArchiveUnsupportedRuleError(
            "Contribution has no complete payment declaration",
          );
        const implicit: GrandArchiveAbilityCost = {
          kind: "select-and-move",
          player: paymentOwner,
          relationship: "owned-by",
          from: fromZone,
          to: "banishment",
          filter: paymentSourceFilter,
          count: { kind: "up-to", amount: visibleIds.size },
        };
        cost = implicit;
        command = {
          ...declaration,
          costSelections:
            declaration.paymentSourceIds === undefined ? undefined : [declaration.paymentSourceIds],
        };
      }
      const preview = previewGrandArchiveAbilityCost(cost, command, rule.evaluation, visibleIds);
      steps.push(
        ...preview.steps.map((step) => ({
          ...step,
          // A declared contribution must consume at least one unit. Its parent
          // method choice is where the player declines the contribution entirely.
          ...(step.kind === "cost-selection" &&
          cost.kind === step.cost.kind &&
          cost.kind !== "all" &&
          cost.kind !== "one-of"
            ? { minimum: Math.max(1, step.minimum) }
            : {}),
          id: prefix + (rule.effect.cost ? step.id.slice("payment:".length) : "sources"),
        })),
      );
      if (preview.status !== "ready") throw new GrandArchivePaymentPreviewStop(preview);
    },
  };
}
