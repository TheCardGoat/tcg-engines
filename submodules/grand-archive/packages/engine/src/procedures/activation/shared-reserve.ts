import type { GrandArchiveAbilityCost } from "@tcg/grand-archive-types";
import type { GrandArchiveCommandFor } from "../../commands/command-router.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveMatchState, GrandArchiveReserveOffer } from "../../game/model.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import {
  evaluateGrandArchiveAmount,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";
import { activeGrandArchivePlayers } from "../game-flow/opportunity.ts";
import {
  listGrandArchiveReservePaymentSources,
  payGrandArchiveReserveCost,
  grandArchiveReservePaymentSourceId,
} from "./costs.ts";

/** All payers see the same announced cost. The next player in turn order
 * contributes first. No Opportunity or payment event intervenes (1.8.3). */
export function grandArchiveReservePayers(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  controllerId: GrandArchivePlayerId,
  cardId: GrandArchiveObjectId,
) {
  const active = activeGrandArchivePlayers(state);
  const controller = active.indexOf(controllerId);
  if (controller < 0) throw new Error("Missing controller for reserve payment");
  return [...active.slice(controller + 1), ...active.slice(0, controller + 1)]
    .map((playerId) => ({
      playerId,
      sources: listGrandArchiveReservePaymentSources(program, state, playerId, cardId),
    }))
    .filter((payer) => payer.sources.length > 0);
}

/** Pause the read-only activation proposal at the actual price, after
 * replacement costs, modifiers and card-specific contributions. */
export class GrandArchiveSharedReserveRequired extends Error {
  public constructor(public readonly amount: number) {
    super("Collect the shared reserve payment in turn order");
  }
}

export function prepareGrandArchiveSharedReserve(
  cost: Extract<GrandArchiveAbilityCost, { kind: "pay-reserve" }>,
  context: GrandArchiveEvaluationContext,
  command: GrandArchiveCommandFor<"activate-card">,
  offers: readonly GrandArchiveReserveOffer[] | undefined,
) {
  const { program, state, controllerId } = context;
  const amount = evaluateGrandArchiveAmount(cost.amount, context);
  if (amount === 0) return undefined;
  if (command.reservePayment?.length)
    throw new Error("Select shared reserve sources only on your payment turn");
  const payers = grandArchiveReservePayers(program, state, controllerId, command.cardId);
  if (payers.reduce((n, payer) => n + payer.sources.length, 0) < amount) {
    throw new Error("Not enough reserve sources for the shared cost");
  }
  if (!offers) throw new GrandArchiveSharedReserveRequired(amount);
  const events: GrandArchiveProposedEvent[] = [];
  let remaining = amount;
  for (const [index, offer] of offers.entries()) {
    const payer = payers[index];
    if (!payer || payer.playerId !== offer.playerId || remaining === 0)
      throw new Error("Reserve payment out of order");
    const { sourceIds } = offer;
    if (new Set(sourceIds).size !== sourceIds.length || sourceIds.length > remaining)
      throw new Error("Invalid shared reserve amount");
    const sources = sourceIds.map((id) => {
      const source = payer.sources.find((s) => grandArchiveReservePaymentSourceId(s) === id);
      if (!source) throw new Error("Ineligible shared reserve source");
      return source;
    });
    events.push(
      ...payGrandArchiveReserveCost(
        program,
        state,
        payer.playerId,
        sources,
        sources.length,
        0,
        command.cardId,
      ).events,
    );
    remaining -= sources.length;
  }
  if (remaining !== 0) throw new Error("Shared reserve cost not paid in full");
  return {
    cost: { kind: "pay-reserve" as const, amount: 0 },
    events,
    paymentState: new GrandArchiveTransactionKernel().transact(state, events).state,
  };
}
